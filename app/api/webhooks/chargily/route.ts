import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { MissingSecretError, requireSecret } from "@/lib/auth/secrets";

/**
 * Chargily Pay webhook.
 *
 * Step 7 patches over the Step 6 version:
 *  - fail-closed secret: no more `|| "dev-secret"` (a missing env var used to make
 *    every webhook forgeable with a publicly known key),
 *  - malformed JSON / unexpected shape -> 400 instead of an unhandled 500,
 *  - the whole write path (event row + payment + order + status history + audit) is ONE
 *    Postgres transaction: `process_chargily_event` (migration 0019). Previously the event
 *    was inserted BEFORE processing, so a failure in between left it recorded and every
 *    retry was dropped as a "duplicate": a paid order stayed unpaid,
 *  - for payment events the amount is mandatory and must match exactly (it used to be
 *    skipped when absent).
 */

const PAID_EVENT_TYPES: ReadonlySet<string> = new Set(["checkout.paid", "payment.succeeded"]);

const eventSchema = z
  .object({
    id: z.string().min(1).max(200),
    type: z.string().min(1).max(100),
    data: z
      .object({
        amount: z.number().int().optional(),
        metadata: z.record(z.string(), z.unknown()).nullable().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const rpcResultSchema = z.object({ duplicate: z.boolean().optional() }).passthrough();

function json(body: Record<string, unknown>, status = 200): NextResponse {
  return NextResponse.json(body, { status });
}

function signatureMatches(raw: string, given: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  let secret: string;
  try {
    secret = requireSecret("CHARGILY_SECRET_KEY");
  } catch (err) {
    if (err instanceof MissingSecretError) {
      console.error("[chargily] CHARGILY_SECRET_KEY is missing: refusing all webhooks");
      return json({ error: "server_misconfigured" }, 500);
    }
    throw err;
  }

  // Verify the signature on the RAW body, before parsing anything.
  const raw = await req.text();
  const sig = req.headers.get("x-chargily-signature") ?? req.headers.get("signature") ?? "";
  if (!signatureMatches(raw, sig, secret)) return json({ error: "invalid signature" }, 401);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid event" }, 400);
  const event = parsed.data;

  const isPaidEvent = PAID_EVENT_TYPES.has(event.type);
  const orderIdParsed = z.string().uuid().safeParse(event.data?.metadata?.order_id);
  const amount = event.data?.amount;

  if (isPaidEvent && (!orderIdParsed.success || amount === undefined)) {
    return json({ error: "missing order or amount" }, 400);
  }

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc("process_chargily_event", {
    p_event_id: event.id,
    p_event_type: event.type,
    p_order_id: orderIdParsed.success ? orderIdParsed.data : null,
    p_amount: isPaidEvent ? (amount ?? null) : null,
    p_payload: parsed.data,
  });

  if (error) {
    const msg = error.message;
    if (msg.includes("amount_mismatch")) {
      console.error("[chargily] amount mismatch", { eventId: event.id, got: amount });
      return json({ error: "amount mismatch" }, 400);
    }
    if (msg.includes("order_not_found") || msg.includes("payment_not_found")) {
      return json({ error: "order not found" }, 404);
    }
    // Anything else is ours: 500 so Chargily retries (the event row was rolled back).
    console.error("[chargily] process_chargily_event failed:", msg);
    return json({ error: "internal" }, 500);
  }

  const result = rpcResultSchema.safeParse(data);
  return json({ ok: true, duplicate: result.success ? (result.data.duplicate ?? false) : false });
}

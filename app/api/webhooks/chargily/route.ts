import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { MissingSecretError, requireSecret } from "@/lib/auth/secrets";
import { getChargilyMode } from "@/lib/payments/chargily-mode";

const MAX_BODY_BYTES = 64 * 1024;
const PAID_EVENT_TYPES: ReadonlySet<string> = new Set(["checkout.paid", "payment.succeeded"]);
const metadataRecord = z.record(z.string(), z.unknown());

const eventSchema = z.object({
  id: z.string().min(1).max(200), type: z.string().min(1).max(100), livemode: z.union([z.boolean(), z.enum(["true", "false"])]).optional(),
  data: z.object({ id: z.string().min(1).max(200).optional(), amount: z.number().int().optional(), metadata: z.union([metadataRecord, z.array(metadataRecord)]).nullable().optional() }).passthrough().optional(),
}).passthrough();

const rpcResultSchema = z.object({ duplicate: z.boolean().optional() }).passthrough();

function json(body: Record<string, unknown>, status = 200): NextResponse { return NextResponse.json(body, { status }); }
function signatureMatches(raw: string, given: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(given); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
function readOrderId(metadata: unknown): string | undefined {
  const candidates: unknown[] = Array.isArray(metadata) ? metadata : [metadata];
  for (const c of candidates) { if (typeof c === "object" && c !== null && "order_id" in c) { const parsed = z.string().uuid().safeParse((c as Record<string, unknown>).order_id); if (parsed.success) return parsed.data; } }
  return undefined;
}

export async function POST(req: NextRequest) {
  let secret: string;
  try { secret = requireSecret("CHARGILY_SECRET_KEY"); } catch (err) { if (err instanceof MissingSecretError) { console.error("[chargily] CHARGILY_SECRET_KEY is missing: refusing all webhooks"); return json({ error: "server_misconfigured" }, 500); } throw err; }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return json({ error: "too large" }, 413);
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json({ error: "too large" }, 413);
  const sig = req.headers.get("signature") ?? req.headers.get("x-chargily-signature") ?? "";
  if (!signatureMatches(raw, sig, secret)) return json({ error: "invalid signature" }, 401);

  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: "invalid json" }, 400); }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid event" }, 400);
  const event = parsed.data;

  if (event.livemode !== undefined) {
    const eventIsLive = event.livemode === true || event.livemode === "true";
    if (eventIsLive !== (getChargilyMode() === "live")) return json({ ok: true, ignored: "mode_mismatch" });
  }

  const isPaidEvent = PAID_EVENT_TYPES.has(event.type);
  const orderId = readOrderId(event.data?.metadata);
  const amount = event.data?.amount;
  if (isPaidEvent && (orderId === undefined || amount === undefined)) return json({ error: "missing order or amount" }, 400);

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc("process_chargily_event", {
    p_event_id: event.id, p_event_type: event.type, p_order_id: orderId ?? null, p_amount: isPaidEvent ? (amount ?? null) : null, p_payload: parsed.data, p_checkout_id: event.data?.id ?? null,
  });

  if (error) {
    const msg = error.message;
    if (msg.includes("amount_mismatch")) return json({ error: "amount mismatch" }, 400);
    if (msg.includes("checkout_mismatch")) return json({ error: "checkout mismatch" }, 400);
    if (msg.includes("invalid_event")) return json({ error: "invalid event" }, 400);
    if (msg.includes("order_not_found") || msg.includes("payment_not_found")) return json({ error: "order not found" }, 404);
    console.error("[chargily] process_chargily_event failed:", msg);
    return json({ error: "internal" }, 500);
  }

  const result = rpcResultSchema.safeParse(data);
  return json({ ok: true, duplicate: result.success ? (result.data.duplicate ?? false) : false });
}

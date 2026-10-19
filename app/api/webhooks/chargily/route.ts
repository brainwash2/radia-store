import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const raw = await req.text(); 
  const sig = req.headers.get("x-chargily-signature") ?? req.headers.get("signature") ?? "";
  const secret = process.env.CHARGILY_SECRET_KEY || "dev-secret";
  
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  try {
    if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return NextResponse.json({ error: "invalid signature" }, { status: 401 });
    }
  } catch { return NextResponse.json({ error: "invalid signature" }, { status: 401 }); }

  const event = JSON.parse(raw) as { id: string; type: string; data: { metadata?: { order_id?: string }; amount?: number } };
  const eventId = event.id;
  if (!eventId) return NextResponse.json({ error: "missing event id" }, { status: 400 });

  const supabase = createSupabaseServiceRoleClient();
  const { data: existing } = await supabase.from("chargily_events").select("event_id").eq("event_id", eventId).maybeSingle();
  if (existing) return NextResponse.json({ ok: true, duplicate: true });

  await supabase.from("chargily_events").insert({ event_id: eventId, payload: event as never });

  if (event.type === "checkout.paid" || event.type === "payment.succeeded") {
    const orderId = event.data?.metadata?.order_id;
    if (orderId) {
      const { data: payment } = await supabase.from("payments").select("amount,order_id").eq("order_id", orderId).single();
      if (payment && event.data.amount && payment.amount !== event.data.amount) {
        console.error("[chargily] amount mismatch", { orderId, expected: payment.amount, got: event.data.amount });
        return NextResponse.json({ error: "amount mismatch" }, { status: 400 });
      }
      await supabase.from("payments").update({ status: "paid", external_ref: eventId }).eq("order_id", orderId);
      await supabase.from("orders").update({ status: "confirmed" }).eq("id", orderId);
    }
  }
  return NextResponse.json({ ok: true });
}

"use server";
import { headers } from "next/headers";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { checkoutSchema } from "@/lib/validation/checkout";
import { checkAndConsumeRateLimit } from "@/lib/auth/rate-limit";
import { MissingSecretError, requireSecret } from "@/lib/auth/secrets";
import { getCurrentUser } from "@/lib/auth/session";
import { signConfirmationToken, verifyConfirmationToken as verifyToken, type VerifiedConfirmation } from "@/lib/orders/confirmation-token";

function ipFromHeaders(h: Headers): string {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "unknown";
}

export type CheckoutState = { ok: boolean; error?: string; publicId?: string; token?: string; total?: number };

export async function createOrderAction(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  try { requireSecret("AUTOMATION_WEBHOOK_SECRET"); } catch (err) {
    if (err instanceof MissingSecretError) { console.error("[checkout] AUTOMATION_WEBHOOK_SECRET is missing"); return { ok: false, error: "Service temporairement indisponible." }; }
    throw err;
  }
  const raw = { customerName: formData.get("customerName"), phone: formData.get("phone"), wilayaCode: formData.get("wilayaCode"), commune: formData.get("commune"), address: formData.get("address"), deliveryType: formData.get("deliveryType"), note: formData.get("note"), paymentMethod: formData.get("paymentMethod") || "cod", items: JSON.parse((formData.get("items") as string) || "[]"), honeypot: formData.get("honeypot") || "", idempotencyKey: formData.get("idempotencyKey") || undefined };
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const h = await headers(); const ip = ipFromHeaders(h); const phone = parsed.data.phone.replace(/[\s-]/g, "").replace(/^\+213/, "0");
  const rlIp = await checkAndConsumeRateLimit("login" as unknown as "login", `checkout_ip:${ip}`);
  if (!rlIp.ok) return { ok: false, error: "Trop de tentatives. Réessayez." };
  const rlPhone = await checkAndConsumeRateLimit("register" as unknown as "register", `checkout_phone:${phone}`);
  if (!rlPhone.ok) return { ok: false, error: "Trop de commandes pour ce numéro." };
  const currentUser = await getCurrentUser();
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc("create_order_atomic", { p_customer_name: parsed.data.customerName, p_phone: phone, p_wilaya_code: parsed.data.wilayaCode, p_commune: parsed.data.commune, p_address: parsed.data.address, p_delivery_type: parsed.data.deliveryType, p_note: parsed.data.note || null, p_items: parsed.data.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })) as unknown as never, p_payment_method: parsed.data.paymentMethod, p_idempotency_key: parsed.data.idempotencyKey ?? crypto.randomUUID(), p_honeypot: parsed.data.honeypot || null, p_customer_id: currentUser?.id ?? null } as never);
  if (error) { const msg = error.message; if (msg.includes("insufficient_stock")) return { ok: false, error: "Stock insuffisant pour un article." }; if (msg.includes("unknown_wilaya") || msg.includes("inactive_wilaya")) return { ok: false, error: "Wilaya invalide." }; if (msg.includes("honeypot")) return { ok: false, error: "Requête rejetée." }; console.error("[checkout] rpc error", msg); return { ok: false, error: "Erreur lors de la création de la commande." }; }
  const row = data as { public_id: string; total: number; duplicate: boolean };
  const token = signConfirmationToken(row.public_id, phone);
  return { ok: true, publicId: row.public_id, token, total: row.total };
}

type PaymentMethod = "cod" | "manual_baridimob" | "chargily";
export type ConfirmedOrder = { publicId: string; name: string; phone: string; wilaya: string; commune: string; address: string; items: Array<{ name: string; size: string; color: string; quantity: number }>; subtotal: number; shipping: number; total: number; paymentMethod: PaymentMethod | null; };
export type VerifyConfirmationResult = { ok: true; publicId: string; order: ConfirmedOrder } | { ok: false };
type ConfirmationRow = { public_id: string; customer_name: string; phone: string; wilaya_name_fr: string; commune: string; address: string; subtotal: number; shipping: number; total: number; order_items: Array<{ product_name_fr: string; size: string; color_name_fr: string; quantity: number }> | null; payments: Array<{ method: string }> | null; };
function toPaymentMethod(value: unknown): PaymentMethod | null { return value === "cod" || value === "manual_baridimob" || value === "chargily" ? value : null; }

export async function verifyConfirmationToken(token: string): Promise<VerifyConfirmationResult> {
  if (typeof token !== "string" || token.length < 20 || token.length > 1000) return { ok: false };
  let claims: VerifiedConfirmation | null;
  try { claims = verifyToken(token); } catch (err) { if (err instanceof MissingSecretError) { console.error("[checkout] AUTOMATION_WEBHOOK_SECRET is missing: cannot verify confirmation token"); return { ok: false }; } throw err; }
  if (!claims) return { ok: false };
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from("orders").select("public_id, customer_name, phone, wilaya_name_fr, commune, address, subtotal, shipping, total, order_items(product_name_fr, size, color_name_fr, quantity), payments(method)").eq("public_id", claims.publicId).maybeSingle();
  if (error) { console.error("[checkout] confirmation lookup failed:", error.message); return { ok: false }; }
  const row = data as unknown as ConfirmationRow | null;
  if (!row || row.phone !== claims.phone) return { ok: false };
  return { ok: true, publicId: row.public_id, order: { publicId: row.public_id, name: row.customer_name, phone: row.phone, wilaya: row.wilaya_name_fr, commune: row.commune, address: row.address, items: (row.order_items ?? []).map((i) => ({ name: i.product_name_fr, size: i.size, color: i.color_name_fr, quantity: i.quantity })), subtotal: row.subtotal, shipping: row.shipping, total: row.total, paymentMethod: toPaymentMethod(row.payments?.[0]?.method) } };
}

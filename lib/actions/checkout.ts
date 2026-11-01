"use server";
import { headers } from "next/headers";
import { revalidateTag } from "next/cache";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { checkoutSchema } from "@/lib/validation/checkout";
import { checkAndConsumeRateLimit } from "@/lib/auth/rate-limit";
import { MissingSecretError, requireSecret } from "@/lib/auth/secrets";
import { getClientIp } from "@/lib/auth/client-ip";
import { getCurrentUser } from "@/lib/auth/session";
import { signConfirmationToken, verifyConfirmationToken as verifyToken, type VerifiedConfirmation } from "@/lib/orders/confirmation-token";
import { buildWhatsAppOrderUrl, getStoreWhatsAppNumber } from "@/lib/orders/whatsapp";
import { isPaymentMethod, isPaymentStatus, type PaymentMethod, type PaymentStatus } from "@/lib/orders/transitions";

export type CheckoutState = { ok: boolean; error?: string; publicId?: string; token?: string; total?: number; paymentMethod?: PaymentMethod; whatsappUrl?: string; };

function parseItems(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string") return [];
  try { return JSON.parse(value || "[]"); } catch { return null; }
}

export async function createOrderAction(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  try { requireSecret("AUTOMATION_WEBHOOK_SECRET"); } catch (err) { if (err instanceof MissingSecretError) { console.error("[checkout] AUTOMATION_WEBHOOK_SECRET is missing"); return { ok: false, error: "Service temporairement indisponible." }; } throw err; }
  const items = parseItems(formData.get("items"));
  if (items === null) return { ok: false, error: "Panier invalide." };
  const raw = { customerName: formData.get("customerName"), phone: formData.get("phone"), wilayaCode: formData.get("wilayaCode"), commune: formData.get("commune"), address: formData.get("address"), deliveryType: formData.get("deliveryType"), note: formData.get("note"), paymentMethod: formData.get("paymentMethod") || "cod", items, honeypot: formData.get("honeypot") || "", idempotencyKey: formData.get("idempotencyKey") || undefined };
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const ip = getClientIp(await headers());
  const phone = parsed.data.phone.replace(/[\s-]/g, "").replace(/^\+213/, "0");

  const rlIp = await checkAndConsumeRateLimit("checkout_ip", `checkout_ip:${ip}`);
  if (!rlIp.ok) return { ok: false, error: "Trop de tentatives. Réessayez." };
  const rlPhone = await checkAndConsumeRateLimit("checkout_phone", `checkout_phone:${phone}`);
  if (!rlPhone.ok) return { ok: false, error: "Trop de commandes pour ce numéro." };

  let waNumber: string | null = null;
  if (parsed.data.paymentMethod === "whatsapp") {
    waNumber = await getStoreWhatsAppNumber();
    if (!waNumber) return { ok: false, error: "WhatsApp est temporairement indisponible. Choisissez un autre moyen de paiement." };
  }

  const currentUser = await getCurrentUser();
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc("create_order_atomic", {
    p_customer_name: parsed.data.customerName, p_phone: phone, p_wilaya_code: parsed.data.wilayaCode, p_commune: parsed.data.commune, p_address: parsed.data.address, p_delivery_type: parsed.data.deliveryType, p_note: parsed.data.note || null, p_items: parsed.data.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })) as unknown as never, p_payment_method: parsed.data.paymentMethod, p_idempotency_key: parsed.data.idempotencyKey ?? crypto.randomUUID(), p_honeypot: parsed.data.honeypot || null, p_customer_id: currentUser?.id ?? null,
  } as never);

  if (error) {
    const msg = error.message;
    if (msg.includes("insufficient_stock")) return { ok: false, error: "Stock insuffisant pour un article." };
    if (msg.includes("unknown_wilaya") || msg.includes("inactive_wilaya")) return { ok: false, error: "Wilaya invalide." };
    if (msg.includes("invalid_payment_method")) return { ok: false, error: "Moyen de paiement invalide." };
    if (msg.includes("idempotency_conflict")) return { ok: false, error: "Requête en conflit. Rechargez la page." };
    if (msg.includes("honeypot")) return { ok: false, error: "Requête rejetée." };
    console.error("[checkout] rpc error", msg);
    return { ok: false, error: "Erreur lors de la création de la commande." };
  }

  const row = data as { public_id: string; total?: number; duplicate?: boolean; payment_method?: string };
  revalidateTag('products', { expire: 0 });
  const method: PaymentMethod = isPaymentMethod(row.payment_method) ? row.payment_method : parsed.data.paymentMethod;
  const token = signConfirmationToken(row.public_id, phone);
  let whatsappUrl: string | undefined;
  if (method === "whatsapp") { waNumber ??= await getStoreWhatsAppNumber(); whatsappUrl = (waNumber ? await buildWhatsAppOrderUrl(row.public_id, waNumber) : null) ?? undefined; }
  return { ok: true, publicId: row.public_id, token, total: row.total, paymentMethod: method, whatsappUrl };
}

export type ConfirmedOrder = { publicId: string; name: string; phone: string; wilaya: string; commune: string; address: string; items: Array<{ name: string; size: string; color: string; quantity: number }>; subtotal: number; shipping: number; total: number; paymentMethod: PaymentMethod | null; paymentStatus: PaymentStatus | null; whatsappUrl: string | null; };
export type VerifyConfirmationResult = { ok: true; publicId: string; order: ConfirmedOrder } | { ok: false };
type ConfirmationRow = { public_id: string; customer_name: string; phone: string; wilaya_name_fr: string; commune: string; address: string; subtotal: number; shipping: number; total: number; order_items: Array<{ product_name_fr: string; size: string; color_name_fr: string; quantity: number }> | null; payments: Array<{ method: string; status: string; created_at: string }> | null; };

async function fetchOrder(publicId: string, phone?: string): Promise<VerifyConfirmationResult> {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from("orders").select("public_id, customer_name, phone, wilaya_name_fr, commune, address, subtotal, shipping, total, order_items(product_name_fr, size, color_name_fr, quantity), payments(method, status, created_at)").eq("public_id", publicId).maybeSingle();
  if (error) { console.error("[checkout] confirmation lookup failed:", error.message); return { ok: false }; }
  const row = data as unknown as ConfirmationRow | null;
  if (!row || (phone && row.phone !== phone)) return { ok: false };

  const payment = [...(row.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const waNumber = await getStoreWhatsAppNumber();
  return {
    ok: true, publicId: row.public_id,
    order: {
      publicId: row.public_id, name: row.customer_name, phone: row.phone, wilaya: row.wilaya_name_fr, commune: row.commune, address: row.address, items: (row.order_items ?? []).map((i) => ({ name: i.product_name_fr, size: i.size, color: i.color_name_fr, quantity: i.quantity })), subtotal: row.subtotal, shipping: row.shipping, total: row.total, paymentMethod: isPaymentMethod(payment?.method) ? payment.method : null, paymentStatus: isPaymentStatus(payment?.status) ? payment.status : null, whatsappUrl: waNumber ? await buildWhatsAppOrderUrl(row.public_id, waNumber) : null,
    },
  };
}

export async function verifyConfirmationToken(token: string): Promise<VerifyConfirmationResult> {
  if (typeof token !== "string" || token.length < 20 || token.length > 1000) return { ok: false };
  let claims: VerifiedConfirmation | null;
  try { claims = verifyToken(token); } catch (err) { if (err instanceof MissingSecretError) { console.error("[checkout] AUTOMATION_WEBHOOK_SECRET is missing: cannot verify confirmation token"); return { ok: false }; } throw err; }
  if (!claims) return { ok: false };
  return fetchOrder(claims.publicId, claims.phone);
}

export async function getOrderByPublicId(publicId: string): Promise<VerifyConfirmationResult> {
  if (typeof publicId !== "string" || !publicId.startsWith("RS-")) return { ok: false };
  return fetchOrder(publicId);
}

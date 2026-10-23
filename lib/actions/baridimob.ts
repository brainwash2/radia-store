"use server";
import { z } from "zod";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { MissingSecretError } from "@/lib/auth/secrets";
import { verifyConfirmationToken } from "@/lib/orders/confirmation-token";

/**
 * BaridiMob proof upload (customer side, guest-capable).
 *
 * Patch (Step 7): both functions used to accept ANY public order id and ANY
 * proofPath, so anyone could attach a file to someone else's order or push an
 * order's payment back to "awaiting_verification". Now:
 *   - the caller must present the signed confirmation token issued at checkout
 *     (it proves they created / were shown this order),
 *   - the order must be an open BaridiMob order,
 *   - the proof must live under `<order id>/` and actually exist in storage.
 * The admin side re-checks the same prefix inside `admin_review_payment`.
 */

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const OPEN_ORDER_STATUSES = ["new", "confirmed"] as const;

type ProofResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

const publicIdSchema = z.string().regex(/^RS-[A-Za-z0-9-]{1,40}$/);
const tokenSchema = z.string().min(20).max(1000);

type OpenBaridimobOrder = { id: string; paymentId: string };

/** Resolves the order only if the token is valid for it AND it still accepts a proof. */
async function resolveOpenOrder(
  orderPublicId: string,
  token: string,
): Promise<OpenBaridimobOrder | { error: string }> {
  const parsedId = publicIdSchema.safeParse(orderPublicId);
  const parsedToken = tokenSchema.safeParse(token);
  if (!parsedId.success || !parsedToken.success) return { error: "Requête invalide" };

  let claims: ReturnType<typeof verifyConfirmationToken>;
  try {
    claims = verifyConfirmationToken(parsedToken.data);
  } catch (err) {
    if (err instanceof MissingSecretError) {
      console.error("[baridimob] AUTOMATION_WEBHOOK_SECRET is not configured");
      return { error: "Service indisponible" };
    }
    throw err;
  }
  // Same message for forged / expired / wrong-order tokens: no oracle.
  if (!claims || claims.publicId !== parsedId.data) return { error: "Commande introuvable" };

  const supabase = createSupabaseServiceRoleClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, status, phone")
    .eq("public_id", parsedId.data)
    .maybeSingle();
  if (!order || order.phone !== claims.phone) return { error: "Commande introuvable" };
  if (!(OPEN_ORDER_STATUSES as readonly string[]).includes(order.status)) {
    return { error: "Commande clôturée" };
  }

  const { data: payment } = await supabase
    .from("payments")
    .select("id, method, status")
    .eq("order_id", order.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!payment || payment.method !== "manual_baridimob") return { error: "Paiement non éligible" };
  if (payment.status !== "awaiting_verification" && payment.status !== "failed") {
    return { error: "Paiement non éligible" };
  }
  return { id: order.id as string, paymentId: payment.id as string };
}

export async function createProofUploadUrl(
  orderPublicId: string,
  contentType: string,
  token: string,
): Promise<ProofResult<{ url: string; path: string; token: string }>> {
  if (!ALLOWED.has(contentType)) return { ok: false, error: "Type non autorisé" };

  const order = await resolveOpenOrder(orderPublicId, token);
  if ("error" in order) return { ok: false, error: order.error };

  const supabase = createSupabaseServiceRoleClient();
  const path = `${order.id}/${crypto.randomUUID()}-${Date.now()}`;
  const { data, error } = await supabase.storage.from("payment-proofs").createSignedUploadUrl(path);
  if (error || !data) return { ok: false, error: "Envoi impossible" };
  return { ok: true, url: data.signedUrl, path, token: data.token };
}

export async function confirmProofUpload(
  orderPublicId: string,
  proofPath: string,
  token: string,
): Promise<ProofResult> {
  const order = await resolveOpenOrder(orderPublicId, token);
  if ("error" in order) return { ok: false, error: order.error };

  // The proof must sit under THIS order's folder (no attaching someone else's file).
  const prefix = `${order.id}/`;
  if (typeof proofPath !== "string" || !proofPath.startsWith(prefix) || proofPath.length > 300) {
    return { ok: false, error: "Fichier invalide" };
  }
  const fileName = proofPath.slice(prefix.length);
  if (fileName.length === 0 || fileName.includes("/")) return { ok: false, error: "Fichier invalide" };

  const supabase = createSupabaseServiceRoleClient();
  const { data: files } = await supabase.storage
    .from("payment-proofs")
    .list(order.id, { limit: 100, search: fileName });
  // `search` is a prefix match: require the exact object.
  if (!files?.some((f) => f.name === fileName)) return { ok: false, error: "Fichier manquant" };

  // The status filter closes a race: if an admin approved the payment between
  // resolveOpenOrder() and now, this update must NOT flip a paid payment back
  // to "awaiting_verification".
  const { data: updated, error } = await supabase
    .from("payments")
    .update({
      proof_path: proofPath,
      status: "awaiting_verification",
      // a re-upload after a rejection starts a fresh review
      reject_reason: null,
      verified_by: null,
      verified_at: null,
    })
    .eq("id", order.paymentId)
    .in("status", ["awaiting_verification", "failed"])
    .select("id");
  if (error) {
    console.error("[baridimob] proof update failed:", error.message);
    return { ok: false, error: "Enregistrement impossible" };
  }
  if (!updated || updated.length === 0) return { ok: false, error: "Paiement non éligible" };

  await supabase
    .from("automation_events")
    .insert({ order_id: order.id, event_type: "payment.proof_uploaded", payload: { proofPath } });
  return { ok: true };
}

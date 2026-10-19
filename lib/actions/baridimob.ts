"use server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/require-user";

const ALLOWED = new Set(["image/jpeg","image/png","image/webp","application/pdf"]);

export async function createProofUploadUrl(orderPublicId: string, contentType: string) {
  const user = await requireUser().catch(() => null);
  if (!ALLOWED.has(contentType)) throw new Error("Type non autorisé");
  const supabase = createSupabaseServiceRoleClient();
  const { data: order } = await supabase.from("orders").select("id").eq("public_id", orderPublicId).single();
  if (!order) throw new Error("Commande introuvable");
  const path = `${order.id}/${crypto.randomUUID()}-${Date.now()}`;
  const { data, error } = await supabase.storage.from("payment-proofs").createSignedUploadUrl(path);
  if (error) throw new Error(error.message);
  return { url: data.signedUrl, path, token: data.token };
}

export async function confirmProofUpload(orderPublicId: string, proofPath: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { data: order } = await supabase.from("orders").select("id").eq("public_id", orderPublicId).single();
  if (!order) throw new Error("Commande introuvable");
  const { data: file } = await supabase.storage.from("payment-proofs").list(order.id, { limit: 1, search: proofPath.split("/").pop() });
  if (!file?.length) throw new Error("Fichier manquant");
  await supabase.from("payments").update({ proof_path: proofPath, status: "awaiting_verification" }).eq("order_id", order.id);
  await supabase.from("automation_events").insert({ order_id: order.id, event_type: "payment.proof_uploaded", payload: { proofPath } });
  return { ok: true };
}

import { createClient } from '@supabase/supabase-js';

export async function seedAwaitingVerificationOrder(): Promise<{ publicId: string; orderId: string; phone: string }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('seedAwaitingVerificationOrder: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  }
  const supabase = createClient(url, key);

  const { data: variant, error: variantError } = await supabase
    .from('product_variants')
    .select('id, stock, products!inner(slug)')
    .eq('products.slug', 'robe-florale-cream')
    .gt('stock', 0)
    .limit(1)
    .maybeSingle();
  if (variantError || !variant) {
    throw new Error('seedAwaitingVerificationOrder: seed product "robe-florale-cream" not found — run `supabase db reset`.');
  }

  const phone = '05' + String(Math.floor(50000000 + Math.random() * 9999999)).padStart(8, '0').slice(0, 8);
  const { data: order, error: orderError } = await supabase.rpc('create_order_atomic', {
    p_customer_name: 'E2E Admin Review Fixture',
    p_phone: phone,
    p_wilaya_code: 16,
    p_commune: 'Alger Centre',
    p_address: '1 Rue de Test',
    p_delivery_type: 'home',
    p_note: null,
    p_items: [{ variant_id: variant.id, quantity: 1 }],
    p_payment_method: 'manual_baridimob',
    p_idempotency_key: `e2e-${crypto.randomUUID()}`,
    p_honeypot: null,
    p_customer_id: null,
  });
  if (orderError || !order) throw new Error(`seedAwaitingVerificationOrder: create_order_atomic failed: ${orderError?.message}`);
  const orderRow = order as { order_id: string; public_id: string };

  const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const pngBytes = Uint8Array.from(atob(pngBase64), (c) => c.charCodeAt(0));
  const proofPath = `${orderRow.order_id}/${crypto.randomUUID()}-e2e-proof.png`;
  const { error: uploadError } = await supabase.storage
    .from('payment-proofs')
    .upload(proofPath, pngBytes, { contentType: 'image/png' });
  if (uploadError) throw new Error(`seedAwaitingVerificationOrder: proof upload failed: ${uploadError.message}`);

  const { error: paymentError } = await supabase
    .from('payments')
    .update({ proof_path: proofPath, status: 'awaiting_verification' })
    .eq('order_id', orderRow.order_id);
  if (paymentError) throw new Error(`seedAwaitingVerificationOrder: payment update failed: ${paymentError.message}`);

  return { publicId: orderRow.public_id, orderId: orderRow.order_id, phone };
}

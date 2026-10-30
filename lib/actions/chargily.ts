'use server';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { MissingSecretError } from '@/lib/auth/secrets';
import { checkAndConsumeRateLimit } from '@/lib/auth/rate-limit';
import { verifyConfirmationToken } from '@/lib/orders/confirmation-token';
import { createChargilyClient } from '@/lib/payments/chargily-client';
import { logger } from '@/lib/observability/logger';

export type ChargilyCheckoutResult = { ok: true; checkoutUrl: string } | { ok: false; error: 'invalid_request' | 'order_not_payable' | 'rate_limited' | 'unavailable' };

type PaymentRow = { id: string; method: string; status: string; amount: number; external_ref: string | null; created_at: string };
type OrderRow = { id: string; public_id: string; phone: string; status: string; total: number; payments: PaymentRow[] | null };

const tokenSchema = z.string().min(20).max(1000);
const DEAD_CHECKOUT_STATUSES: readonly string[] = ['failed', 'canceled', 'expired'];

function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) throw new Error('missing_site_url');
  return raw.replace(/\/+$/, '');
}

function isHttps(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  try { return new URL(url).protocol === 'https:'; } catch { return false; }
}

export async function createChargilyCheckoutAction(token: string): Promise<ChargilyCheckoutResult> {
  const parsedToken = tokenSchema.safeParse(token);
  if (!parsedToken.success) return { ok: false, error: 'invalid_request' };

  let claims: ReturnType<typeof verifyConfirmationToken>;
  try { claims = verifyConfirmationToken(parsedToken.data); } catch (err) { if (err instanceof MissingSecretError) return { ok: false, error: 'unavailable' }; throw err; }
  if (!claims) return { ok: false, error: 'invalid_request' };

  const rl = await checkAndConsumeRateLimit('payment_init', `payment_init:${claims.publicId}`);
  if (!rl.ok) return { ok: false, error: 'rate_limited' };

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from('orders').select('id, public_id, phone, status, total, payments(id, method, status, amount, external_ref, created_at)').eq('public_id', claims.publicId).maybeSingle();
  if (error) { logger.error(error.message, { area: 'chargily.checkout' }); return { ok: false, error: 'unavailable' }; }
  const order = data as unknown as OrderRow | null;
  
  if (!order || order.phone !== claims.phone) return { ok: false, error: 'invalid_request' };
  if (order.status !== 'new') return { ok: false, error: 'order_not_payable' };

  const payment = [...(order.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (!payment || payment.method !== 'chargily' || (payment.status !== 'pending' && payment.status !== 'failed') || payment.amount !== order.total) return { ok: false, error: 'order_not_payable' };

  try {
    const client = createChargilyClient();
    if (payment.external_ref) {
      const existing = await client.getCheckout(payment.external_ref);
      const status = String(existing.status);
      if (status === 'pending' && isHttps(existing.checkout_url)) return { ok: true, checkoutUrl: existing.checkout_url };
      if (!DEAD_CHECKOUT_STATUSES.includes(status)) return { ok: false, error: 'order_not_payable' };
    }

    const locale = await getLocale();
    const base = siteUrl();
    
    // Clean redirect URLs without query params (Chargily may reject long URLs)
    // We will reconstruct the token from the metadata on the confirmation page.
    const successUrl = `${base}/${locale}/order-confirmation?payment=success`;
    const failureUrl = `${base}/${locale}/order-confirmation?payment=failed`;

    const checkoutPayload = {
      amount: payment.amount,
      currency: 'dzd' as const,
      payment_method: 'edahabia' as const,
      success_url: successUrl,
      failure_url: failureUrl,
      webhook_endpoint: 'https://webhook.site/b7d137e8-4a9a-411c-ee05-bef2fd2a66d2',
      description: `Commande ${order.public_id}`,
      locale: locale === 'ar' ? 'ar' as const : 'fr' as const,
      pass_fees_to_customer: false,
      metadata: [{ order_id: order.id, public_id: order.public_id, phone: order.phone }],
    };

    // Log the exact payload before sending
    console.log('[chargily] createCheckout payload:', JSON.stringify(checkoutPayload));

    const checkout = await client.createCheckout(checkoutPayload);

    if (!isHttps(checkout.checkout_url)) return { ok: false, error: 'unavailable' };

    const { error: attachError } = await supabase.rpc('attach_chargily_checkout', { p_order_id: order.id, p_checkout_id: checkout.id });
    if (attachError) { logger.error(attachError.message, { area: 'chargily.attach' }); return { ok: false, error: 'unavailable' }; }
    return { ok: true, checkoutUrl: checkout.checkout_url };
  } catch (err: any) {
    // Print the exact error from Chargily
    console.error('[chargily] API Error Details:', JSON.stringify(err.response?.data || err.message || err, null, 2));
    logger.error(err, { area: 'chargily.checkout' });
    return { ok: false, error: 'unavailable' };
  }
}

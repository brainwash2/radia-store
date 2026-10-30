'use server';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { MissingSecretError, requireSecret } from '@/lib/auth/secrets';
import { checkAndConsumeRateLimit } from '@/lib/auth/rate-limit';
import { verifyConfirmationToken } from '@/lib/orders/confirmation-token';
import { logger } from '@/lib/observability/logger';
import https from 'https';

export type ChargilyCheckoutResult = { ok: true; checkoutUrl: string } | { ok: false; error: 'invalid_request' | 'order_not_payable' | 'rate_limited' | 'unavailable' };

type PaymentRow = { id: string; method: string; status: string; amount: number; external_ref: string | null; created_at: string };
type OrderRow = { id: string; public_id: string; phone: string; status: string; total: number; payments: PaymentRow[] | null };

const tokenSchema = z.string().min(20).max(1000);

function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) throw new Error('missing_site_url');
  return raw.replace(/\/+$/, '');
}

function chargilyRequest(path: string, apiKey: string, body: Record<string, unknown>): Promise<{ status: number; data: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(body);
    const url = new URL(`${process.env.CHARGILY_API_BASE ?? 'https://pay.chargily.net/test/api/v2'}${path}`);
    const options = {
      hostname: url.hostname,
      path: url.pathname,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
      family: 4,
      timeout: 30000,
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode || 0, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode || 0, data: { message: 'Invalid JSON from Chargily' } });
        }
      });
    });
    req.on('error', (err) => reject(err));
    req.on('timeout', () => req.destroy(new Error('Chargily request timeout')));
    req.write(postData);
    req.end();
  });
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
    const secretKey = requireSecret('CHARGILY_SECRET_KEY');
    const base = siteUrl();
    const locale = await getLocale();

    const payload = {
      amount: payment.amount,
      currency: 'dzd',
      success_url: `${base}/${locale}/order-confirmation?status=success&order=${order.public_id}`,
      failure_url: `${base}/${locale}/order-confirmation?status=failed&order=${order.public_id}`,
      description: `Commande ${order.public_id}`,
      metadata: { order_id: order.id },
    };

    console.log('[chargily] createCheckout payload:', JSON.stringify(payload));

    const chargilyResponse = await chargilyRequest('/checkouts', secretKey, payload);

    if (chargilyResponse.status < 200 || chargilyResponse.status >= 300) {
      console.error('[chargily] API error:', chargilyResponse.data);
      return { ok: false, error: 'unavailable' };
    }

    // Type-safe extraction of the response
    const responseData = chargilyResponse.data as { checkout_url?: string; id?: string };
    
    if (!responseData.checkout_url || !responseData.id) {
      return { ok: false, error: 'unavailable' };
    }

    const { error: attachError } = await supabase.rpc('attach_chargily_checkout', { p_order_id: order.id, p_checkout_id: responseData.id });
    if (attachError) { logger.error(attachError.message, { area: 'chargily.attach' }); return { ok: false, error: 'unavailable' }; }
    
    return { ok: true, checkoutUrl: responseData.checkout_url };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[chargily] request failed:', message);
    return { ok: false, error: 'unavailable' };
  }
}

import 'server-only';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

export type RateLimitBucket = 'login' | 'register' | 'otp_request' | 'otp_verify' | 'checkout_ip' | 'checkout_phone' | 'client_error' | 'payment_init';
export type RateLimitResult = { ok: true; remaining: number } | { ok: false; retryAfterSeconds: number };

const WINDOWS: Record<RateLimitBucket, { max: number; windowSec: number }> = {
  login: { max: 10, windowSec: 15 * 60 },
  register: { max: 5, windowSec: 60 * 60 },
  otp_request: { max: 3, windowSec: 10 * 60 },
  otp_verify: { max: 8, windowSec: 10 * 60 },
  checkout_ip: { max: 20, windowSec: 15 * 60 },
  checkout_phone: { max: 5, windowSec: 60 * 60 },
  client_error: { max: 30, windowSec: 10 * 60 },
  payment_init: { max: 10, windowSec: 60 * 60 },
};

export async function checkAndConsumeRateLimit(bucket: RateLimitBucket, identifier: string): Promise<RateLimitResult> {
  const config = WINDOWS[bucket];
  const key = identifier.trim().slice(0, 200);
  if (!key) return { ok: false, retryAfterSeconds: config.windowSec };

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc('consume_auth_rate_limit', {
    p_bucket: bucket, p_identifier: key, p_max: config.max, p_window_seconds: config.windowSec,
  });

  if (error) {
    console.error('[auth/rate-limit] rpc failed:', error.message);
    return { ok: true, remaining: 0 };
  }

  const row = (data as { allowed?: boolean; remaining?: number; retry_after?: number } | null) ?? {};
  if (row.allowed === false) return { ok: false, retryAfterSeconds: Math.max(1, row.retry_after ?? config.windowSec) };
  return { ok: true, remaining: Math.max(0, row.remaining ?? 0) };
}

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('server-only', () => ({}));

const rpc = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServiceRoleClient: () => ({ rpc }),
}));

import { checkAndConsumeRateLimit } from './rate-limit';

beforeEach(() => {
  rpc.mockReset();
});

describe('checkAndConsumeRateLimit', () => {
  it('allows when the RPC reports room', async () => {
    rpc.mockResolvedValue({
      data: { allowed: true, remaining: 5, retry_after: 0 },
      error: null,
    });
    const result = await checkAndConsumeRateLimit('login', '1.2.3.4:a@b.co');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.remaining).toBe(5);
    expect(rpc).toHaveBeenCalledWith('consume_auth_rate_limit', {
      p_bucket: 'login',
      p_identifier: '1.2.3.4:a@b.co',
      p_max: 10,
      p_window_seconds: 15 * 60,
    });
  });

  it('blocks with retryAfterSeconds when the RPC denies', async () => {
    rpc.mockResolvedValue({
      data: { allowed: false, remaining: 0, retry_after: 300 },
      error: null,
    });
    const result = await checkAndConsumeRateLimit('login', '1.2.3.4:a@b.co');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.retryAfterSeconds).toBe(300);
  });

  it('fails-open (and logs) when the RPC errors', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { message: 'db down' } });
    const result = await checkAndConsumeRateLimit('login', 'x');
    expect(result.ok).toBe(true);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('blocks immediately for an empty identifier', async () => {
    const result = await checkAndConsumeRateLimit('login', '   ');
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('register bucket uses a stricter window', async () => {
    rpc.mockResolvedValue({ data: { allowed: true, remaining: 0, retry_after: 0 }, error: null });
    await checkAndConsumeRateLimit('register', '1.2.3.4');
    expect(rpc).toHaveBeenCalledWith('consume_auth_rate_limit', {
      p_bucket: 'register',
      p_identifier: '1.2.3.4',
      p_max: 5,
      p_window_seconds: 60 * 60,
    });
  });
});
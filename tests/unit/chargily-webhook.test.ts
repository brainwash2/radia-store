import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';

vi.mock('server-only', () => ({}));

const mockRpc = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServiceRoleClient: () => ({ rpc: mockRpc }),
}));

import { POST } from '@/app/api/webhooks/chargily/route';

const SECRET = 'chargily-test-secret-0123456789';
const ORDER_ID = '11111111-1111-4111-8111-111111111111';

function sign(raw: string, secret: string = SECRET): string {
  return createHmac('sha256', secret).update(raw).digest('hex');
}

function request(raw: string, signature: string | null = sign(raw)): NextRequest {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (signature !== null) headers.set('x-chargily-signature', signature);
  return new NextRequest('http://localhost/api/webhooks/chargily', { method: 'POST', body: raw, headers });
}

const paidEvent = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    id: 'evt_1',
    type: 'checkout.paid',
    data: { amount: 7900, metadata: { order_id: ORDER_ID } },
    ...over,
  });

beforeEach(() => {
  mockRpc.mockReset();
  vi.stubEnv('CHARGILY_SECRET_KEY', SECRET);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('chargily webhook', () => {
  it('fails closed when the secret is missing or a placeholder (never a "dev-secret")', async () => {
    for (const value of ['', 'dev-secret', 'change-me']) {
      vi.stubEnv('CHARGILY_SECRET_KEY', value);
      const raw = paidEvent();
      // even a request signed with the placeholder must be refused
      const res = await POST(request(raw, sign(raw, value || 'dev-secret')));
      expect(res.status, value).toBe(500);
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('rejects a missing or wrong signature before touching the database', async () => {
    const raw = paidEvent();
    expect((await POST(request(raw, null))).status).toBe(401);
    expect((await POST(request(raw, 'deadbeef'))).status).toBe(401);
    expect((await POST(request(raw, sign(raw, 'another-secret')))).status).toBe(401);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('verifies the signature on the raw body (a reformatted body does not match)', async () => {
    const raw = paidEvent();
    const reformatted = JSON.stringify(JSON.parse(raw), null, 2);
    expect((await POST(request(reformatted, sign(raw)))).status).toBe(401);
  });

  it('returns 400 (not 500) for invalid JSON or an unexpected shape', async () => {
    expect((await POST(request('{nope'))).status).toBe(400);
    expect((await POST(request(JSON.stringify({ hello: 'world' })))).status).toBe(400);
    expect((await POST(request(JSON.stringify([1, 2])))).status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('requires an order id and an amount on paid events', async () => {
    const noAmount = JSON.stringify({ id: 'e', type: 'checkout.paid', data: { metadata: { order_id: ORDER_ID } } });
    const noOrder = JSON.stringify({ id: 'e', type: 'checkout.paid', data: { amount: 7900 } });
    const badOrder = JSON.stringify({ id: 'e', type: 'checkout.paid', data: { amount: 7900, metadata: { order_id: 'x' } } });
    for (const raw of [noAmount, noOrder, badOrder]) {
      expect((await POST(request(raw))).status).toBe(400);
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('hands a valid paid event to the atomic database function', async () => {
    mockRpc.mockResolvedValue({ data: { duplicate: false }, error: null });
    const res = await POST(request(paidEvent()));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, duplicate: false });
    expect(mockRpc).toHaveBeenCalledTimes(1);
    const [fn, args] = mockRpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(fn).toBe('process_chargily_event');
    expect(args).toMatchObject({ p_event_id: 'evt_1', p_event_type: 'checkout.paid', p_order_id: ORDER_ID, p_amount: 7900 });
  });

  it('reports duplicates (idempotent replay) with a 200 so Chargily stops retrying', async () => {
    mockRpc.mockResolvedValue({ data: { duplicate: true }, error: null });
    const res = await POST(request(paidEvent()));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, duplicate: true });
  });

  it('does not send an amount or order for non-payment events', async () => {
    mockRpc.mockResolvedValue({ data: { duplicate: false }, error: null });
    const raw = JSON.stringify({ id: 'evt_2', type: 'checkout.expired', data: { amount: 5 } });
    const res = await POST(request(raw));
    expect(res.status).toBe(200);
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ p_event_type: 'checkout.expired', p_order_id: null, p_amount: null });
  });

  it('maps database errors: mismatch 400, unknown order 404, anything else 500 (so Chargily retries)', async () => {
    const cases: ReadonlyArray<readonly [string, number]> = [
      ['amount_mismatch', 400],
      ['order_not_found', 404],
      ['payment_not_found', 404],
      ['connection reset by peer', 500],
    ];
    for (const [message, status] of cases) {
      mockRpc.mockResolvedValueOnce({ data: null, error: { message } });
      expect((await POST(request(paidEvent()))).status, message).toBe(status);
    }
  });
});

  it('accepts metadata as an array of objects and forwards the checkout id', async () => { mockRpc.mockResolvedValue({ data: { duplicate: false }, error: null }); const raw = JSON.stringify({ id: 'evt_a', type: 'checkout.paid', data: { id: 'chk_1', amount: 7900, metadata: [{ order_id: ORDER_ID }] } }); expect((await POST(request(raw))).status).toBe(200); expect(mockRpc.mock.calls[0][1]).toMatchObject({ p_order_id: ORDER_ID, p_checkout_id: 'chk_1' }); });
  it('ignores (200, no database call) events of the other mode', async () => { const raw = JSON.stringify({ id: 'evt_b', type: 'checkout.paid', livemode: 'true', data: { id: 'c', amount: 7900, metadata: { order_id: ORDER_ID } } }); const res = await POST(request(raw)); expect(res.status).toBe(200); await expect(res.json()).resolves.toMatchObject({ ignored: 'mode_mismatch' }); expect(mockRpc).not.toHaveBeenCalled(); });
  it('maps checkout_mismatch to 400 and accepts the `signature` header', async () => { mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'checkout_mismatch' } }); const raw = paidEvent(); const headers = new Headers({ signature: sign(raw) }); const res = await POST(new NextRequest('http://localhost/api/webhooks/chargily', { method: 'POST', body: raw, headers })); expect(res.status).toBe(400); });
  it('rejects oversized bodies before verifying anything', async () => { const raw = JSON.stringify({ id: 'x', type: 't', pad: 'a'.repeat(70_000) }); expect((await POST(request(raw))).status).toBe(413); expect(mockRpc).not.toHaveBeenCalled(); });

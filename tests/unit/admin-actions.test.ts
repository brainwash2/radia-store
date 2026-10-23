import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('server-only', () => ({}));

const mockRequireAdmin = vi.fn();
const mockRpc = vi.fn();
const mockServiceClient = vi.fn();
const mockRevalidate = vi.fn();

vi.mock('@/lib/auth/admin', () => ({ requireAdmin: () => mockRequireAdmin() }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
  createSupabaseServiceRoleClient: () => {
    mockServiceClient();
    return { rpc: mockRpc };
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: (...args: unknown[]) => mockRevalidate(...args) }));

import {
  approvePaymentAction,
  rejectPaymentAction,
  transitionOrderAction,
} from '@/lib/actions/admin-orders';
import { UnauthorizedError } from '@/lib/auth/require-user';

const ADMIN_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const ORDER_ID = '11111111-1111-4111-8111-111111111111';
const PAYMENT_ID = '22222222-2222-4222-8222-222222222222';
const PROOF = `${ORDER_ID}/abc-123`;

beforeEach(() => {
  vi.clearAllMocks();
  mockRpc.mockReset();
  mockRequireAdmin.mockReset();
  mockRequireAdmin.mockResolvedValue({ id: ADMIN_ID, email: 'admin@test.local', role: 'admin' });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const validTransition = { orderId: ORDER_ID, expectedFrom: 'new', to: 'confirmed' };

describe('authorization (every action)', () => {
  const calls: ReadonlyArray<readonly [string, () => Promise<unknown>]> = [
    ['transitionOrderAction', () => transitionOrderAction(validTransition)],
    ['approvePaymentAction', () => approvePaymentAction({ paymentId: PAYMENT_ID, proofPath: PROOF })],
    ['rejectPaymentAction', () => rejectPaymentAction({ paymentId: PAYMENT_ID, proofPath: PROOF, reason: 'Montant incorrect' })],
  ];

  for (const [name, call] of calls) {
    it(`${name}: anonymous is refused before anything touches service_role`, async () => {
      mockRequireAdmin.mockRejectedValue(new UnauthorizedError('unauthenticated'));
      await expect(call()).resolves.toMatchObject({ ok: false, errorCode: 'unauthorized' });
      expect(mockServiceClient).not.toHaveBeenCalled();
      expect(mockRpc).not.toHaveBeenCalled();
      expect(mockRevalidate).not.toHaveBeenCalled();
    });

    it(`${name}: a customer is refused`, async () => {
      mockRequireAdmin.mockRejectedValue(new UnauthorizedError('forbidden'));
      await expect(call()).resolves.toMatchObject({ ok: false, errorCode: 'unauthorized' });
      expect(mockServiceClient).not.toHaveBeenCalled();
      expect(mockRpc).not.toHaveBeenCalled();
    });

    it(`${name}: unexpected errors are not swallowed as "unauthorized"`, async () => {
      mockRequireAdmin.mockRejectedValue(new Error('database down'));
      await expect(call()).rejects.toThrow('database down');
    });
  }

  it('authorization is checked before parsing: garbage input from an anonymous caller is just "unauthorized"', async () => {
    mockRequireAdmin.mockRejectedValue(new UnauthorizedError('unauthenticated'));
    await expect(transitionOrderAction({ nonsense: true })).resolves.toMatchObject({ errorCode: 'unauthorized' });
    await expect(approvePaymentAction(null)).resolves.toMatchObject({ errorCode: 'unauthorized' });
  });
});

describe('transitionOrderAction', () => {
  it('rejects malformed input without calling the database', async () => {
    for (const bad of [
      {},
      null,
      'confirmed',
      { ...validTransition, orderId: 'not-a-uuid' },
      { ...validTransition, to: 'teleported' },
      { ...validTransition, expectedFrom: 'nope' },
      { orderId: ORDER_ID, to: 'confirmed' },
    ]) {
      await expect(transitionOrderAction(bad)).resolves.toMatchObject({ ok: false, errorCode: 'invalid_input' });
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('rejects an illegal transition before the database is called', async () => {
    const result = await transitionOrderAction({ orderId: ORDER_ID, expectedFrom: 'new', to: 'shipped' });
    expect(result).toMatchObject({ ok: false, errorCode: 'illegal_transition' });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('terminal statuses cannot be left', async () => {
    for (const from of ['delivered', 'returned', 'cancelled']) {
      const result = await transitionOrderAction({ orderId: ORDER_ID, expectedFrom: from, to: 'new' });
      expect(result).toMatchObject({ ok: false, errorCode: 'illegal_transition' });
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('takes the actor from the session and ignores any actor sent by the client', async () => {
    mockRpc.mockResolvedValue({
      data: { public_id: 'RS-1', from: 'new', to: 'confirmed', refund_required: false },
      error: null,
    });
    const result = await transitionOrderAction({ ...validTransition, actor: 'evil-id', p_actor: 'evil-id' });

    expect(result).toEqual({ ok: true, data: { publicId: 'RS-1', from: 'new', to: 'confirmed', refundRequired: false } });
    expect(mockRpc).toHaveBeenCalledTimes(1);
    const [fn, args] = mockRpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(fn).toBe('admin_transition_order');
    expect(args).toMatchObject({ p_order_id: ORDER_ID, p_to: 'confirmed', p_actor: ADMIN_ID, p_expected_from: 'new' });
    expect(JSON.stringify(args)).not.toContain('evil-id');
    expect(mockRevalidate).toHaveBeenCalled();
  });

  it('only sends carrier and tracking when shipping', async () => {
    mockRpc.mockResolvedValue({ data: { public_id: 'RS-1', from: 'confirmed', to: 'shipped' }, error: null });

    await transitionOrderAction({
      orderId: ORDER_ID, expectedFrom: 'confirmed', to: 'shipped', carrier: '  Yalidine ', trackingNumber: 'YAL-1',
    });
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ p_carrier: 'Yalidine', p_tracking_number: 'YAL-1' });

    mockRpc.mockClear();
    await transitionOrderAction({
      orderId: ORDER_ID, expectedFrom: 'confirmed', to: 'cancelled', carrier: 'Yalidine', trackingNumber: 'YAL-1',
    });
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ p_carrier: null, p_tracking_number: null });
  });

  it('reports a refund when the order was already paid', async () => {
    mockRpc.mockResolvedValue({ data: { public_id: 'RS-1', from: 'new', to: 'cancelled', refund_required: true }, error: null });
    const result = await transitionOrderAction({ orderId: ORDER_ID, expectedFrom: 'new', to: 'cancelled' });
    expect(result).toMatchObject({ ok: true, data: { refundRequired: true } });
  });

  it('maps database errors to stable codes and does not refresh on failure', async () => {
    const cases: ReadonlyArray<readonly [string, string]> = [
      ['payment_not_verified', 'payment_not_verified'],
      ['stale_status', 'stale_status'],
      ['illegal_transition', 'illegal_transition'],
      ['order_not_found', 'not_found'],
      ['forbidden', 'forbidden'],
      ['something unexpected exploded', 'server_error'],
    ];
    for (const [message, code] of cases) {
      mockRpc.mockResolvedValueOnce({ data: null, error: { message } });
      await expect(transitionOrderAction(validTransition)).resolves.toMatchObject({ ok: false, errorCode: code });
    }
    expect(mockRevalidate).not.toHaveBeenCalled();
  });
});

describe('payment review actions', () => {
  it('approve: validates input, then sends the proof the admin saw', async () => {
    await expect(approvePaymentAction({ paymentId: 'x', proofPath: PROOF })).resolves.toMatchObject({ errorCode: 'invalid_input' });
    await expect(approvePaymentAction({ paymentId: PAYMENT_ID })).resolves.toMatchObject({ errorCode: 'invalid_input' });
    expect(mockRpc).not.toHaveBeenCalled();

    mockRpc.mockResolvedValue({ data: { payment_status: 'paid', order_status: 'confirmed' }, error: null });
    const result = await approvePaymentAction({ paymentId: PAYMENT_ID, proofPath: PROOF, actor: 'evil-id' });
    expect(result).toEqual({ ok: true, data: { paymentStatus: 'paid', orderStatus: 'confirmed' } });

    const [fn, args] = mockRpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(fn).toBe('admin_review_payment');
    expect(args).toEqual({
      p_payment_id: PAYMENT_ID,
      p_approve: true,
      p_actor: ADMIN_ID,
      p_reason: null,
      p_expected_proof_path: PROOF,
    });
  });

  it('approve: a proof replaced meanwhile surfaces as proof_changed', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'proof_changed' } });
    await expect(approvePaymentAction({ paymentId: PAYMENT_ID, proofPath: PROOF })).resolves.toMatchObject({
      ok: false,
      errorCode: 'proof_changed',
    });
    expect(mockRevalidate).not.toHaveBeenCalled();
  });

  it('reject: a reason is mandatory (no database call without one)', async () => {
    for (const reason of ['', '  ', 'ab']) {
      await expect(rejectPaymentAction({ paymentId: PAYMENT_ID, proofPath: PROOF, reason })).resolves.toMatchObject({
        ok: false,
        errorCode: 'reason_required',
      });
    }
    await expect(rejectPaymentAction({ paymentId: PAYMENT_ID, proofPath: PROOF })).resolves.toMatchObject({
      errorCode: 'invalid_input',
    });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('reject: sends approve=false with the trimmed reason', async () => {
    mockRpc.mockResolvedValue({ data: { payment_status: 'failed', order_status: 'new' }, error: null });
    const result = await rejectPaymentAction({ paymentId: PAYMENT_ID, proofPath: PROOF, reason: '  Montant illisible ' });
    expect(result).toEqual({ ok: true, data: { paymentStatus: 'failed', orderStatus: 'new' } });
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ p_approve: false, p_reason: 'Montant illisible', p_actor: ADMIN_ID });
  });
});

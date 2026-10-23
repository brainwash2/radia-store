import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('server-only', () => ({}));

type Result = { data: unknown; error: { message: string } | null };

const state = {
  order: null as Record<string, unknown> | null,
  payment: null as Record<string, unknown> | null,
  files: [] as Array<{ name: string }>,
  updateResult: { data: [{ id: 'pay-1' }], error: null } as Result,
};
const updateSpy = vi.fn();
const statusFilterSpy = vi.fn();
const insertSpy = vi.fn();
const signedUploadSpy = vi.fn();

function builder(table: string) {
  const b: Record<string, unknown> = {};
  const self = () => b;
  b.select = (): unknown => (table === 'payments' && updateMode ? Promise.resolve(state.updateResult) : b);
  b.eq = self;
  b.order = self;
  b.limit = self;
  b.in = (column: string, values: unknown[]) => {
    statusFilterSpy(column, values);
    return b;
  };
  b.maybeSingle = () => Promise.resolve({ data: table === 'orders' ? state.order : state.payment, error: null });
  b.update = (patch: unknown) => {
    updateSpy(patch);
    updateMode = true;
    return b;
  };
  b.insert = (row: unknown) => {
    insertSpy(row);
    return Promise.resolve({ data: null, error: null });
  };
  return b;
}
let updateMode = false;

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServiceRoleClient: () => ({
    from: (table: string) => {
      updateMode = false;
      return builder(table);
    },
    storage: {
      from: () => ({
        list: () => Promise.resolve({ data: state.files, error: null }),
        createSignedUploadUrl: (path: string) => {
          signedUploadSpy(path);
          return Promise.resolve({ data: { signedUrl: 'https://signed.example/upload', token: 'tok' }, error: null });
        },
      }),
    },
  }),
}));

import { confirmProofUpload, createProofUploadUrl } from '@/lib/actions/baridimob';
import { signConfirmationToken } from '@/lib/orders/confirmation-token';

const SECRET = 'baridimob-test-secret-0123456789';
const ORDER_ID = '11111111-1111-4111-8111-111111111111';
const PUBLIC_ID = 'RS-20261021-ABCD1234';
const PHONE = '0555123456';
const FILE = 'abc-123.png';
const PROOF = `${ORDER_ID}/${FILE}`;

function token(publicId: string = PUBLIC_ID, phone: string = PHONE): string {
  return signConfirmationToken(publicId, phone);
}

beforeEach(() => {
  vi.stubEnv('AUTOMATION_WEBHOOK_SECRET', SECRET);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  updateSpy.mockReset();
  statusFilterSpy.mockReset();
  insertSpy.mockReset();
  signedUploadSpy.mockReset();
  state.order = { id: ORDER_ID, status: 'new', phone: PHONE };
  state.payment = { id: 'pay-1', method: 'manual_baridimob', status: 'awaiting_verification' };
  state.files = [{ name: FILE }];
  state.updateResult = { data: [{ id: 'pay-1' }], error: null };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('createProofUploadUrl', () => {
  it('issues an upload URL under the order folder for a valid token', async () => {
    const res = await createProofUploadUrl(PUBLIC_ID, 'image/png', token());
    expect(res).toMatchObject({ ok: true, url: 'https://signed.example/upload' });
    expect(signedUploadSpy.mock.calls[0][0]).toMatch(new RegExp(`^${ORDER_ID}/`));
  });

  it('rejects disallowed content types', async () => {
    const res = await createProofUploadUrl(PUBLIC_ID, 'text/html', token());
    expect(res).toEqual({ ok: false, error: 'Type non autorisé' });
    expect(signedUploadSpy).not.toHaveBeenCalled();
  });

  it('refuses without a valid token: garbage, forged, or issued for another order', async () => {
    const attempts = ['', 'x'.repeat(40), token('RS-OTHER-ORDER1'), token(PUBLIC_ID, '0666000000')];
    for (const t of attempts) {
      const res = await createProofUploadUrl(PUBLIC_ID, 'image/png', t);
      expect(res.ok, t).toBe(false);
    }
    expect(signedUploadSpy).not.toHaveBeenCalled();
  });

  it('does not reveal why a token was refused (same message for forged / wrong order / wrong phone)', async () => {
    const wrongOrder = await createProofUploadUrl(PUBLIC_ID, 'image/png', token('RS-OTHER-ORDER1'));
    state.order = { id: ORDER_ID, status: 'new', phone: '0770000000' };
    const wrongPhone = await createProofUploadUrl(PUBLIC_ID, 'image/png', token());
    expect(wrongOrder).toEqual({ ok: false, error: 'Commande introuvable' });
    expect(wrongPhone).toEqual({ ok: false, error: 'Commande introuvable' });
  });

  it('refuses closed orders and non-BaridiMob or already-settled payments', async () => {
    state.order = { id: ORDER_ID, status: 'shipped', phone: PHONE };
    expect(await createProofUploadUrl(PUBLIC_ID, 'image/png', token())).toEqual({ ok: false, error: 'Commande clôturée' });

    state.order = { id: ORDER_ID, status: 'new', phone: PHONE };
    state.payment = { id: 'pay-1', method: 'cod', status: 'pending' };
    expect(await createProofUploadUrl(PUBLIC_ID, 'image/png', token())).toEqual({ ok: false, error: 'Paiement non éligible' });

    state.payment = { id: 'pay-1', method: 'manual_baridimob', status: 'paid' };
    expect(await createProofUploadUrl(PUBLIC_ID, 'image/png', token())).toEqual({ ok: false, error: 'Paiement non éligible' });
  });

  it('fails closed (no crash, no upload URL) when the signing secret is not configured', async () => {
    const t = token();
    vi.stubEnv('AUTOMATION_WEBHOOK_SECRET', 'change-me');
    expect(await createProofUploadUrl(PUBLIC_ID, 'image/png', t)).toEqual({ ok: false, error: 'Service indisponible' });
    expect(signedUploadSpy).not.toHaveBeenCalled();
  });
});

describe('confirmProofUpload', () => {
  it('records the proof, resets any previous review and logs an event', async () => {
    const res = await confirmProofUpload(PUBLIC_ID, PROOF, token());
    expect(res).toEqual({ ok: true });
    expect(updateSpy).toHaveBeenCalledWith({
      proof_path: PROOF,
      status: 'awaiting_verification',
      reject_reason: null,
      verified_by: null,
      verified_at: null,
    });
    expect(insertSpy).toHaveBeenCalledWith(expect.objectContaining({ order_id: ORDER_ID, event_type: 'payment.proof_uploaded' }));
  });

  it('only updates payments that are still reviewable (closes the approve race)', async () => {
    await confirmProofUpload(PUBLIC_ID, PROOF, token());
    expect(statusFilterSpy).toHaveBeenCalledWith('status', ['awaiting_verification', 'failed']);
  });

  it('reports "not eligible" and logs nothing when the payment was approved meanwhile', async () => {
    state.updateResult = { data: [], error: null };
    expect(await confirmProofUpload(PUBLIC_ID, PROOF, token())).toEqual({ ok: false, error: 'Paiement non éligible' });
    expect(insertSpy).not.toHaveBeenCalled();
  });

  it("rejects a proof outside this order's folder or with a path trick", async () => {
    const other = '22222222-2222-4222-8222-222222222222';
    for (const path of [`${other}/${FILE}`, `${ORDER_ID}/sub/${FILE}`, `${ORDER_ID}/`, ORDER_ID, `${ORDER_ID}/${'a'.repeat(400)}`]) {
      expect(await confirmProofUpload(PUBLIC_ID, path, token()), path).toEqual({ ok: false, error: 'Fichier invalide' });
    }
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('requires the exact object to exist in storage (list() is only a prefix match)', async () => {
    state.files = [{ name: `${FILE}.bak` }];
    expect(await confirmProofUpload(PUBLIC_ID, PROOF, token())).toEqual({ ok: false, error: 'Fichier manquant' });
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('requires a valid token', async () => {
    expect((await confirmProofUpload(PUBLIC_ID, PROOF, 'x'.repeat(40))).ok).toBe(false);
    expect((await confirmProofUpload(PUBLIC_ID, PROOF, '')).ok).toBe(false);
    expect(updateSpy).not.toHaveBeenCalled();
  });
});

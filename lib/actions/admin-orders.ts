'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/admin';
import { UnauthorizedError } from '@/lib/auth/require-user';
import type { CurrentUser } from '@/lib/auth/session';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { ORDER_STATUSES, canTransition } from '@/lib/orders/transitions';
import { mapAdminRpcError, type AdminErrorCode } from '@/lib/orders/errors';

/**
 * Admin write actions (Step 7).
 *
 * Contract for every action in this file:
 *  1. `requireAdmin()` runs FIRST, before the input is even parsed and before the
 *     service-role client exists. Anonymous users and customers get
 *     `{ ok: false, errorCode: 'unauthorized' }` (never a throw, never a hint about the schema).
 *  2. Arguments are typed `unknown` on purpose: a Server Action is a public HTTP endpoint,
 *     whatever the TypeScript caller promised. Everything is parsed with Zod.
 *  3. The state change itself happens in ONE Postgres function (migration 0019) that
 *     re-validates the transition, writes order_status_history + audit_log, restocks and
 *     syncs the payment atomically. This file never composes those writes from several calls.
 *  4. The acting admin id always comes from the session, never from the client.
 */

export type AdminActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; errorCode: AdminErrorCode; message: string };

export type TransitionResult = {
  publicId: string;
  from: string;
  to: string;
  /** The order had already been paid: the refund is a manual step outside the app. */
  refundRequired: boolean;
};

export type PaymentReviewResult = {
  paymentStatus: string;
  orderStatus: string;
};

function failure(errorCode: AdminErrorCode, message?: string): { ok: false; errorCode: AdminErrorCode; message: string } {
  const defaults: Partial<Record<AdminErrorCode, string>> = {
    unauthorized: 'Accès refusé.',
    invalid_input: 'Données invalides.',
    illegal_transition: 'Ce changement de statut n’est pas autorisé.',
  };
  return { ok: false, errorCode, message: message ?? defaults[errorCode] ?? 'Une erreur est survenue. Réessayez.' };
}

async function authorize(): Promise<{ ok: true; admin: CurrentUser } | { ok: false }> {
  try {
    return { ok: true, admin: await requireAdmin() };
  } catch (err) {
    if (err instanceof UnauthorizedError) return { ok: false };
    throw err;
  }
}

function refreshAdminViews(): void {
  // Restocking changes what the storefront shows, so refresh the whole layout.
  revalidatePath('/', 'layout');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(source: Record<string, unknown>, key: string): string {
  const v = source[key];
  return typeof v === 'string' ? v : '';
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v.length === 0 ? undefined : v))
    .optional();

// ---------------------------------------------------------------------------
// Order status transitions
// ---------------------------------------------------------------------------

const transitionInputSchema = z.object({
  orderId: z.string().uuid(),
  /** The status the admin's screen showed. A stale screen is refused by the database. */
  expectedFrom: z.enum(ORDER_STATUSES),
  to: z.enum(ORDER_STATUSES),
  note: optionalText(300),
  carrier: optionalText(80),
  trackingNumber: optionalText(80),
});

export async function transitionOrderAction(input: unknown): Promise<AdminActionResult<TransitionResult>> {
  const auth = await authorize();
  if (!auth.ok) return failure('unauthorized');

  const parsed = transitionInputSchema.safeParse(input);
  if (!parsed.success) return failure('invalid_input');
  const { orderId, expectedFrom, to, note, carrier, trackingNumber } = parsed.data;

  // Fast feedback only: the database re-checks the same matrix and is the real gate.
  if (!canTransition(expectedFrom, to)) return failure('illegal_transition');

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc('admin_transition_order', {
    p_order_id: orderId,
    p_to: to,
    p_actor: auth.admin.id,
    p_expected_from: expectedFrom,
    p_note: note ?? null,
    // Carrier / tracking are only captured when shipping.
    p_carrier: to === 'shipped' ? (carrier ?? null) : null,
    p_tracking_number: to === 'shipped' ? (trackingNumber ?? null) : null,
  });

  if (error) {
    const mapped = mapAdminRpcError(error.message);
    if (mapped.code === 'server_error') console.error('[admin/transition] rpc failed:', error.message);
    return failure(mapped.code, mapped.message);
  }

  refreshAdminViews();
  const row: Record<string, unknown> = isRecord(data) ? data : {};
  return {
    ok: true,
    data: {
      publicId: str(row, 'public_id'),
      from: str(row, 'from'),
      to: str(row, 'to'),
      refundRequired: row.refund_required === true,
    },
  };
}

// ---------------------------------------------------------------------------
// BaridiMob proof review
// ---------------------------------------------------------------------------

const approveInputSchema = z.object({
  paymentId: z.string().uuid(),
  /** The proof the admin was looking at; the database refuses if the customer replaced it meanwhile. */
  proofPath: z.string().min(1).max(300),
});

const rejectInputSchema = approveInputSchema.extend({
  reason: z.string().trim().min(3, 'reason_required').max(300),
});

async function reviewPayment(
  adminId: string,
  paymentId: string,
  approve: boolean,
  proofPath: string,
  reason: string | null,
): Promise<AdminActionResult<PaymentReviewResult>> {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc('admin_review_payment', {
    p_payment_id: paymentId,
    p_approve: approve,
    p_actor: adminId,
    p_reason: reason,
    p_expected_proof_path: proofPath,
  });

  if (error) {
    const mapped = mapAdminRpcError(error.message);
    if (mapped.code === 'server_error') console.error('[admin/payment-review] rpc failed:', error.message);
    return failure(mapped.code, mapped.message);
  }

  refreshAdminViews();
  const row: Record<string, unknown> = isRecord(data) ? data : {};
  return {
    ok: true,
    data: { paymentStatus: str(row, 'payment_status'), orderStatus: str(row, 'order_status') },
  };
}

export async function approvePaymentAction(input: unknown): Promise<AdminActionResult<PaymentReviewResult>> {
  // Authorization before parsing: an anonymous caller learns nothing about the schema.
  const auth = await authorize();
  if (!auth.ok) return failure('unauthorized');

  const parsed = approveInputSchema.safeParse(input);
  if (!parsed.success) return failure('invalid_input');
  return reviewPayment(auth.admin.id, parsed.data.paymentId, true, parsed.data.proofPath, null);
}

export async function rejectPaymentAction(input: unknown): Promise<AdminActionResult<PaymentReviewResult>> {
  const auth = await authorize();
  if (!auth.ok) return failure('unauthorized');

  const parsed = rejectInputSchema.safeParse(input);
  if (!parsed.success) {
    const reasonMissing = parsed.error.issues.some((i) => i.message === 'reason_required');
    return reasonMissing ? failure('reason_required', 'Un motif de rejet (3 caractères minimum) est obligatoire.') : failure('invalid_input');
  }
  return reviewPayment(auth.admin.id, parsed.data.paymentId, false, parsed.data.proofPath, parsed.data.reason);
}

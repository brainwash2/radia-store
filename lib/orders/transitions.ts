import type { OrderStatus } from '@/lib/types';

/**
 * Order status transition matrix (Step 7).
 *
 * Pure module: no server-only import, so the admin UI (client components) and
 * the unit tests share it. The database enforces the SAME matrix in
 * `public.order_transition_allowed()` (migration 0019); this copy is for fast
 * feedback and for deciding which buttons to render. If the two ever disagree,
 * the database wins (it is the security boundary).
 *
 *   new       -> confirmed | cancelled
 *   confirmed -> shipped   | cancelled
 *   shipped   -> delivered | returned
 *   delivered / returned / cancelled are terminal
 */

export const ORDER_STATUSES = [
  'new',
  'confirmed',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
] as const satisfies readonly OrderStatus[];

export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: [],
  returned: [],
  cancelled: [],
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from];
}

export function isTerminalStatus(status: OrderStatus): boolean {
  return ORDER_TRANSITIONS[status].length === 0;
}

/** Cancelling or returning puts the reserved units back into stock (done in the DB). */
export function transitionRestocks(to: OrderStatus): boolean {
  return to === 'cancelled' || to === 'returned';
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export const PAYMENT_METHODS = ['cod', 'manual_baridimob', 'chargily'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['pending', 'awaiting_verification', 'paid', 'failed', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === 'string' && (PAYMENT_METHODS as readonly string[]).includes(value);
}

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return typeof value === 'string' && (PAYMENT_STATUSES as readonly string[]).includes(value);
}

/**
 * Prepaid orders (BaridiMob / Chargily) cannot be confirmed by hand until the
 * money is verified. Mirrors the `payment_not_verified` guard in the database.
 */
export function confirmationBlockedByPayment(
  method: PaymentMethod | null,
  status: PaymentStatus | null,
): boolean {
  if (method === null || status === null) return false;
  return (method === 'manual_baridimob' || method === 'chargily') && status !== 'paid';
}

// ---------------------------------------------------------------------------
// French labels (admin UI is French-only for now; AR strings come later)
// ---------------------------------------------------------------------------

export const STATUS_LABELS_FR: Readonly<Record<OrderStatus, string>> = {
  new: 'Nouvelle',
  confirmed: 'Confirmée',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  returned: 'Retournée',
  cancelled: 'Annulée',
};

export const ACTION_LABELS_FR: Readonly<Record<OrderStatus, string>> = {
  new: 'Remettre à nouvelle',
  confirmed: 'Confirmer la commande',
  shipped: 'Marquer comme expédiée',
  delivered: 'Marquer comme livrée',
  returned: 'Marquer comme retournée',
  cancelled: 'Annuler la commande',
};

export const PAYMENT_METHOD_LABELS_FR: Readonly<Record<PaymentMethod, string>> = {
  cod: 'Paiement à la livraison',
  manual_baridimob: 'BaridiMob / CCP',
  chargily: 'Carte (Chargily)',
};

export const PAYMENT_STATUS_LABELS_FR: Readonly<Record<PaymentStatus, string>> = {
  pending: 'En attente',
  awaiting_verification: 'À vérifier',
  paid: 'Payé',
  failed: 'Échoué / rejeté',
  refunded: 'Remboursé',
};

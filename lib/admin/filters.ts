import type { OrderFilters } from '@/lib/admin/types';

/**
 * Builds the query string of the orders list from the parsed filters.
 *
 * Pure (no server-only import) so the filter form, the pager links and the tests
 * share it. Parameter names match `parseOrderFilters()`:
 * status, method, payment, wilaya, from, to, q, page.
 *
 * `overrides` is applied on top of `filters`; a key set to `undefined` removes
 * that filter. `page` is only written when it is greater than 1.
 */
export function ordersQueryString(filters: OrderFilters, overrides: Partial<OrderFilters> = {}): string {
  const merged: OrderFilters = { ...filters, ...overrides };
  const params = new URLSearchParams();

  if (merged.q) params.set('q', merged.q);
  if (merged.status) params.set('status', merged.status);
  if (merged.paymentMethod) params.set('method', merged.paymentMethod);
  if (merged.paymentStatus) params.set('payment', merged.paymentStatus);
  if (merged.wilaya !== undefined) params.set('wilaya', String(merged.wilaya));
  if (merged.from) params.set('from', merged.from);
  if (merged.to) params.set('to', merged.to);
  if (merged.page > 1) params.set('page', String(merged.page));

  const qs = params.toString();
  return qs.length > 0 ? `?${qs}` : '';
}

export function hasActiveFilters(filters: OrderFilters): boolean {
  return (
    filters.q !== undefined ||
    filters.status !== undefined ||
    filters.paymentMethod !== undefined ||
    filters.paymentStatus !== undefined ||
    filters.wilaya !== undefined ||
    filters.from !== undefined ||
    filters.to !== undefined
  );
}

import 'server-only';

import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseServerClient, createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { getOrSetCache, CACHE_KEYS } from '@/lib/cache/redis';
import type { DeliveryType, OrderStatus } from '@/lib/types';
import type { PaymentMethod, PaymentStatus } from '@/lib/orders/transitions';
import {
  LOW_STOCK_THRESHOLD,
  ORDERS_PAGE_SIZE,
  PROOF_URL_TTL_SECONDS,
  type AdminHistoryEntry,
  type AdminOrderDetail,
  type AdminOrderItem,
  type AdminOrderListRow,
  type AdminOrderPage,
  type AdminPayment,
  type DashboardMetrics,
  type OrderFilters,
  type ProofLink,
} from '@/lib/admin/types';
import { parseDashboardMetrics, algiersDayRange } from './parsers';

const PROOF_BUCKET = 'payment-proofs';
const ADMIN_TZ = 'Africa/Algiers';
const PUBLIC_ID_RE = /^RS-[A-Za-z0-9-]{3,40}$/;

type DbPaymentEmbed = { id: string; method: PaymentMethod; status: PaymentStatus; proof_path: string | null; created_at: string; };
type DbOrderListRow = { id: string; public_id: string; customer_name: string; phone: string; wilaya_code: number; wilaya_name_fr: string; delivery_type: DeliveryType; total: number; status: OrderStatus; created_at: string; payments: DbPaymentEmbed[] | null; };
type DbItemRow = { id: string; product_name_fr: string; product_name_ar: string; size: string; color_name_fr: string; color_name_ar: string; unit_price: number; quantity: number; line_total: number; created_at: string; };
type DbPaymentRow = { id: string; method: PaymentMethod; status: PaymentStatus; amount: number; external_ref: string | null; proof_path: string | null; verified_at: string | null; reject_reason: string | null; created_at: string; };
type DbHistoryRow = { id: string; from_status: OrderStatus | null; to_status: OrderStatus; note: string | null; changed_by: string | null; created_at: string; };
type DbOrderDetailRow = { id: string; public_id: string; customer_name: string; phone: string; wilaya_code: number; wilaya_name_fr: string; wilaya_name_ar: string; commune: string; address: string; delivery_type: DeliveryType; note: string | null; subtotal: number; shipping: number; total: number; status: OrderStatus; carrier: string | null; tracking_number: string | null; shipped_at: string | null; delivered_at: string | null; created_at: string; items: DbItemRow[] | null; payments: DbPaymentRow[] | null; history: DbHistoryRow[] | null; };
type DbProfileRow = { id: string; email: string | null; full_name: string | null; };
type ProofRequest = { key: string; orderId: string; path: string; };

async function signProofLinks(requests: readonly ProofRequest[]): Promise<Map<string, ProofLink>> {
  const links = new Map<string, ProofLink>();
  const signable: ProofRequest[] = [];

  for (const req of requests) {
    if (!req.path.startsWith(`${req.orderId}/`) || req.path.includes('..')) {
      links.set(req.key, { url: null, kind: 'unknown', error: 'invalid_path' });
    } else {
      signable.push(req);
    }
  }
  if (signable.length === 0) return links;

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrls(signable.map((r) => r.path), PROOF_URL_TTL_SECONDS);

  const urlByPath = new Map<string, string>();
  if (!error && data) {
    for (const row of data) {
      if (row.path && !row.error && row.signedUrl) urlByPath.set(row.path, row.signedUrl);
    }
  }

  for (const req of signable) {
    const url = urlByPath.get(req.path) ?? null;
    const kind = req.path.split('.').pop()?.toLowerCase() === 'pdf' ? 'pdf' : 'image';
    links.set(req.key, { url, kind, error: url === null ? 'sign_failed' : null });
  }
  return links;
}

const LIST_COLUMNS = 'id, public_id, customer_name, phone, wilaya_code, wilaya_name_fr, delivery_type, total, status, created_at';
const PAYMENT_EMBED_COLUMNS = 'id, method, status, proof_path, created_at';

function latestPayment(payments: DbPaymentEmbed[] | null): DbPaymentEmbed | null {
  if (!payments || payments.length === 0) return null;
  return payments.reduce((a, b) => (a.created_at >= b.created_at ? a : b));
}

function mapListRow(row: DbOrderListRow): AdminOrderListRow {
  const payment = latestPayment(row.payments);
  return {
    id: row.id, publicId: row.public_id, customerName: row.customer_name, phone: row.phone, wilayaCode: row.wilaya_code, wilayaName: row.wilaya_name_fr, deliveryType: row.delivery_type, total: row.total, status: row.status, createdAt: row.created_at,
    paymentMethod: payment?.method ?? null, paymentStatus: payment?.status ?? null, hasProof: payment?.proof_path != null,
  };
}

export async function listAdminOrders(filters: OrderFilters): Promise<AdminOrderPage> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const filtersPayment = filters.paymentMethod !== undefined || filters.paymentStatus !== undefined;
  const select = filtersPayment ? `${LIST_COLUMNS}, payments!inner(${PAYMENT_EMBED_COLUMNS})` : `${LIST_COLUMNS}, payments(${PAYMENT_EMBED_COLUMNS})`;

  let query = supabase.from('orders').select(select, { count: 'exact' });

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.wilaya !== undefined) query = query.eq('wilaya_code', filters.wilaya);
  if (filters.paymentMethod) query = query.eq('payments.method', filters.paymentMethod);
  if (filters.paymentStatus) query = query.eq('payments.status', filters.paymentStatus);

  const range = algiersDayRange(filters.from, filters.to);
  if (range.gte) query = query.gte('created_at', range.gte);
  if (range.lt) query = query.lt('created_at', range.lt);

  if (filters.q) {
    const term = filters.q;
    const clauses = [`public_id.ilike.%${term}%`, `customer_name.ilike.%${term}%`];
    const phoneTerm = term.replace(/[\s-]/g, '').replace(/^\+213/, '0');
    if (/^\d{3,}$/.test(phoneTerm)) clauses.push(`phone.ilike.%${phoneTerm}%`);
    query = query.or(clauses.join(','));
  }

  const fromIndex = (filters.page - 1) * ORDERS_PAGE_SIZE;
  const toIndex = fromIndex + ORDERS_PAGE_SIZE - 1;

  const { data, error, count } = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).range(fromIndex, toIndex);

  if (error) {
    if (error.code === 'PGRST103' && filters.page > 1) {
      return listAdminOrders({ ...filters, page: 1 });
    }
    throw error;
  }

  const total = count ?? 0;
  const rows = (data as unknown as DbOrderListRow[]).map(mapListRow);
  return { rows, total, page: filters.page, pageSize: ORDERS_PAGE_SIZE, pageCount: Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE)) };
}

const DETAIL_SELECT = [
  'id, public_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address,',
  'delivery_type, note, subtotal, shipping, total, status, carrier, tracking_number, shipped_at,',
  'delivered_at, created_at,',
  'items:order_items(id, product_name_fr, product_name_ar, size, color_name_fr, color_name_ar, unit_price, quantity, line_total, created_at),',
  'payments(id, method, status, amount, external_ref, proof_path, verified_at, reject_reason, created_at),',
  'history:order_status_history(id, from_status, to_status, note, changed_by, created_at)',
].join(' ');

function mapItem(row: DbItemRow): AdminOrderItem {
  return { id: row.id, productNameFr: row.product_name_fr, productNameAr: row.product_name_ar, size: row.size, colorNameFr: row.color_name_fr, colorNameAr: row.color_name_ar, unitPrice: row.unit_price, quantity: row.quantity, lineTotal: row.line_total };
}

function mapPayment(row: DbPaymentRow, proof: ProofLink | null): AdminPayment {
  return { id: row.id, method: row.method, status: row.status, amount: row.amount, externalRef: row.external_ref, proofPath: row.proof_path, proof, verifiedAt: row.verified_at, rejectReason: row.reject_reason, createdAt: row.created_at };
}

export async function getAdminOrder(publicId: string): Promise<AdminOrderDetail | null> {
  await requireAdmin();
  if (!PUBLIC_ID_RE.test(publicId)) return null;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from('orders').select(DETAIL_SELECT).eq('public_id', publicId).maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const row = data as unknown as DbOrderDetailRow;
  const paymentRows = [...(row.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const historyRows = [...(row.history ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const itemRows = [...(row.items ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));

  const actorIds = [...new Set(historyRows.map((h) => h.changed_by).filter((id): id is string => id !== null))];
  const actorLabels = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase.from('profiles').select('id, email, full_name').in('id', actorIds);
    if (profilesError) throw profilesError;
    for (const p of profiles as unknown as DbProfileRow[]) {
      const name = p.full_name?.trim();
      actorLabels.set(p.id, name ? name : (p.email ?? 'Administrateur'));
    }
  }

  const proofRequests: ProofRequest[] = paymentRows.filter((p) => p.proof_path !== null).map((p) => ({ key: p.id, orderId: row.id, path: p.proof_path as string }));
  const proofLinks = await signProofLinks(proofRequests);

  const payments = paymentRows.map((p) => mapPayment(p, proofLinks.get(p.id) ?? null));
  const history: AdminHistoryEntry[] = historyRows.map((h) => ({ id: h.id, fromStatus: h.from_status, toStatus: h.to_status, note: h.note, createdAt: h.created_at, changedByLabel: h.changed_by === null ? null : (actorLabels.get(h.changed_by) ?? 'Administrateur') }));

  return {
    id: row.id, publicId: row.public_id, customerName: row.customer_name, phone: row.phone, wilayaCode: row.wilaya_code, wilayaNameFr: row.wilaya_name_fr, wilayaNameAr: row.wilaya_name_ar, commune: row.commune, address: row.address, deliveryType: row.delivery_type, note: row.note, subtotal: row.subtotal, shipping: row.shipping, total: row.total, status: row.status, carrier: row.carrier, trackingNumber: row.tracking_number, shippedAt: row.shipped_at, deliveredAt: row.delivered_at, createdAt: row.created_at, items: itemRows.map(mapItem), payments, payment: payments[0] ?? null, history,
  };
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  await requireAdmin();
  return getOrSetCache(CACHE_KEYS.dashboardMetrics, 30, async () => {
    const supabase = createSupabaseServiceRoleClient();
    const { data, error } = await supabase.rpc('admin_dashboard_metrics', {
      p_tz: ADMIN_TZ,
      p_low_stock: LOW_STOCK_THRESHOLD,
    });
    if (error) throw error;
    return parseDashboardMetrics(data);
  });
}

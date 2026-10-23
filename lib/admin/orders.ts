import 'server-only';

import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseServerClient, createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import type { DeliveryType, OrderStatus } from '@/lib/types';
import {
  ORDER_STATUSES,
  isOrderStatus,
  isPaymentMethod,
  isPaymentStatus,
  type PaymentMethod,
  type PaymentStatus,
} from '@/lib/orders/transitions';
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
  type LowStockItem,
  type OrderFilters,
  type ProofKind,
  type ProofLink,
  type ProofQueue,
  type ProofQueueItem,
} from '@/lib/admin/types';

/**
 * Read side of the admin operations screens (Step 7).
 *
 * Every exported async function calls `requireAdmin()` FIRST (defense in depth:
 * pages call it too). Order / payment reads use the RLS-bound client (the
 * `orders_select` / `payments_select` policies already allow admins), so even a
 * bug here cannot read more than RLS allows. Only the metrics RPC and Storage
 * signing use the service-role client, and only after `requireAdmin()`.
 */

const PROOF_BUCKET = 'payment-proofs';
const ADMIN_TZ = 'Africa/Algiers';
/** Africa/Algiers is UTC+01:00 all year (Algeria has no DST). */
const ALGIERS_UTC_OFFSET = '+01:00';
const PUBLIC_ID_RE = /^RS-[A-Za-z0-9-]{3,40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------
// Pure helpers (exported for unit tests)
// ---------------------------------------------------------------------------

type RawParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v === undefined || v === '' ? undefined : v;
}

function validDay(value: string | undefined): string | undefined {
  if (value === undefined || !DATE_RE.test(value)) return undefined;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10) === value ? value : undefined;
}

/**
 * Keeps letters, digits, spaces, "+" and "-" only. That is enough for order
 * references (RS-20261021-AB12CD34), names and phone numbers, and it removes
 * every character that is meaningful inside a PostgREST `or=(...)` filter
 * (comma, parentheses, dots, quotes, `%`, `*`, `_`).
 */
export function sanitizeOrderSearch(input: string): string {
  return input
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function parseOrderFilters(raw: RawParams): OrderFilters {
  const statusRaw = firstParam(raw.status);
  const methodRaw = firstParam(raw.method);
  const paymentStatusRaw = firstParam(raw.payment);
  const wilayaRaw = firstParam(raw.wilaya);
  const pageRaw = firstParam(raw.page);
  const qRaw = firstParam(raw.q);

  let from = validDay(firstParam(raw.from));
  let to = validDay(firstParam(raw.to));
  if (from !== undefined && to !== undefined && from > to) {
    [from, to] = [to, from];
  }

  const wilayaNum = wilayaRaw !== undefined && /^\d{1,3}$/.test(wilayaRaw) ? Number(wilayaRaw) : undefined;
  const pageNum = pageRaw !== undefined && /^\d{1,6}$/.test(pageRaw) ? Number(pageRaw) : 1;
  const q = qRaw === undefined ? '' : sanitizeOrderSearch(qRaw);

  return {
    status: isOrderStatus(statusRaw) ? statusRaw : undefined,
    paymentMethod: isPaymentMethod(methodRaw) ? methodRaw : undefined,
    paymentStatus: isPaymentStatus(paymentStatusRaw) ? paymentStatusRaw : undefined,
    wilaya: wilayaNum !== undefined && wilayaNum >= 1 && wilayaNum <= 99 ? wilayaNum : undefined,
    from,
    to,
    q: q.length > 0 ? q : undefined,
    page: Math.max(1, pageNum),
  };
}

/** Africa/Algiers calendar days (inclusive) -> UTC instants [gte, lt). */
export function algiersDayRange(from?: string, to?: string): { gte?: string; lt?: string } {
  const range: { gte?: string; lt?: string } = {};
  if (from !== undefined) {
    range.gte = new Date(`${from}T00:00:00${ALGIERS_UTC_OFFSET}`).toISOString();
  }
  if (to !== undefined) {
    const nextDay = new Date(`${to}T00:00:00Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    range.lt = new Date(`${nextDay.toISOString().slice(0, 10)}T00:00:00${ALGIERS_UTC_OFFSET}`).toISOString();
  }
  return range;
}

export function proofKindFromPath(path: string): ProofKind {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp') return 'image';
  if (ext === 'pdf') return 'pdf';
  return 'unknown';
}

/** A proof must live in `<order id>/...` — the same rule the database enforces on approval. */
export function isProofPathForOrder(path: string, orderId: string): boolean {
  return path.startsWith(`${orderId}/`) && !path.includes('..');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readNumber(source: Record<string, unknown>, key: string): number {
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid metrics payload: "${key}" is not a finite number`);
  }
  return value;
}

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  if (typeof value !== 'string') {
    throw new Error(`Invalid metrics payload: "${key}" is not a string`);
  }
  return value;
}

/** Validates the jsonb returned by `admin_dashboard_metrics()` — never trust shapes across the wire. */
export function parseDashboardMetrics(raw: unknown): DashboardMetrics {
  if (!isRecord(raw)) throw new Error('Invalid metrics payload: not an object');

  const byStatusRaw = raw.orders_by_status;
  const ordersByStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
  if (isRecord(byStatusRaw)) {
    for (const status of ORDER_STATUSES) {
      const v = byStatusRaw[status];
      if (typeof v === 'number' && Number.isFinite(v)) ordersByStatus[status] = v;
    }
  }

  const lowStockRaw = raw.low_stock_items;
  const lowStockItems: LowStockItem[] = [];
  if (Array.isArray(lowStockRaw)) {
    for (const item of lowStockRaw) {
      if (!isRecord(item)) continue;
      lowStockItems.push({
        variantId: readString(item, 'variant_id'),
        sku: readString(item, 'sku'),
        productName: readString(item, 'product_name'),
        size: readString(item, 'size'),
        color: readString(item, 'color'),
        stock: readNumber(item, 'stock'),
      });
    }
  }

  return {
    generatedAt: readString(raw, 'generated_at'),
    dayStart: readString(raw, 'day_start'),
    lowStockThreshold: readNumber(raw, 'low_stock_threshold'),
    ordersToday: readNumber(raw, 'orders_today'),
    bookedToday: readNumber(raw, 'booked_today'),
    realizedToday: readNumber(raw, 'realized_today'),
    orders30d: readNumber(raw, 'orders_30d'),
    booked30d: readNumber(raw, 'booked_30d'),
    realized30d: readNumber(raw, 'realized_30d'),
    pendingConfirmations: readNumber(raw, 'pending_confirmations'),
    proofsToVerify: readNumber(raw, 'proofs_to_verify'),
    awaitingProof: readNumber(raw, 'awaiting_proof'),
    ordersByStatus,
    lowStockCount: readNumber(raw, 'low_stock_count'),
    lowStockItems,
  };
}

// ---------------------------------------------------------------------------
// Database row shapes (what PostgREST returns for the selects below)
// ---------------------------------------------------------------------------

type DbPaymentEmbed = {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  proof_path: string | null;
  created_at: string;
};

type DbOrderListRow = {
  id: string;
  public_id: string;
  customer_name: string;
  phone: string;
  wilaya_code: number;
  wilaya_name_fr: string;
  delivery_type: DeliveryType;
  total: number;
  status: OrderStatus;
  created_at: string;
  payments: DbPaymentEmbed[] | null;
};

type DbItemRow = {
  id: string;
  product_name_fr: string;
  product_name_ar: string;
  size: string;
  color_name_fr: string;
  color_name_ar: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  created_at: string;
};

type DbPaymentRow = {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  external_ref: string | null;
  proof_path: string | null;
  verified_at: string | null;
  reject_reason: string | null;
  created_at: string;
};

type DbHistoryRow = {
  id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  note: string | null;
  changed_by: string | null;
  created_at: string;
};

type DbOrderDetailRow = {
  id: string;
  public_id: string;
  customer_name: string;
  phone: string;
  wilaya_code: number;
  wilaya_name_fr: string;
  wilaya_name_ar: string;
  commune: string;
  address: string;
  delivery_type: DeliveryType;
  note: string | null;
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  carrier: string | null;
  tracking_number: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  items: DbItemRow[] | null;
  payments: DbPaymentRow[] | null;
  history: DbHistoryRow[] | null;
};

type DbProfileRow = { id: string; email: string | null; full_name: string | null };

type DbQueueRow = {
  id: string;
  order_id: string;
  status: PaymentStatus;
  amount: number;
  proof_path: string | null;
  reject_reason: string | null;
  verified_at: string | null;
  updated_at: string;
  order: {
    public_id: string;
    customer_name: string;
    phone: string;
    wilaya_name_fr: string;
    status: OrderStatus;
  } | null;
};

// ---------------------------------------------------------------------------
// Signed proof URLs
// ---------------------------------------------------------------------------

type ProofRequest = { key: string; orderId: string; path: string };

async function signProofLinks(requests: readonly ProofRequest[]): Promise<Map<string, ProofLink>> {
  const links = new Map<string, ProofLink>();
  const signable: ProofRequest[] = [];

  for (const req of requests) {
    if (!isProofPathForOrder(req.path, req.orderId)) {
      links.set(req.key, { url: null, kind: proofKindFromPath(req.path), error: 'invalid_path' });
    } else {
      signable.push(req);
    }
  }
  if (signable.length === 0) return links;

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.storage
    .from(PROOF_BUCKET)
    .createSignedUrls(
      signable.map((r) => r.path),
      PROOF_URL_TTL_SECONDS,
    );

  const urlByPath = new Map<string, string>();
  if (!error && data) {
    for (const row of data) {
      if (row.path && !row.error && row.signedUrl) urlByPath.set(row.path, row.signedUrl);
    }
  }

  for (const req of signable) {
    const url = urlByPath.get(req.path) ?? null;
    links.set(req.key, {
      url,
      kind: proofKindFromPath(req.path),
      error: url === null ? 'sign_failed' : null,
    });
  }
  return links;
}

// ---------------------------------------------------------------------------
// Orders list
// ---------------------------------------------------------------------------

const LIST_COLUMNS =
  'id, public_id, customer_name, phone, wilaya_code, wilaya_name_fr, delivery_type, total, status, created_at';
const PAYMENT_EMBED_COLUMNS = 'id, method, status, proof_path, created_at';

function latestPayment(payments: DbPaymentEmbed[] | null): DbPaymentEmbed | null {
  if (!payments || payments.length === 0) return null;
  return payments.reduce((a, b) => (a.created_at >= b.created_at ? a : b));
}

function mapListRow(row: DbOrderListRow): AdminOrderListRow {
  const payment = latestPayment(row.payments);
  return {
    id: row.id,
    publicId: row.public_id,
    customerName: row.customer_name,
    phone: row.phone,
    wilayaCode: row.wilaya_code,
    wilayaName: row.wilaya_name_fr,
    deliveryType: row.delivery_type,
    total: row.total,
    status: row.status,
    createdAt: row.created_at,
    paymentMethod: payment?.method ?? null,
    paymentStatus: payment?.status ?? null,
    hasProof: payment?.proof_path != null,
  };
}

export async function listAdminOrders(filters: OrderFilters): Promise<AdminOrderPage> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const filtersPayment = filters.paymentMethod !== undefined || filters.paymentStatus !== undefined;
  const select = filtersPayment
    ? `${LIST_COLUMNS}, payments!inner(${PAYMENT_EMBED_COLUMNS})`
    : `${LIST_COLUMNS}, payments(${PAYMENT_EMBED_COLUMNS})`;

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

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(fromIndex, toIndex);

  if (error) {
    // A page number past the end of the result set: fall back to the first page.
    if (error.code === 'PGRST103' && filters.page > 1) {
      return listAdminOrders({ ...filters, page: 1 });
    }
    throw error;
  }

  const total = count ?? 0;
  const rows = (data as unknown as DbOrderListRow[]).map(mapListRow);
  return {
    rows,
    total,
    page: filters.page,
    pageSize: ORDERS_PAGE_SIZE,
    pageCount: Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE)),
  };
}

// ---------------------------------------------------------------------------
// Order detail
// ---------------------------------------------------------------------------

const DETAIL_SELECT = [
  'id, public_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address,',
  'delivery_type, note, subtotal, shipping, total, status, carrier, tracking_number, shipped_at,',
  'delivered_at, created_at,',
  'items:order_items(id, product_name_fr, product_name_ar, size, color_name_fr, color_name_ar, unit_price, quantity, line_total, created_at),',
  'payments(id, method, status, amount, external_ref, proof_path, verified_at, reject_reason, created_at),',
  'history:order_status_history(id, from_status, to_status, note, changed_by, created_at)',
].join(' ');

function mapItem(row: DbItemRow): AdminOrderItem {
  return {
    id: row.id,
    productNameFr: row.product_name_fr,
    productNameAr: row.product_name_ar,
    size: row.size,
    colorNameFr: row.color_name_fr,
    colorNameAr: row.color_name_ar,
    unitPrice: row.unit_price,
    quantity: row.quantity,
    lineTotal: row.line_total,
  };
}

function mapPayment(row: DbPaymentRow, proof: ProofLink | null): AdminPayment {
  return {
    id: row.id,
    method: row.method,
    status: row.status,
    amount: row.amount,
    externalRef: row.external_ref,
    proofPath: row.proof_path,
    proof,
    verifiedAt: row.verified_at,
    rejectReason: row.reject_reason,
    createdAt: row.created_at,
  };
}

export async function getAdminOrder(publicId: string): Promise<AdminOrderDetail | null> {
  await requireAdmin();
  if (!PUBLIC_ID_RE.test(publicId)) return null;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('orders')
    .select(DETAIL_SELECT)
    .eq('public_id', publicId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const row = data as unknown as DbOrderDetailRow;
  const paymentRows = [...(row.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const historyRows = [...(row.history ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const itemRows = [...(row.items ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));

  // Admin names for the history timeline (one extra query, RLS lets admins read profiles).
  const actorIds = [...new Set(historyRows.map((h) => h.changed_by).filter((id): id is string => id !== null))];
  const actorLabels = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, email, full_name')
      .in('id', actorIds);
    if (profilesError) throw profilesError;
    for (const p of profiles as unknown as DbProfileRow[]) {
      const name = p.full_name?.trim();
      actorLabels.set(p.id, name ? name : (p.email ?? 'Administrateur'));
    }
  }

  const proofRequests: ProofRequest[] = paymentRows
    .filter((p) => p.proof_path !== null)
    .map((p) => ({ key: p.id, orderId: row.id, path: p.proof_path as string }));
  const proofLinks = await signProofLinks(proofRequests);

  const payments = paymentRows.map((p) => mapPayment(p, proofLinks.get(p.id) ?? null));
  const history: AdminHistoryEntry[] = historyRows.map((h) => ({
    id: h.id,
    fromStatus: h.from_status,
    toStatus: h.to_status,
    note: h.note,
    createdAt: h.created_at,
    changedByLabel: h.changed_by === null ? null : (actorLabels.get(h.changed_by) ?? 'Administrateur'),
  }));

  return {
    id: row.id,
    publicId: row.public_id,
    customerName: row.customer_name,
    phone: row.phone,
    wilayaCode: row.wilaya_code,
    wilayaNameFr: row.wilaya_name_fr,
    wilayaNameAr: row.wilaya_name_ar,
    commune: row.commune,
    address: row.address,
    deliveryType: row.delivery_type,
    note: row.note,
    subtotal: row.subtotal,
    shipping: row.shipping,
    total: row.total,
    status: row.status,
    carrier: row.carrier,
    trackingNumber: row.tracking_number,
    shippedAt: row.shipped_at,
    deliveredAt: row.delivered_at,
    createdAt: row.created_at,
    items: itemRows.map(mapItem),
    payments,
    payment: payments[0] ?? null,
    history,
  };
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  await requireAdmin();
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc('admin_dashboard_metrics', {
    p_tz: ADMIN_TZ,
    p_low_stock: LOW_STOCK_THRESHOLD,
  });
  if (error) throw error;
  return parseDashboardMetrics(data);
}

// ---------------------------------------------------------------------------
// BaridiMob verification queue
// ---------------------------------------------------------------------------

const QUEUE_SELECT =
  'id, order_id, status, amount, proof_path, reject_reason, verified_at, updated_at, order:orders!inner(public_id, customer_name, phone, wilaya_name_fr, status)';

function mapQueueRow(row: DbQueueRow, proof: ProofLink | null): ProofQueueItem | null {
  if (!row.order) return null;
  return {
    paymentId: row.id,
    orderId: row.order_id,
    publicId: row.order.public_id,
    customerName: row.order.customer_name,
    phone: row.order.phone,
    wilayaName: row.order.wilaya_name_fr,
    orderStatus: row.order.status,
    amount: row.amount,
    status: row.status,
    proofPath: row.proof_path,
    proof,
    rejectReason: row.reject_reason,
    // Last activity on the payment row: the proof upload time once a proof exists.
    uploadedAt: row.updated_at,
    reviewedAt: row.verified_at,
  };
}

export async function listProofQueue(): Promise<ProofQueue> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const [toVerifyRes, awaitingRes, rejectedRes] = await Promise.all([
    supabase
      .from('payments')
      .select(QUEUE_SELECT)
      .eq('method', 'manual_baridimob')
      .eq('status', 'awaiting_verification')
      .not('proof_path', 'is', null)
      .order('updated_at', { ascending: true })
      .limit(100),
    supabase
      .from('payments')
      .select(QUEUE_SELECT)
      .eq('method', 'manual_baridimob')
      .eq('status', 'awaiting_verification')
      .is('proof_path', null)
      .order('created_at', { ascending: true })
      .limit(100),
    supabase
      .from('payments')
      .select(QUEUE_SELECT)
      .eq('method', 'manual_baridimob')
      .eq('status', 'failed')
      .not('reject_reason', 'is', null)
      .order('verified_at', { ascending: false })
      .limit(20),
  ]);

  if (toVerifyRes.error) throw toVerifyRes.error;
  if (awaitingRes.error) throw awaitingRes.error;
  if (rejectedRes.error) throw rejectedRes.error;

  const toVerifyRows = toVerifyRes.data as unknown as DbQueueRow[];
  const awaitingRows = awaitingRes.data as unknown as DbQueueRow[];
  const rejectedRows = rejectedRes.data as unknown as DbQueueRow[];

  const proofLinks = await signProofLinks(
    toVerifyRows
      .filter((r) => r.proof_path !== null)
      .map((r) => ({ key: r.id, orderId: r.order_id, path: r.proof_path as string })),
  );

  const toItems = (rows: DbQueueRow[], withProof: boolean): ProofQueueItem[] =>
    rows
      .map((r) => mapQueueRow(r, withProof ? (proofLinks.get(r.id) ?? null) : null))
      .filter((item): item is ProofQueueItem => item !== null);

  return {
    toVerify: toItems(toVerifyRows, true),
    awaitingProof: toItems(awaitingRows, false),
    rejected: toItems(rejectedRows, false),
  };
}

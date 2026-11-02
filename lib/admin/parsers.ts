import type { OrderStatus } from '@/lib/types';
import { isOrderStatus, isPaymentMethod, isPaymentStatus, ORDER_STATUSES } from '@/lib/orders/transitions';
import type { OrderFilters, DashboardMetrics, RevenuePoint, LowStockItem, ProofKind } from './types';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALGIERS_UTC_OFFSET = '+01:00';

type RawParams = Record<string, string | string[] | undefined>;

export function firstParam(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v === undefined || v === '' ? undefined : v;
}

export function validDay(value: string | undefined): string | undefined {
  if (value === undefined || !DATE_RE.test(value)) return undefined;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10) === value ? value : undefined;
}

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

  const revenueByDayRaw = raw.revenue_by_day;
  const revenueByDay: RevenuePoint[] = [];
  if (Array.isArray(revenueByDayRaw)) {
    for (const item of revenueByDayRaw) {
      if (!isRecord(item)) continue;
      revenueByDay.push({ day: readString(item, 'day'), revenue: readNumber(item, 'revenue') });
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
    revenueByDay,
  };
}

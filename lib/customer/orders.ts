import 'server-only';
import { requireUser } from '@/lib/auth/require-user';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { DeliveryType, OrderStatus } from '@/lib/types';
import type { PaymentMethod, PaymentStatus } from '@/lib/orders/transitions';

export type CustomerOrderListRow = {
  id: string; publicId: string; total: number; status: OrderStatus; createdAt: string;
  itemCount: number; paymentMethod: PaymentMethod | null; paymentStatus: PaymentStatus | null;
  /** variantId + quantity per line, for the "Reorder" button — nothing else needed to repopulate the cart. */
  items: { variantId: string; quantity: number }[];
};

const LIST_SELECT = 'id, public_id, total, status, created_at, order_items(variant_id, quantity), payments(method, status, created_at)';

type DbListRow = {
  id: string; public_id: string; total: number; status: OrderStatus; created_at: string;
  order_items: { variant_id: string; quantity: number }[] | null;
  payments: { method: PaymentMethod; status: PaymentStatus; created_at: string }[] | null;
};

function latestPayment<T extends { created_at: string }>(rows: T[] | null): T | null {
  if (!rows || rows.length === 0) return null;
  return rows.reduce((a, b) => (a.created_at >= b.created_at ? a : b));
}

export async function listCustomerOrders(): Promise<CustomerOrderListRow[]> {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from('orders').select(LIST_SELECT).eq('customer_id', user.id).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;

  return (data as unknown as DbListRow[]).map((row) => {
    const payment = latestPayment(row.payments);
    return {
      id: row.id, publicId: row.public_id, total: row.total, status: row.status, createdAt: row.created_at,
      itemCount: (row.order_items ?? []).reduce((sum, i) => sum + i.quantity, 0),
      paymentMethod: payment?.method ?? null, paymentStatus: payment?.status ?? null,
      items: (row.order_items ?? []).map((i) => ({ variantId: i.variant_id, quantity: i.quantity })),
    };
  });
}

export type CustomerOrderDetail = {
  id: string; publicId: string; customerName: string; phone: string; wilayaNameFr: string; commune: string;
  address: string; deliveryType: DeliveryType; subtotal: number; shipping: number; total: number; status: OrderStatus;
  carrier: string | null; trackingNumber: string | null; createdAt: string; shippedAt: string | null; deliveredAt: string | null;
  items: { id: string; variantId: string; name: string; size: string; color: string; quantity: number; lineTotal: number }[];
  payment: { method: PaymentMethod; status: PaymentStatus } | null;
};

const DETAIL_SELECT = [
  'id, public_id, customer_name, phone, wilaya_name_fr, commune, address, delivery_type,',
  'subtotal, shipping, total, status, carrier, tracking_number, created_at, shipped_at, delivered_at,',
  'items:order_items(id, variant_id, product_name_fr, size, color_name_fr, quantity, line_total),',
  'payments(method, status, created_at)',
].join(' ');

type DbDetailRow = {
  id: string; public_id: string; customer_name: string; phone: string; wilaya_name_fr: string; commune: string;
  address: string; delivery_type: DeliveryType; subtotal: number; shipping: number; total: number; status: OrderStatus;
  carrier: string | null; tracking_number: string | null; created_at: string; shipped_at: string | null; delivered_at: string | null;
  items: { id: string; variant_id: string; product_name_fr: string; size: string; color_name_fr: string; quantity: number; line_total: number }[] | null;
  payments: { method: PaymentMethod; status: PaymentStatus; created_at: string }[] | null;
};

export async function getCustomerOrder(publicId: string): Promise<CustomerOrderDetail | null> {
  const user = await requireUser();
  if (!/^RS-[A-Za-z0-9-]{3,40}$/.test(publicId)) return null;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from('orders').select(DETAIL_SELECT).eq('public_id', publicId).eq('customer_id', user.id).maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const row = data as unknown as DbDetailRow;
  const payment = latestPayment(row.payments);
  return {
    id: row.id, publicId: row.public_id, customerName: row.customer_name, phone: row.phone, wilayaNameFr: row.wilaya_name_fr,
    commune: row.commune, address: row.address, deliveryType: row.delivery_type, subtotal: row.subtotal, shipping: row.shipping,
    total: row.total, status: row.status, carrier: row.carrier, trackingNumber: row.tracking_number, createdAt: row.created_at,
    shippedAt: row.shipped_at, deliveredAt: row.delivered_at,
    items: (row.items ?? []).map((i) => ({ id: i.id, variantId: i.variant_id, name: i.product_name_fr, size: i.size, color: i.color_name_fr, quantity: i.quantity, lineTotal: i.line_total })),
    payment: payment ? { method: payment.method, status: payment.status } : null,
  };
}

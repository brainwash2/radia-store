import type { DeliveryType, OrderStatus } from '@/lib/types';
import type { PaymentMethod, PaymentStatus } from '@/lib/orders/transitions';

/** Shared DTOs for the admin operations screens. Pure types: safe to import from client components. */

export const ORDERS_PAGE_SIZE = 25;
export const LOW_STOCK_THRESHOLD = 3;
export const PROOF_URL_TTL_SECONDS = 300;

// ---------------------------------------------------------------------------
// Orders list / detail
// ---------------------------------------------------------------------------

export type OrderFilters = {
  status?: OrderStatus;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  wilaya?: number;
  /** Inclusive, YYYY-MM-DD, Africa/Algiers calendar day. */
  from?: string;
  /** Inclusive, YYYY-MM-DD, Africa/Algiers calendar day. */
  to?: string;
  q?: string;
  page: number;
};

export type AdminOrderListRow = {
  id: string;
  publicId: string;
  customerName: string;
  phone: string;
  wilayaCode: number;
  wilayaName: string;
  deliveryType: DeliveryType;
  total: number;
  status: OrderStatus;
  createdAt: string;
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus | null;
  hasProof: boolean;
};

export type AdminOrderPage = {
  rows: AdminOrderListRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type ProofKind = 'image' | 'pdf' | 'unknown';

export type ProofLink = {
  /** Short-lived signed URL, or null when it could not be produced. */
  url: string | null;
  kind: ProofKind;
  error: 'invalid_path' | 'sign_failed' | null;
};

export type AdminOrderItem = {
  id: string;
  productNameFr: string;
  productNameAr: string;
  size: string;
  colorNameFr: string;
  colorNameAr: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export type AdminPayment = {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  externalRef: string | null;
  proofPath: string | null;
  proof: ProofLink | null;
  verifiedAt: string | null;
  rejectReason: string | null;
  createdAt: string;
};

export type AdminHistoryEntry = {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
  /** Display name of the admin, or null for system / customer events. */
  changedByLabel: string | null;
};

export type AdminOrderDetail = {
  id: string;
  publicId: string;
  customerName: string;
  phone: string;
  wilayaCode: number;
  wilayaNameFr: string;
  wilayaNameAr: string;
  commune: string;
  address: string;
  deliveryType: DeliveryType;
  note: string | null;
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  items: AdminOrderItem[];
  payments: AdminPayment[];
  /** The payment that currently governs the order (most recent). */
  payment: AdminPayment | null;
  history: AdminHistoryEntry[];
};

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export type LowStockItem = {
  variantId: string;
  sku: string;
  productName: string;
  size: string;
  color: string;
  stock: number;
};

export type DashboardMetrics = {
  generatedAt: string;
  dayStart: string;
  lowStockThreshold: number;
  ordersToday: number;
  /** DA, non-cancelled orders created today (Africa/Algiers). */
  bookedToday: number;
  /** DA, orders delivered today. */
  realizedToday: number;
  orders30d: number;
  booked30d: number;
  realized30d: number;
  pendingConfirmations: number;
  proofsToVerify: number;
  awaitingProof: number;
  ordersByStatus: Record<OrderStatus, number>;
  lowStockCount: number;
  lowStockItems: LowStockItem[];
};

// ---------------------------------------------------------------------------
// BaridiMob verification queue
// ---------------------------------------------------------------------------

export type ProofQueueItem = {
  paymentId: string;
  orderId: string;
  publicId: string;
  customerName: string;
  phone: string;
  wilayaName: string;
  orderStatus: OrderStatus;
  amount: number;
  status: PaymentStatus;
  proofPath: string | null;
  proof: ProofLink | null;
  rejectReason: string | null;
  uploadedAt: string;
  reviewedAt: string | null;
};

export type ProofQueue = {
  toVerify: ProofQueueItem[];
  awaitingProof: ProofQueueItem[];
  rejected: ProofQueueItem[];
};

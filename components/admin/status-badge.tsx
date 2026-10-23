import { cn } from '@/lib/utils';
import type { OrderStatus } from '@/lib/types';
import {
  PAYMENT_STATUS_LABELS_FR,
  STATUS_LABELS_FR,
  type PaymentStatus,
} from '@/lib/orders/transitions';

const BASE = 'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium';

const ORDER_TONES: Readonly<Record<OrderStatus, string>> = {
  new: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  confirmed: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  shipped: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200',
  delivered: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  returned: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200',
  cancelled: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200',
};

const PAYMENT_TONES: Readonly<Record<PaymentStatus, string>> = {
  pending: 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200',
  awaiting_verification: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  paid: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  failed: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  refunded: 'bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-200',
};

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return <span className={cn(BASE, ORDER_TONES[status], className)}>{STATUS_LABELS_FR[status]}</span>;
}

export function PaymentStatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  return <span className={cn(BASE, PAYMENT_TONES[status], className)}>{PAYMENT_STATUS_LABELS_FR[status]}</span>;
}

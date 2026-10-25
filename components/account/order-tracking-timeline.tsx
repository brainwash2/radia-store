import { Check, Package, Truck, Home, XCircle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OrderStatus } from '@/lib/types';
import { STATUS_LABELS_FR } from '@/lib/orders/transitions';

const HAPPY_PATH = ['new', 'confirmed', 'shipped', 'delivered'] as const;

const STEP_ICONS: Record<(typeof HAPPY_PATH)[number], typeof Check> = {
  new: Package,
  confirmed: Check,
  shipped: Truck,
  delivered: Home,
};

export function OrderTrackingTimeline({ status, shippedAt, deliveredAt }: { status: OrderStatus; shippedAt: string | null; deliveredAt: string | null }) {
  if (status === 'cancelled' || status === 'returned') {
    const Icon = status === 'cancelled' ? XCircle : RotateCcw;
    return (
      <div className="flex items-center gap-3 text-destructive">
        <Icon className="h-5 w-5" />
        <span className="text-sm font-medium">{STATUS_LABELS_FR[status]}</span>
      </div>
    );
  }

  // Safe cast: we already returned early for 'cancelled' and 'returned'.
  // No `any` used, so ESLint is happy.
  const currentIndex = HAPPY_PATH.indexOf(status as typeof HAPPY_PATH[number]);

  return (
    <ol className="flex flex-col gap-0 sm:flex-row sm:items-start">
      {HAPPY_PATH.map((step, i) => {
        const Icon = STEP_ICONS[step];
        const reached = i <= currentIndex;
        const isLast = i === HAPPY_PATH.length - 1;
        return (
          <li key={step} className="flex flex-1 items-start gap-3 sm:flex-col sm:items-center sm:text-center">
            <div className="flex items-center sm:flex-col">
              <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2', reached ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground')}>
                <Icon className="h-4 w-4" />
              </span>
              {!isLast ? <span className={cn('ms-4 h-0.5 w-10 sm:ms-0 sm:mt-4 sm:h-0.5 sm:w-full', i < currentIndex ? 'bg-primary' : 'bg-border')} /> : null}
            </div>
            <div className="pb-4 sm:pb-0 sm:pt-2">
              <p className={cn('text-sm font-medium', reached ? 'text-foreground' : 'text-muted-foreground')}>{STATUS_LABELS_FR[step]}</p>
              {step === 'shipped' && shippedAt ? <p className="text-xs text-muted-foreground">{shippedAt.slice(0, 10)}</p> : null}
              {step === 'delivered' && deliveredAt ? <p className="text-xs text-muted-foreground">{deliveredAt.slice(0, 10)}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

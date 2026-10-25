import { Link } from '@/i18n/routing';
import { OrderFiltersForm } from '@/components/admin/order-filters';
import { AdminOrdersTable } from '@/components/admin/admin-orders-table';
import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminOrders, parseOrderFilters } from '@/lib/admin/orders';
import { hasActiveFilters } from '@/lib/admin/filters';
import { formatDateTime, formatPhone } from '@/lib/admin/format';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/status-badge';
import { formatPrice } from '@/lib/format';
import { PAYMENT_METHOD_LABELS_FR } from '@/lib/orders/transitions';
import type { AdminOrderListRow } from '@/lib/admin/types';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function PaymentCell({ row }: { row: AdminOrderListRow }) {
  if (row.paymentMethod === null || row.paymentStatus === null) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{PAYMENT_METHOD_LABELS_FR[row.paymentMethod]}</p>
      <PaymentStatusBadge status={row.paymentStatus} />
    </div>
  );
}

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireAdminPage();

  const filters = parseOrderFilters(await searchParams);
  const result = await listAdminOrders(filters);
  const { rows } = result;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Commandes</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {result.total} commande{result.total > 1 ? 's' : ''}
          {hasActiveFilters(filters) ? ' correspondant aux filtres' : ''} · page {result.page} sur {result.pageCount}
        </p>
      </header>

      <OrderFiltersForm filters={filters} />

      {rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Aucune commande ne correspond à ces critères.
        </p>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/admin/orders/${row.publicId}`}
                  className="block rounded-md border border-border bg-card p-4 shadow-sm hover:border-primary/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs text-muted-foreground">{row.publicId}</p>
                      <p className="mt-0.5 truncate font-medium">{row.customerName}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatPhone(row.phone)} · {row.wilayaName}
                      </p>
                    </div>
                    <OrderStatusBadge status={row.status} />
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <PaymentCell row={row} />
                    <div className="text-right">
                      <p className="font-medium tabular-nums">{formatPrice(row.total)}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(row.createdAt)}</p>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <AdminOrdersTable rows={rows} page={result.page} pageCount={result.pageCount} />
        </>
      )}
    </div>
  );
}

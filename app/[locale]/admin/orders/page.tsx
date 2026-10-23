import { Link } from '@/i18n/routing';
import { OrderFiltersForm } from '@/components/admin/order-filters';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/status-badge';
import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminOrders, parseOrderFilters } from '@/lib/admin/orders';
import { hasActiveFilters, ordersQueryString } from '@/lib/admin/filters';
import { formatDateTime, formatPhone } from '@/lib/admin/format';
import type { AdminOrderListRow } from '@/lib/admin/types';
import { formatPrice } from '@/lib/format';
import { PAYMENT_METHOD_LABELS_FR } from '@/lib/orders/transitions';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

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

  const prevHref = result.page > 1 ? `/admin/orders${ordersQueryString(filters, { page: result.page - 1 })}` : null;
  const nextHref = result.page < result.pageCount ? `/admin/orders${ordersQueryString(filters, { page: result.page + 1 })}` : null;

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
          {/* Phones and small tablets: one card per order. */}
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

          {/* Desktop: table. */}
          <div className="hidden overflow-x-auto rounded-md border border-border bg-card shadow-sm md:block">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="p-3">Commande</th>
                  <th scope="col" className="p-3">Date</th>
                  <th scope="col" className="p-3">Client</th>
                  <th scope="col" className="p-3">Wilaya</th>
                  <th scope="col" className="p-3">Paiement</th>
                  <th scope="col" className="p-3 text-right">Total</th>
                  <th scope="col" className="p-3">Statut</th>
                  <th scope="col" className="p-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0 hover:bg-secondary/40">
                    <td className="p-3 font-mono text-xs">{row.publicId}</td>
                    <td className="whitespace-nowrap p-3 text-muted-foreground">{formatDateTime(row.createdAt)}</td>
                    <td className="p-3">
                      <p className="font-medium">{row.customerName}</p>
                      <p className="text-xs text-muted-foreground">{formatPhone(row.phone)}</p>
                    </td>
                    <td className="p-3">{row.wilayaName}</td>
                    <td className="p-3"><PaymentCell row={row} /></td>
                    <td className="whitespace-nowrap p-3 text-right font-medium tabular-nums">{formatPrice(row.total)}</td>
                    <td className="p-3"><OrderStatusBadge status={row.status} /></td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/orders/${row.publicId}`}
                        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        Voir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
            {prevHref ? (
              <Link href={prevHref} className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 text-sm hover:bg-secondary">
                ← Précédent
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-muted-foreground">
              Page {result.page} / {result.pageCount}
            </span>
            {nextHref ? (
              <Link href={nextHref} className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 text-sm hover:bg-secondary">
                Suivant →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </>
      )}
    </div>
  );
}

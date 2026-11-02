'use client';

import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { AdminOrdersTable } from '@/components/admin/admin-orders-table';
import { OrderFiltersForm } from '@/components/admin/order-filters';
import { parseOrderFilters } from '@/lib/admin/parsers';
import type { AdminOrderPage, OrderFilters } from '@/lib/admin/types';
import { Loader2 } from 'lucide-react';

async function fetchAdminOrders(filters: OrderFilters): Promise<AdminOrderPage> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.paymentMethod) params.set('method', filters.paymentMethod);
  if (filters.paymentStatus) params.set('payment', filters.paymentStatus);
  if (filters.wilaya) params.set('wilaya', String(filters.wilaya));
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.q) params.set('q', filters.q);
  if (filters.page > 1) params.set('page', String(filters.page));

  const res = await fetch(`/api/admin/orders?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch orders');
  return res.json();
}

export function AdminOrdersClient({ initialData }: { initialData: AdminOrderPage }) {
  const searchParams = useSearchParams();

  const filters = parseOrderFilters({
    status: searchParams.get('status') ?? undefined,
    method: searchParams.get('method') ?? undefined,
    payment: searchParams.get('payment') ?? undefined,
    wilaya: searchParams.get('wilaya') ?? undefined,
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
    q: searchParams.get('q') ?? undefined,
    page: searchParams.get('page') ?? undefined,
  });

  const { data, isFetching } = useQuery({
    queryKey: ['admin-orders', filters],
    queryFn: () => fetchAdminOrders(filters),
    initialData: initialData,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Commandes</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {data.total} commande{data.total > 1 ? 's' : ''} · page {data.page} sur {data.pageCount}
          {isFetching && <Loader2 className="inline-block ml-2 h-3 w-3 animate-spin" />}
        </p>
      </header>

      <OrderFiltersForm filters={filters} />

      {data.rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Aucune commande ne correspond à ces critères.
        </p>
      ) : (
        <AdminOrdersTable
          rows={data.rows}
          page={data.page}
          pageCount={data.pageCount}
        />
      )}
    </div>
  );
}

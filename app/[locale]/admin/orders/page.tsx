import { Suspense } from 'react';
import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminOrders } from '@/lib/admin/orders';
import { parseOrderFilters } from '@/lib/admin/parsers';
import { AdminOrdersClient } from '@/components/admin/admin-orders-client';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireAdminPage();
  const filters = parseOrderFilters(await searchParams);
  const initialData = await listAdminOrders(filters);

  return (
    <Suspense fallback={<div className="p-10 text-center animate-pulse">Chargement des commandes...</div>}>
      <AdminOrdersClient initialData={initialData} />
    </Suspense>
  );
}

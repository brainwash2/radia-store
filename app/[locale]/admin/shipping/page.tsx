import { Suspense } from 'react';
import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminShippingRates } from '@/lib/admin/shipping';
import { AdminShippingClient } from '@/components/admin/admin-shipping-client';

export default async function AdminShippingPage() {
  await requireAdminPage();
  const initialData = await listAdminShippingRates();

  return (
    <Suspense fallback={<div className="p-10 text-center animate-pulse">Chargement des tarifs...</div>}>
      <AdminShippingClient initialData={initialData} />
    </Suspense>
  );
}

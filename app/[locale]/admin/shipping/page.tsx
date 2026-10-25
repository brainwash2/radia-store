import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminShippingRates } from '@/lib/admin/shipping';
import { ShippingRatesTable } from '@/components/admin/shipping-rates-table';

export default async function AdminShippingPage() {
  await requireAdminPage();
  const rows = await listAdminShippingRates();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Tarifs de livraison</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {rows.length} wilayas · {rows.filter((r) => r.isActive).length} actives
        </p>
      </header>
      <ShippingRatesTable rows={rows} />
    </div>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { ShippingRatesTable } from '@/components/admin/shipping-rates-table';
import type { AdminShippingRow } from '@/lib/admin/shipping';
import { Loader2 } from 'lucide-react';

async function fetchShipping(): Promise<AdminShippingRow[]> {
  const res = await fetch('/api/admin/shipping');
  if (!res.ok) throw new Error('Failed');
  return res.json();
}

export function AdminShippingClient({ initialData }: { initialData: AdminShippingRow[] }) {
  const { data, isFetching } = useQuery({
    queryKey: ['admin-shipping'],
    queryFn: fetchShipping,
    initialData,
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl flex items-center gap-3">
          Tarifs de livraison
          {isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {data.length} wilayas · {data.filter((r) => r.isActive).length} actives
        </p>
      </header>
      <ShippingRatesTable rows={data} />
    </div>
  );
}

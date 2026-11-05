import { Suspense } from 'react';
import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminProductsPage, listCategories } from '@/lib/products/queries';
import { AdminProductsClient } from '@/components/admin/admin-products-client';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminProductsPage({ searchParams }: Props) {
  await requireAdminPage();
  const sp = await searchParams;
  const page = Number(sp.page || 1);

  const [initialData, categories] = await Promise.all([
    listAdminProductsPage({ page }),
    listCategories(),
  ]);

  return (
    <Suspense fallback={<div className="p-10 text-center animate-pulse">Chargement des produits...</div>}>
      <AdminProductsClient initialData={initialData} categories={categories} />
    </Suspense>
  );
}

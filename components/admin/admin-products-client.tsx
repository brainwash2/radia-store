'use client';

import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { AdminProductsTable } from '@/components/admin/admin-products-table';
import type { AdminProductPage, AdminProductRow, CategoryOption } from '@/lib/products/queries';
import { Loader2 } from 'lucide-react';

async function fetchProducts(page: number): Promise<AdminProductPage> {
  const res = await fetch(`/api/admin/products?page=${page}`);
  if (!res.ok) throw new Error('Failed');
  return res.json();
}

export function AdminProductsClient({ initialData, categories }: { initialData: AdminProductPage, categories: CategoryOption[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get('page') || 1);

  const { data, isFetching } = useQuery({
    queryKey: ['admin-products', page],
    queryFn: () => fetchProducts(page),
    initialData,
    placeholderData: keepPreviousData,
  });

  const goToPage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(nextPage));
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <section className="rounded-md bg-card p-4 shadow-sm md:p-6">
      <h1 className="mb-5 font-serif text-3xl flex items-center gap-3">
        Produits
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </h1>
      <AdminProductsTable
        products={data.rows}
        categories={categories}
        page={data.page}
        pageCount={data.pageCount}
        onPageChange={goToPage}
      />
    </section>
  );
}

import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { listCategories, listProducts } from '@/lib/products/queries';
import { parseProductFilters, type RawProductSearchParams } from '@/lib/products/filters';
import { ShopClient } from '@/components/shop-client';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawProductSearchParams>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Shop' });
  return {
    title: t('title'),
    description: t('subtitle'),
  };
}

export default async function ShopPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  const filters = parseProductFilters(sp);

  const [products, categories] = await Promise.all([
    listProducts(filters),
    listCategories(),
  ]);

  return (
    <Suspense fallback={null}>
      <ShopClient
        products={products}
        categories={categories}
        filters={filters}
        locale={locale as 'fr' | 'ar'}
      />
    </Suspense>
  );
}

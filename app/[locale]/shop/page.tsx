import { getTranslations } from 'next-intl/server';
import { listCategories, listProducts, type ProductFilters } from '@/lib/products/queries';
import { ShopClient } from '@/components/shop-client';

type SearchParams = {
  category?: string;
  size?: string;
  color?: string;
  min?: string;
  max?: string;
  sort?: string;
  q?: string;
};

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
};

function parseFilters(sp: SearchParams): ProductFilters {
  const toNum = (v?: string) => {
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const sort =
    sp.sort === 'new' || sp.sort === 'best' || sp.sort === 'asc' || sp.sort === 'desc'
      ? sp.sort
      : undefined;
  return {
    category: sp.category || undefined,
    size: sp.size || undefined,
    color: sp.color || undefined,
    minPrice: toNum(sp.min),
    maxPrice: toNum(sp.max),
    sort,
    q: sp.q || undefined,
  };
}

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
  const filters = parseFilters(sp);

  const [products, categories] = await Promise.all([
    listProducts(filters),
    listCategories(),
  ]);

  return (
    <ShopClient
      products={products}
      categories={categories}
      filters={filters}
      locale={locale as 'fr' | 'ar'}
    />
  );
}
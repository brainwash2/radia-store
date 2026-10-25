import { getTranslations } from 'next-intl/server';
import { AdminProductsTable } from '@/components/admin/admin-products-table';
import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminProductsPage, listCategories } from '@/lib/products/queries';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

function parsePage(raw: string | string[] | undefined): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = v !== undefined ? Number(v) : 1;
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export default async function AdminProductsPage({ params, searchParams }: Props) {
  await requireAdminPage();

  const { locale } = await params;
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const t = await getTranslations({ locale, namespace: 'Admin' });
  const [productPage, categories] = await Promise.all([listAdminProductsPage({ page }), listCategories()]);

  return (
    <section className="rounded-md bg-card p-4 shadow-sm md:p-6">
      <h1 className="mb-5 font-serif text-3xl">{t('products')}</h1>
      <AdminProductsTable products={productPage.rows} categories={categories} page={productPage.page} pageCount={productPage.pageCount} />
    </section>
  );
}

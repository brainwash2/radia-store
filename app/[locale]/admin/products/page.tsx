import { getTranslations } from 'next-intl/server';
import { AdminProductsTable } from '@/components/admin/admin-products-table';
import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminProducts, listCategories } from '@/lib/products/queries';

type Props = { params: Promise<{ locale: string }> };

/** Product management (the Step 3/4 CRUD), moved here from /admin so the dashboard can take over /admin. */
export default async function AdminProductsPage({ params }: Props) {
  await requireAdminPage();

  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Admin' });
  const [products, categories] = await Promise.all([listAdminProducts(), listCategories()]);

  return (
    <section className="rounded-md bg-card p-4 shadow-sm md:p-6">
      <h1 className="mb-5 font-serif text-3xl">{t('products')}</h1>
      <AdminProductsTable products={products} categories={categories} />
    </section>
  );
}

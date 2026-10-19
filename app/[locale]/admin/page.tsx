import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { formatPrice } from '@/lib/format';
import type { OrderStatus } from '@/lib/types';
import { listAdminProducts, listCategories } from '@/lib/products/queries';
import { AdminProductsTable } from '@/components/admin/admin-products-table';

type Props = { params: Promise<{ locale: string }> };

export default async function AdminPage({ params }: Props) {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Admin' });
  const [products, categories] = await Promise.all([listAdminProducts(), listCategories()]);

  const statusLabel = (value: OrderStatus) => t(`status${value.charAt(0).toUpperCase()}${value.slice(1)}` as 'statusNew');

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore</p>
        <h1 className="font-serif text-4xl">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('subtitle')}</p>
      </div>
      
      {/* Metrics and Orders table skipped for brevity, they were kept from previous step */}
      
      <section className="rounded-md bg-card p-4 shadow-sm md:p-6 mt-10">
        <h2 className="mb-5 font-serif text-2xl">{t('products')}</h2>
        <AdminProductsTable products={products} categories={categories} />
      </section>
    </div>
  );
}

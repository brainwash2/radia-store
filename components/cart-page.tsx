'use client';

import { useMemo } from 'react';
import { Link } from '@/i18n/routing';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import {
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  ArrowRight,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useCartStore } from '@/lib/cart-store';
import { formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { motion, AnimatePresence } from 'framer-motion';
import { ProductImage } from '@/components/product-image';

type VariantRow = {
  id: string;
  size: string;
  color_name_fr: string;
  color_name_ar: string;
  stock: number;
  products: {
    name_fr: string;
    name_ar: string;
    price: number;
    sale_price: number | null;
    product_images: { path: string; sort_order?: number }[];
  };
};

type VariantInfo = {
  nameFr: string;
  nameAr: string;
  price: number;
  image: string;
  size: string;
  colorNameFr: string;
  colorNameAr: string;
  stock: number;
};

async function fetchVariantInfo(variantIds: string[]): Promise<Map<string, VariantInfo>> {
  if (variantIds.length === 0) return new Map();

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from('product_variants')
    .select(
      'id, size, color_name_fr, color_name_ar, stock, products!inner(name_fr, name_ar, price, sale_price, product_images(path, sort_order))',
    )
    .in('id', variantIds);

  if (error) throw error;

  const rows = (data ?? []) as unknown as VariantRow[];
  const baseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
  const map = new Map<string, VariantInfo>();

  for (const row of rows) {
    const firstImage = [...(row.products.product_images ?? [])]
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))[0]?.path;

    const image = firstImage
      ? firstImage.startsWith('http')
        ? firstImage
        : baseUrl + '/storage/v1/object/public/product-images/' +
          firstImage.split('/').map(encodeURIComponent).join('/')
      : '/images/product-placeholder.svg';

    map.set(row.id, {
      nameFr: row.products.name_fr,
      nameAr: row.products.name_ar,
      price: row.products.sale_price ?? row.products.price,
      image,
      size: row.size,
      colorNameFr: row.color_name_fr,
      colorNameAr: row.color_name_ar,
      stock: Math.max(0, Number(row.stock) || 0),
    });
  }

  return map;
}

export function CartPage() {
  const t = useTranslations('Cart');
  const tCommon = useTranslations('Common');
  const tProduct = useTranslations('Product');
  const locale = useLocale() as 'fr' | 'ar';
  const { lines, updateQuantity, removeLine, clear } = useCartStore();

  const variantIds = useMemo(
    () => [...new Set(lines.map((line) => line.variantId))].sort(),
    [lines],
  );

  const {
    data: infoByVariant,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['cart-variants', variantIds],
    queryFn: () => fetchVariantInfo(variantIds),
    enabled: variantIds.length > 0,
    staleTime: 60_000,
    retry: 1,
  });

  const resolved = lines.map((line) => {
    const info = infoByVariant?.get(line.variantId);
    return {
      variantId: line.variantId,
      quantity: line.quantity,
      info,
      name: info ? (locale === 'ar' ? info.nameAr : info.nameFr) : '',
      price: info?.price ?? 0,
      image: info?.image ?? '/images/product-placeholder.svg',
      size: info?.size ?? '',
      colorName: info
        ? (locale === 'ar' ? info.colorNameAr : info.colorNameFr)
        : '',
      stock: info?.stock ?? 0,
    };
  });

  const subtotal = resolved.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );

  const hasUnverifiedItems =
    !infoByVariant ||
    resolved.some((item) => !item.info || item.stock <= 0 || item.quantity > item.stock);

  const canCheckout =
    !isLoading &&
    !isError &&
    lines.length > 0 &&
    !hasUnverifiedItems &&
    resolved.every((item) => item.price >= 0);

  if (lines.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-secondary">
          <ShoppingBag className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
        </div>
        <h1 className="font-serif text-3xl">{t('empty')}</h1>
        <p className="mt-2 text-muted-foreground">{t('emptyDesc')}</p>
        <Button asChild className="mt-7" size="lg">
          <Link href="/shop">{t('continueShopping')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            RadiaStore
          </p>
          <h1 className="font-serif text-4xl">{t('title')}</h1>
        </div>
        <button
          type="button"
          onClick={clear}
          className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-destructive hover:underline"
        >
          {t('clearCart')}
        </button>
      </div>

      {isError && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            {tCommon('error')}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
            {tCommon('retry')}
          </Button>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4" aria-busy={isLoading}>
          {isLoading && (
            <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {tCommon('loading')}
            </div>
          )}

          <AnimatePresence initial={false}>
            {resolved.map((item) => {
              const outOfStock = !item.info || item.stock <= 0;
              const exceedsStock = Boolean(item.info) && item.quantity > item.stock;
              const unavailable = outOfStock || exceedsStock;
              const maxQuantity = Math.min(item.stock, 10);

              return (
                <motion.article
                  key={item.variantId}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  className="flex gap-4 rounded-lg border border-border bg-card p-4 shadow-sm"
                >
                  <div className="relative h-32 w-24 shrink-0 overflow-hidden rounded-md bg-secondary">
                    <ProductImage
                      src={item.image}
                      alt={item.name || t('itemUnavailable')}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-medium">
                          {item.name || t('itemUnavailable')}
                        </h2>
                        {item.info && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            {t('size')}: {item.size} · {item.colorName}
                          </p>
                        )}
                        {unavailable && (
                          <p className="mt-2 text-xs font-medium text-destructive">
                            {outOfStock ? tProduct('outOfStock') : t('itemUnavailable')}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeLine(item.variantId)}
                        aria-label={t('removeItem') + ': ' + (item.name || item.variantId)}
                        className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={t('decreaseQuantity')}
                          className="flex h-8 w-8 items-center justify-center rounded-md border transition-colors hover:bg-secondary"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>

                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          aria-label={t('increaseQuantity')}
                          className="flex h-8 w-8 items-center justify-center rounded-md border transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
                          onClick={() =>
                            updateQuantity(
                              item.variantId,
                              Math.min(maxQuantity, item.quantity + 1),
                            )
                          }
                          disabled={item.quantity >= maxQuantity || outOfStock}
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>

                      {item.info && (
                        <strong className="text-lg tabular-nums">
                          {formatPrice(item.price * item.quantity)}
                        </strong>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>

        <aside className="h-fit rounded-lg border border-border bg-card p-6 shadow-sm lg:sticky lg:top-24">
          <h2 className="mb-6 font-serif text-2xl">{t('total')}</h2>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">{t('subtotal')}</span>
              <span className="font-medium tabular-nums">
                {isLoading || isError || !infoByVariant ? '—' : formatPrice(subtotal)}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">{t('shipping')}</span>
              <span className="text-end text-xs text-muted-foreground">
                {t('freeShippingNote')}
              </span>
            </div>
          </div>

          <div className="my-6 border-t border-border" />

          <div className="mb-6 flex justify-between gap-3 text-lg font-semibold">
            <span>{t('total')}</span>
            <span className="text-primary tabular-nums">
              {isLoading || isError || !infoByVariant ? '—' : formatPrice(subtotal)}
            </span>
          </div>

          {canCheckout ? (
            <Button asChild className="w-full" size="lg">
              <Link href="/checkout" className="flex items-center gap-2">
                {t('checkout')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button type="button" className="w-full" size="lg" disabled>
              {t('checkout')}
            </Button>
          )}

          {!canCheckout && !isError && !isLoading && (
            <p className="mt-3 text-xs leading-relaxed text-destructive" role="status">
              {t('itemUnavailable')}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

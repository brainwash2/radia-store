'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SlidersHorizontal } from 'lucide-react';
import { usePathname, useRouter } from '@/i18n/routing';
import { ALL_COLORS, ALL_SIZES, type Product } from '@/lib/types';
import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import type { CategoryOption, ProductFilters } from '@/lib/products/queries';

type Props = {
  products: Product[];
  categories: CategoryOption[];
  filters: ProductFilters;
  locale: 'fr' | 'ar';
};

export function ShopClient({ products, categories, filters, locale }: Props) {
  const t = useTranslations('Shop');
  
  const router = useRouter();
  const pathname = usePathname();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [minPrice, setMinPrice] = useState(filters.minPrice?.toString() ?? '');
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice?.toString() ?? '');

  // D15: keep local price inputs in sync when the URL changes (e.g. back button).
  useEffect(() => {
    setMinPrice(filters.minPrice?.toString() ?? '');
    setMaxPrice(filters.maxPrice?.toString() ?? '');
  }, [filters.minPrice, filters.maxPrice]);

  const pushFilters = (next: ProductFilters) => {
    const params = new URLSearchParams();
    if (next.category) params.set('category', next.category);
    if (next.size) params.set('size', next.size);
    if (next.color) params.set('color', next.color);
    if (next.minPrice !== undefined) params.set('min', String(next.minPrice));
    if (next.maxPrice !== undefined) params.set('max', String(next.maxPrice));
    if (next.sort) params.set('sort', next.sort);
    if (next.q) params.set('q', next.q);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const updateFilter = <K extends keyof ProductFilters>(key: K, value: ProductFilters[K]) => {
    const next: ProductFilters = { ...filters };
    if (value === undefined || value === '') {
      delete next[key];
    } else {
      next[key] = value;
    }
    pushFilters(next);
  };

  const submitPrice = (e: React.FormEvent) => {
    e.preventDefault();
    const next: ProductFilters = { ...filters };
    const min = minPrice.trim() === '' ? undefined : Number(minPrice);
    const max = maxPrice.trim() === '' ? undefined : Number(maxPrice);
    if (min !== undefined && Number.isFinite(min) && min >= 0) next.minPrice = min;
    else delete next.minPrice;
    if (max !== undefined && Number.isFinite(max) && max >= 0) next.maxPrice = max;
    else delete next.maxPrice;
    pushFilters(next);
  };

  const clearAll = () => {
    setDrawerOpen(false);
    router.push(pathname);
  };

  const filterContent = (
    <div className="space-y-7">
      <div>
        <label className="mb-2 block text-sm font-semibold">{t('category')}</label>
        <select
          value={filters.category ?? ''}
          onChange={(e) => updateFilter('category', e.target.value || undefined)}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">{t('allCategories')}</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name[locale]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold">{t('size')}</label>
        <div className="flex flex-wrap gap-2">
          {ALL_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() =>
                updateFilter('size', filters.size === s ? undefined : s)
              }
              className={`h-9 min-w-9 rounded-md border px-2 text-xs ${
                filters.size === s
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border hover:border-primary/50'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-3 block text-sm font-semibold">{t('color')}</label>
        <div className="flex flex-wrap gap-2">
          {ALL_COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              onClick={() =>
                updateFilter('color', filters.color === c.hex ? undefined : c.hex)
              }
              aria-label={c.name[locale]}
              className={`h-8 w-8 rounded-full border-2 ${
                filters.color === c.hex
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-black/10'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
      </div>

      <form onSubmit={submitPrice}>
        <label className="mb-3 block text-sm font-semibold">{t('priceRange')}</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder={t('priceFrom')}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder={t('priceTo')}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>
        <Button type="submit" variant="outline" size="sm" className="mt-2 w-full">
          {t('apply')}
        </Button>
      </form>

      <Button variant="outline" className="w-full" onClick={clearAll}>
        {t('clearAll')}
      </Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          RadiaStore
        </p>
        <h1 className="font-serif text-4xl md:text-5xl">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="mb-6 flex items-center justify-between gap-4 border-y border-border py-4">
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" className="md:hidden">
              <SlidersHorizontal className="me-2 h-4 w-4" />
              {t('filters')}
            </Button>
          </SheetTrigger>
          {/* D31: Sheet provides focus trap + scroll lock out of the box. */}
          <SheetContent side="left" className="w-[300px] overflow-y-auto">
            <SheetHeader>
              <SheetTitle className="font-serif text-2xl">{t('filters')}</SheetTitle>
            </SheetHeader>
            <div className="mt-6">{filterContent}</div>
          </SheetContent>
        </Sheet>

        <span className="text-sm text-muted-foreground">
          {t('resultsCount', { count: products.length })}
        </span>

        <select
          value={filters.sort ?? ''}
          onChange={(e) =>
            updateFilter('sort', (e.target.value || undefined) as ProductFilters['sort'])
          }
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">{t('sortBy')}</option>
          <option value="new">{t('sortNewest')}</option>
          {/* D15: 'best' sort added — home passes /shop?sort=best. */}
          <option value="best">{t('sortBest')}</option>
          <option value="asc">{t('sortPriceAsc')}</option>
          <option value="desc">{t('sortPriceDesc')}</option>
        </select>
      </div>

      <div className="grid gap-8 md:grid-cols-[220px_1fr] lg:grid-cols-[250px_1fr]">
        <aside className="hidden md:block">{filterContent}</aside>
        <div>
          {products.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <div className="flex min-h-[350px] flex-col items-center justify-center text-center">
              <p className="font-serif text-2xl">{t('noResults')}</p>
              <p className="mt-2 text-sm text-muted-foreground">{t('noResultsDesc')}</p>
              <Button variant="outline" className="mt-5" onClick={clearAll}>
                {t('clearFilters')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
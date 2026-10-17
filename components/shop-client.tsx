'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { SlidersHorizontal, X } from 'lucide-react';
import { products } from '@/data/products';
import { ALL_COLORS, ALL_SIZES } from '@/lib/types';
import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';

export function ShopClient() {
  return (
    <Suspense fallback={<ShopSkeleton />}>
      <ShopClientInner />
    </Suspense>
  );
}

function ShopClientInner() {
  const t = useTranslations('Shop');
  const locale = useLocale();
  const params = useSearchParams();
  const [drawer, setDrawer] = useState(false);
  const [category, setCategory] = useState(params.get('category') || '');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [sort, setSort] = useState(params.get('sort') === 'new' ? 'new' : '');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const query = params.get('q')?.toLowerCase() || '';

  const filteredProducts = useMemo(() => {
    const result = products.filter((product) => {
      const matchesQuery = !query || product.name.fr.toLowerCase().includes(query) || product.name.ar.includes(query);
      const matchesCategory = !category || product.category === category;
      const matchesSize = !size || product.sizes.includes(size);
      const matchesColor = !color || product.colors.some((item) => item.hex === color);
      const price = product.salePrice ?? product.price;
      const matchesMin = !minPrice || price >= Number(minPrice);
      const matchesMax = !maxPrice || price <= Number(maxPrice);
      return matchesQuery && matchesCategory && matchesSize && matchesColor && matchesMin && matchesMax;
    });
    return [...result].sort((a, b) =>
      sort === 'asc' ? (a.salePrice ?? a.price) - (b.salePrice ?? b.price)
        : sort === 'desc' ? (b.salePrice ?? b.price) - (a.salePrice ?? a.price)
        : sort === 'new' ? Number(b.isNew) - Number(a.isNew)
        : 0
    );
  }, [category, color, maxPrice, minPrice, query, size, sort]);

  const clear = () => { setCategory(''); setSize(''); setColor(''); setSort(''); setMinPrice(''); setMaxPrice(''); };

  const filterContent = (
    <div className="space-y-7">
      <FilterSelect label={t('category')} value={category} onChange={setCategory} options={[['', t('allCategories')], ['women', 'Femme'], ['men', 'Homme'], ['kids', 'Enfant'], ['accessories', 'Accessoires']]} />
      <FilterSelect label={t('size')} value={size} onChange={setSize} options={[['', t('allSizes')], ...ALL_SIZES.map((item) => [item, item])]} />
      <div>
        <label className="mb-3 block text-sm font-semibold">{t('color')}</label>
        <div className="flex flex-wrap gap-2">
          {ALL_COLORS.map((item) => (
            <button key={item.hex} type="button" onClick={() => setColor(color === item.hex ? '' : item.hex)} className={`h-8 w-8 rounded-full border-2 ${color === item.hex ? 'border-primary ring-2 ring-primary/20' : 'border-black/10'}`} style={{ backgroundColor: item.hex }} aria-label={item.name[locale as 'fr' | 'ar']} />
          ))}
        </div>
      </div>
      <div>
        <label className="mb-3 block text-sm font-semibold">{t('priceRange')}</label>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" placeholder={t('priceFrom')} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
          <input type="number" placeholder={t('priceTo')} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
        </div>
      </div>
      <Button variant="outline" className="w-full" onClick={clear}>{t('clearAll')}</Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore</p>
        <h1 className="font-serif text-4xl md:text-5xl">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('subtitle')}</p>
      </div>
      <div className="mb-6 flex items-center justify-between gap-4 border-y border-border py-4">
        <Button variant="outline" className="md:hidden" onClick={() => setDrawer(!drawer)}><SlidersHorizontal className="me-2 h-4 w-4" />{t('filters')}</Button>
        <span className="text-sm text-muted-foreground">{t('resultsCount', { count: filteredProducts.length })}</span>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
          <option value="">{t('sortBy')}</option>
          <option value="new">{t('sortNewest')}</option>
          <option value="asc">{t('sortPriceAsc')}</option>
          <option value="desc">{t('sortPriceDesc')}</option>
        </select>
      </div>
      <div className="grid gap-8 md:grid-cols-[220px_1fr] lg:grid-cols-[250px_1fr]">
        <aside className="hidden md:block">{filterContent}</aside>
        {drawer && (
          <div className="fixed inset-0 z-50 bg-background p-5 md:hidden">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-serif text-2xl">{t('filters')}</h2>
              <Button variant="ghost" size="icon" onClick={() => setDrawer(false)}><X className="h-5 w-5" /></Button>
            </div>
            {filterContent}
            <Button className="mt-6 w-full" onClick={() => setDrawer(false)}>{t('apply')}</Button>
          </div>
        )}
        <div>
          {filteredProducts.length ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
              {filteredProducts.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          ) : (
            <div className="flex min-h-[350px] flex-col items-center justify-center text-center">
              <p className="font-serif text-2xl">{t('noResults')}</p>
              <p className="mt-2 text-sm text-muted-foreground">{t('noResultsDesc')}</p>
              <Button variant="outline" className="mt-5" onClick={clear}>{t('clearFilters')}</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ShopSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-8 space-y-3">
        <div className="h-4 w-24 skeleton-shimmer rounded" />
        <div className="h-10 w-48 skeleton-shimmer rounded" />
        <div className="h-4 w-64 skeleton-shimmer rounded" />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="aspect-[3/4] w-full skeleton-shimmer rounded" />
            <div className="h-4 w-3/4 skeleton-shimmer rounded" />
            <div className="h-4 w-1/2 skeleton-shimmer rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[][] }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
        {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
      </select>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Minus, Plus, ShoppingBag, Truck } from 'lucide-react';
import { Link } from '@/i18n/routing';
import type { Product } from '@/lib/types';
import { useCartStore } from '@/lib/cart-store';
import { formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/button';

export function ProductDetail({ product, related }: { product: Product; related: Product[] }) {
  const t = useTranslations('Product');
  const locale = useLocale() as 'fr' | 'ar';
  const { addLine, openCart } = useCartStore();
  
  const [image, setImage] = useState(product.images[0]);
  const [size, setSize] = useState(product.sizes[0] ?? '');
  const [quantity, setQuantity] = useState(1);
  const price = product.salePrice ?? product.price;

  const stock = product.variants.find((item) => item.size === size)?.stock ?? 0;
  const maxQuantity = Math.max(stock, 0);

  useEffect(() => {
    document.body.dataset.stickyBar = 'true';
    return () => { delete document.body.dataset.stickyBar; };
  }, []);

  const addToCart = () => {
    if (stock <= 0) return;
    // NOTE: Since the current mock products don't have real variant UUIDs in the DB yet,
    // we are passing the product ID as a placeholder for the variantId. 
    const variantId = product.id; 
    addLine(variantId, quantity);
    openCart();
  };

  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-14">
        <div className="mb-6 text-sm text-muted-foreground">
          <Link href="/shop" className="hover:text-primary">{t('category')}</Link> / <span className="text-foreground">{product.name[locale]}</span>
        </div>
        <div className="grid gap-10 md:grid-cols-2 md:gap-14">
          <div className="flex flex-col-reverse gap-3 md:flex-row">
            <div className="flex gap-2 overflow-x-auto md:w-20 md:flex-col">
              {product.images.map((src, i) => (
                <button key={src} type="button" onClick={() => setImage(src)} className={`relative h-20 w-16 shrink-0 overflow-hidden border-2 md:h-24 md:w-20 ${src === image ? 'border-primary' : 'border-transparent'}`}>
                  <Image src={src} alt={`${product.name[locale]} — ${i + 1}`} fill sizes="80px" className="object-cover" />
                </button>
              ))}
            </div>
            <div className="relative aspect-[3/4] flex-1 overflow-hidden bg-secondary">
              <Image src={image} alt={product.name[locale]} fill sizes="(max-width: 768px) 100vw, 50vw" priority className="object-cover" />
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <h1 className="font-serif text-3xl md:text-4xl">{product.name[locale]}</h1>
              <p className="mt-3 text-2xl font-semibold text-primary">{formatPrice(price)}</p>
            </div>
            <p className="leading-relaxed text-muted-foreground">{product.description[locale]}</p>
            <div>
              <label className="mb-3 block text-sm font-semibold">{t('size')}</label>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((item) => {
                  const variantStock = product.variants.find((variant) => variant.size === item)?.stock ?? 0;
                  return (
                    <button key={item} type="button" disabled={variantStock <= 0} onClick={() => setSize(item)} className={`flex h-11 min-w-11 items-center justify-center rounded-md border px-3 text-sm ${size === item ? 'border-primary bg-primary text-primary-foreground' : 'border-border'} disabled:opacity-30`}>
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border border-border p-2">
              <span className="px-2 text-sm font-semibold">{t('quantity')}</span>
              <div className="flex items-center gap-2">
                <button type="button" className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-secondary" onClick={() => setQuantity(Math.max(1, quantity - 1))} disabled={quantity <= 1}><Minus className="h-4 w-4" /></button>
                <span className="w-7 text-center">{quantity}</span>
                <button type="button" className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-secondary" onClick={() => setQuantity(Math.min(Math.max(stock, 1), quantity + 1))} disabled={quantity >= maxQuantity}><Plus className="h-4 w-4" /></button>
              </div>
            </div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Truck className="h-4 w-4 text-primary" />{stock ? t('inStock') : t('outOfStock')}</p>
            <Button className="hidden w-full md:flex" size="lg" disabled={!stock} onClick={addToCart}><ShoppingBag className="me-2 h-4 w-4" />{t('addToCart')}</Button>
            <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-border bg-background p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden">
              <Button className="flex-1" disabled={!stock} onClick={addToCart}><ShoppingBag className="me-2 h-4 w-4" />{t('addToCart')}</Button>
            </div>
          </div>
        </div>
      </div>
      <section className="mx-auto max-w-7xl px-4 pb-20 md:px-8">
        <h2 className="mb-8 font-serif text-3xl">{t('relatedProducts')}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
          {related.map((item) => <ProductCard key={item.id} product={item} />)}
        </div>
      </section>
    </div>
  );
}
import { ProductCard } from '@/components/product-card';

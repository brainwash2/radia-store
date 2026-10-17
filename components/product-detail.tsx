'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Heart, Minus, Plus, Ruler, ShoppingBag, Truck } from 'lucide-react';
import { Link } from '@/i18n/routing';
import type { Product } from '@/lib/types';
import { useCartStore } from '@/lib/cart-store';
import { formatPrice } from '@/lib/format';
import { getRelatedProducts } from '@/data/products';
import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function ProductDetail({ product }: { product: Product }) {
  const t = useTranslations('Product');
  const locale = useLocale() as 'fr' | 'ar';
  const addItem = useCartStore((state) => state.addItem);
  const [image, setImage] = useState(product.images[0]);
  const [size, setSize] = useState(product.sizes[0]);
  const [color, setColor] = useState(product.colors[0]);
  const [quantity, setQuantity] = useState(1);
  const price = product.salePrice ?? product.price;
  const stock = product.variants.find((item) => item.size === size)?.stock ?? 0;
  const addToCart = () => addItem({ productId: product.id, slug: product.slug, name: product.name[locale], price, image: product.images[0], size, color: color.name[locale], quantity });

  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-14">
        <div className="mb-6 text-sm text-muted-foreground"><Link href="/shop" className="hover:text-primary">{t('category')}</Link> / <span className="text-foreground">{product.name[locale]}</span></div>
        <div className="grid gap-10 md:grid-cols-2 md:gap-14">
          <div className="flex flex-col-reverse gap-3 md:flex-row">
            <div className="flex gap-2 overflow-x-auto md:w-20 md:flex-col">
              {product.images.map((src) => <button key={src} type="button" onClick={() => setImage(src)} className={`h-20 w-16 shrink-0 overflow-hidden border-2 md:h-24 md:w-20 ${src === image ? 'border-primary' : 'border-transparent'}`}><img src={src} alt="" className="h-full w-full object-cover" /></button>)}
            </div>
            <div className="aspect-[3/4] flex-1 overflow-hidden bg-secondary"><img src={image} alt={product.name[locale]} className="h-full w-full object-cover" /></div>
          </div>
          <div className="space-y-6">
            <div><div className="mb-3 flex gap-2">{product.isNew && <span className="rounded-sm bg-secondary px-2 py-1 text-xs font-semibold">{t('new')}</span>}{product.isBestSeller && <span className="rounded-sm bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">{t('bestSeller')}</span>}</div><h1 className="font-serif text-3xl md:text-4xl">{product.name[locale]}</h1><p className="mt-3 text-2xl font-semibold text-primary">{formatPrice(price)} {product.salePrice && <span className="ms-2 text-sm text-muted-foreground line-through">{formatPrice(product.price)}</span>}</p></div>
            <p className="leading-relaxed text-muted-foreground">{product.description[locale]}</p>
            <div>
              <div className="mb-3 flex items-center justify-between"><label className="text-sm font-semibold">{t('size')}</label><Dialog><DialogTrigger asChild><button className="flex items-center gap-1 text-xs text-primary underline"><Ruler className="h-3.5 w-3.5" />{t('sizeGuide')}</button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>{t('sizeGuideTitle')}</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">{t('sizeGuideDesc')}</p><div className="mt-4 grid grid-cols-4 gap-2 text-center text-sm"><span className="bg-secondary p-2">{t('size')}</span><span className="bg-secondary p-2">{t('sizeGuideCm')}</span><span className="bg-secondary p-2">{t('sizeGuideWaist')}</span><span className="bg-secondary p-2">{t('sizeGuideHips')}</span>{['S', 'M', 'L', 'XL'].map((item, index) => <div key={item} className="contents"><span className="p-2 font-medium">{item}</span><span className="p-2">{88 + index * 4}</span><span className="p-2">{68 + index * 4}</span><span className="p-2">{92 + index * 4}</span></div>)}</div></DialogContent></Dialog></div>
              <div className="flex flex-wrap gap-2">{product.sizes.map((item) => <button key={item} type="button" disabled={!product.variants.find((variant) => variant.size === item)?.stock} onClick={() => setSize(item)} className={`flex h-11 min-w-11 items-center justify-center rounded-md border px-3 text-sm ${size === item ? 'border-primary bg-primary text-primary-foreground' : 'border-border'} disabled:cursor-not-allowed disabled:opacity-30`}>{item}</button>)}</div>
            </div>
            <div><label className="mb-3 block text-sm font-semibold">{t('color')}: {color.name[locale]}</label><div className="flex gap-3">{product.colors.map((item) => <button key={item.hex} type="button" onClick={() => setColor(item)} className={`h-9 w-9 rounded-full border-2 ${color.hex === item.hex ? 'border-primary ring-2 ring-primary/20' : 'border-black/10'}`} style={{ backgroundColor: item.hex }} aria-label={item.name[locale]} />)}</div></div>
            <div className="flex items-center justify-between rounded-md border border-border p-2"><span className="px-2 text-sm font-semibold">{t('quantity')}</span><div className="flex items-center gap-2"><button type="button" className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-secondary" onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus className="h-4 w-4" /></button><span className="w-7 text-center">{quantity}</span><button type="button" className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-secondary" onClick={() => setQuantity(Math.min(Math.max(stock, 1), quantity + 1))}><Plus className="h-4 w-4" /></button></div></div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Truck className="h-4 w-4 text-primary" />{stock ? t('inStock') : t('outOfStock')}</p>
            <Button className="hidden w-full md:flex" size="lg" disabled={!stock} onClick={addToCart}><ShoppingBag className="me-2 h-4 w-4" />{t('addToCart')}</Button>
            <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-border bg-background p-3 md:hidden"><Button variant="outline" size="icon" aria-label="Favorite"><Heart className="h-4 w-4" /></Button><Button className="flex-1" disabled={!stock} onClick={addToCart}><ShoppingBag className="me-2 h-4 w-4" />{t('addToCart')}</Button></div>
          </div>
        </div>
      </div>
      <section className="mx-auto max-w-7xl px-4 pb-20 md:px-8"><h2 className="mb-8 font-serif text-3xl">{t('relatedProducts')}</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">{getRelatedProducts(product).map((item) => <ProductCard key={item.id} product={item} />)}</div></section>
    </div>
  );
}

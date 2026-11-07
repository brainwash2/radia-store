'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Minus, Plus, ShoppingBag, Truck, Maximize2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from '@/i18n/routing';
import type { Product, ProductVariant } from '@/lib/types';
import { useCartStore } from '@/lib/cart-store';
import { formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { ProductCard } from '@/components/product-card';

const MAX_LINE_QUANTITY = 10;

function findVariant(product: Product, size: string, colorName: string | undefined): ProductVariant | undefined {
  return product.variants.find((v) => v.size === size && (colorName === undefined || v.color === colorName));
}
function pickSize(product: Product, colorName: string | undefined, preferred: string): string {
  const inStock = (s: string) => (findVariant(product, s, colorName)?.stock ?? 0) > 0;
  if (preferred && inStock(preferred)) return preferred;
  return product.sizes.find(inStock) ?? preferred ?? product.sizes[0] ?? '';
}

export function ProductDetail({ product, related }: { product: Product; related: Product[] }) {
  const t = useTranslations('Product');
  const locale = useLocale() as 'fr' | 'ar';
  const { addLine, openCart } = useCartStore();
  const initialColorName = product.colors[0]?.name.fr;
  
  const [image, setImage] = useState(product.images[0]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [colorHex, setColorHex] = useState<string | undefined>(product.colors[0]?.hex);
  const [size, setSize] = useState(() => pickSize(product, initialColorName, product.sizes[0] ?? ''));
  const [quantity, setQuantity] = useState(1);
  
  const price = product.salePrice ?? product.price;
  const selectedColor = product.colors.find((c) => c.hex === colorHex);
  const colorName = selectedColor?.name.fr;
  const variant = findVariant(product, size, colorName);
  const stock = variant?.stock ?? 0;
  const maxQuantity = Math.min(Math.max(stock, 0), MAX_LINE_QUANTITY);
  const safeQuantity = Math.min(Math.max(quantity, 1), Math.max(maxQuantity, 1));

  useEffect(() => { document.body.dataset.stickyBar = 'true'; return () => { delete document.body.dataset.stickyBar; }; }, []);

  const selectColor = (hex: string) => {
    const next = product.colors.find((c) => c.hex === hex);
    setColorHex(hex);
    setSize((current) => pickSize(product, next?.name.fr, current));
    setQuantity(1);
  };
  const selectSize = (next: string) => { setSize(next); setQuantity(1); };
  const addToCart = () => { if (!variant || variant.stock <= 0) return; addLine(variant.id, safeQuantity); openCart(); };

  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-14">
        <div className="mb-6 text-sm text-muted-foreground"><Link href="/shop" className="hover:text-primary">{t('category')}</Link> / <span className="text-foreground">{product.name[locale]}</span></div>
        
        <div className="grid gap-10 md:grid-cols-2 md:gap-14">
          <div className="flex flex-col-reverse gap-3 md:flex-row">
            <div className="flex gap-2 overflow-x-auto md:w-20 md:flex-col">
              {product.images.map((src, i) => (
                <button key={src} type="button" onClick={() => setImage(src)} className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-md border-2 md:h-24 md:w-20 transition-all ${src === image ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'}`}><Image src={src} alt={`${product.name[locale]} — ${i + 1}`} fill sizes="80px" className="object-cover" /></button>
              ))}
            </div>
            <div 
              className="group relative aspect-[3/4] flex-1 overflow-hidden rounded-md bg-secondary cursor-zoom-in" 
              onClick={() => setLightboxOpen(true)}
            >
              <Image src={image} alt={product.name[locale]} fill sizes="(max-width: 768px) 100vw, 50vw" priority className="object-cover transition-transform duration-500 group-hover:scale-105" />
              <div className="absolute top-4 right-4 bg-background/80 p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                <Maximize2 className="h-4 w-4" />
              </div>
            </div>
          </div>
          
          <div className="space-y-6">
            <div><h1 className="font-serif text-3xl md:text-4xl">{product.name[locale]}</h1><p className="mt-3 text-2xl font-semibold text-primary">{formatPrice(price)}</p></div>
            <p className="leading-relaxed text-muted-foreground">{product.description[locale]}</p>
            
            {product.colors.length > 0 && (
              <div>
                <label className="mb-3 block text-sm font-semibold">{t('color')}{selectedColor && <span className="ms-2 font-normal text-muted-foreground">{selectedColor.name[locale]}</span>}</label>
                <div className="flex flex-wrap gap-2">{product.colors.map((c) => <button key={c.hex} type="button" onClick={() => selectColor(c.hex)} aria-label={c.name[locale]} aria-pressed={colorHex === c.hex} title={c.name[locale]} className={`h-9 w-9 rounded-full border-2 transition-transform hover:scale-110 ${colorHex === c.hex ? 'border-primary ring-2 ring-primary/20 scale-110' : 'border-black/10'}`} style={{ backgroundColor: c.hex }} />)}</div>
              </div>
            )}
            
            <div>
              <label className="mb-3 block text-sm font-semibold">{t('size')}</label>
              <div className="flex flex-wrap gap-2">{product.sizes.map((item) => { const variantStock = findVariant(product, item, colorName)?.stock ?? 0; return <button key={item} type="button" disabled={variantStock <= 0} onClick={() => selectSize(item)} className={`flex h-11 min-w-11 items-center justify-center rounded-md border px-3 text-sm transition-colors ${size === item ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/50'} disabled:opacity-30`}>{item}</button>; })}</div>
            </div>
            
            <div className="flex items-center justify-between rounded-md border border-border p-2">
              <span className="px-2 text-sm font-semibold">{t('quantity')}</span>
              <div className="flex items-center gap-2">
                <button type="button" className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-secondary transition-colors" onClick={() => setQuantity(Math.max(1, safeQuantity - 1))} disabled={safeQuantity <= 1}><Minus className="h-4 w-4" /></button>
                <span className="w-7 text-center">{safeQuantity}</span>
                <button type="button" className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-secondary transition-colors" onClick={() => setQuantity(Math.min(Math.max(maxQuantity, 1), safeQuantity + 1))} disabled={safeQuantity >= maxQuantity}><Plus className="h-4 w-4" /></button>
              </div>
            </div>
            
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Truck className="h-4 w-4 text-primary" />{stock ? t('inStock') : t('outOfStock')}</p>
            <Button className="hidden w-full md:flex" size="lg" disabled={!stock} onClick={addToCart}><ShoppingBag className="me-2 h-4 w-4" />{t('addToCart')}</Button>
            
            <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-border bg-background p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden"><Button className="flex-1" disabled={!stock} onClick={addToCart}><ShoppingBag className="me-2 h-4 w-4" />{t('addToCart')}</Button></div>
          </div>
        </div>
      </div>
      
      <section className="mx-auto max-w-7xl px-4 pb-20 md:px-8"><h2 className="mb-8 font-serif text-3xl">{t('relatedProducts')}</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">{related.map((item) => <ProductCard key={item.id} product={item} />)}</div></section>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
            onClick={() => setLightboxOpen(false)}
          >
            <button className="absolute top-6 right-6 text-white hover:text-gray-300" onClick={() => setLightboxOpen(false)}>
              <X className="h-8 w-8" />
            </button>
            <motion.div 
              initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="relative w-full max-w-4xl aspect-[3/4] md:aspect-auto md:h-[85vh]"
            >
              <Image src={image} alt={product.name[locale]} fill className="object-contain" sizes="100vw" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

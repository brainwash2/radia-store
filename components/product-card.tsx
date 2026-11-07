'use client';

import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { useTranslations, useLocale } from 'next-intl';
import { Heart, ShoppingBag, Eye } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Product } from '@/lib/types';
import { formatPrice } from '@/lib/format';
import { useCartStore } from '@/lib/cart-store';
import { Button } from '@/components/ui/button';

export function ProductCard({ product }: { product: Product }) {
  const t = useTranslations('Home');
  const locale = useLocale() as 'fr' | 'ar';
  const price = product.salePrice ?? product.price;
  const discount = product.salePrice
    ? Math.round(((product.price - product.salePrice) / product.price) * 100)
    : 0;
  
  const addLine = useCartStore((s) => s.addLine);
  const openCart = useCartStore((s) => s.openCart);

  // Quick add: picks the first available variant
  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent navigation to product page
    const availableVariant = product.variants.find(v => v.stock > 0);
    if (availableVariant) {
      addLine(availableVariant.id, 1);
      openCart();
    }
  };

  return (
    <motion.article 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.4 }}
      className="group relative flex flex-col min-w-0"
    >
      <Link href={`/product/${product.slug}`} className="block relative aspect-[3/4] overflow-hidden rounded-md bg-secondary mb-3 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
        <Image
          src={product.images[0]}
          alt={product.name[locale]}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition duration-700 group-hover:scale-110"
        />
        
        {/* Badges */}
        <div className="absolute start-3 top-3 flex flex-col gap-1.5 z-10">
          {product.isNew && (
            <span className="rounded-sm bg-background/95 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm">
              {t('new')}
            </span>
          )}
          {product.isBestSeller && (
            <span className="rounded-sm bg-primary px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground">
              {t('bestSeller')}
            </span>
          )}
          {product.salePrice && (
            <span className="rounded-sm bg-[#f4d8ce] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#9b3f2b]">
              -{discount}%
            </span>
          )}
        </div>

        {/* Wishlist */}
        <button
          type="button"
          onClick={(event) => event.preventDefault()}
          className="absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-background/90 opacity-0 transition duration-300 group-hover:opacity-100 z-10 hover:bg-background shadow-sm"
          aria-label="Add to wishlist"
        >
          <Heart className="h-4 w-4" />
        </button>

        {/* Hover Actions (Glassmorphism) */}
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-2">
           <Button onClick={handleQuickAdd} className="translate-y-4 group-hover:translate-y-0 transition-transform duration-300 shadow-xl" size="sm">
              <ShoppingBag className="me-2 h-4 w-4" />
              Ajouter
           </Button>
        </div>
      </Link>

      <div className="flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/product/${product.slug}`}
            className="line-clamp-1 text-sm font-medium hover:text-primary transition-colors"
          >
            {product.name[locale]}
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 text-sm font-semibold">
            {product.salePrice && (
              <span className="text-xs text-muted-foreground line-through">
                {formatPrice(product.price)}
              </span>
            )}
            <span className={product.salePrice ? 'text-primary' : ''}>
              {formatPrice(price)}
            </span>
          </div>
        </div>
        
        <div className="flex items-center justify-between mt-2">
          <div className="flex gap-1.5">
            {product.colors.slice(0, 4).map((color) => (
              <span
                key={color.hex}
                className="h-3 w-3 rounded-full border border-black/10 shadow-sm"
                style={{ backgroundColor: color.hex }}
                title={color.name[locale]}
              />
            ))}
          </div>
          <Link href={`/product/${product.slug}`} className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
            <Eye className="h-3 w-3" /> Détails
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

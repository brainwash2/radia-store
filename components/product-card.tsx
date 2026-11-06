'use client';

import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { useTranslations, useLocale } from 'next-intl';
import { Heart, ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Product } from '@/lib/types';
import { formatPrice } from '@/lib/format';

export function ProductCard({ product }: { product: Product }) {
  const t = useTranslations('Home');
  const locale = useLocale() as 'fr' | 'ar';
  const price = product.salePrice ?? product.price;
  const discount = product.salePrice
    ? Math.round(((product.price - product.salePrice) / product.price) * 100)
    : 0;

  return (
    <motion.article 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.4 }}
      className="group relative min-w-0"
    >
      <Link href={`/product/${product.slug}`} className="block">
        <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-secondary">
          <Image
            src={product.images[0]}
            alt={product.name[locale]}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="absolute start-3 top-3 flex flex-col gap-1.5">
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
          <button
            type="button"
            onClick={(event) => event.preventDefault()}
            className="absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-background/90 opacity-0 transition duration-300 group-hover:opacity-100"
            aria-label="Add to wishlist"
          >
            <Heart className="h-4 w-4" />
          </button>
          <div className="absolute inset-x-0 bottom-0 translate-y-full bg-primary/95 backdrop-blur-sm px-3 py-3 text-center text-xs font-semibold text-primary-foreground transition-transform duration-300 group-hover:translate-y-0">
            <ShoppingBag className="me-2 inline-block h-3.5 w-3.5" />
            {t('shopNow')}
          </div>
        </div>
      </Link>
      <div className="space-y-1.5 pt-3">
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
      </div>
    </motion.article>
  );
}

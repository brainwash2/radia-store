'use client';

import { Link } from '@/i18n/routing';
import { useTranslations, useLocale } from 'next-intl';
import { ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Product } from '@/lib/types';
import { formatPrice } from '@/lib/format';
import { useCartStore } from '@/lib/cart-store';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/product-image';

export function ProductCard({ product }: { product: Product }) {
  const tHome = useTranslations('Home');
  const tProduct = useTranslations('Product');
  const locale = useLocale() as 'fr' | 'ar';
  const price = product.salePrice ?? product.price;
  const discount =
    product.salePrice && product.price > 0
      ? Math.round(((product.price - product.salePrice) / product.price) * 100)
      : 0;

  const addLine = useCartStore((state) => state.addLine);
  const openCart = useCartStore((state) => state.openCart);
  const availableVariant = product.variants.find((variant) => variant.stock > 0);
  const existingQuantity = useCartStore((state) =>
    availableVariant
      ? state.lines.find((line) => line.variantId === availableVariant.id)?.quantity ?? 0
      : 0,
  );
  const canQuickAdd = Boolean(
    availableVariant && existingQuantity < availableVariant.stock,
  );

  const handleQuickAdd = () => {
    if (!availableVariant || !canQuickAdd) return;
    addLine(availableVariant.id, 1);
    openCart();
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.35 }}
      data-testid="product-card"
      className="group flex min-w-0 flex-col"
    >
      <Link
        href={'/product/' + product.slug}
        className="relative mb-3 block aspect-[3/4] overflow-hidden rounded-sm bg-secondary shadow-sm transition-shadow duration-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
      >
        <ProductImage
          src={product.images[0]}
          alt={product.name[locale]}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />

        <div className="absolute start-3 top-3 z-10 flex flex-col items-start gap-1.5">
          {product.isNew && (
            <span className="rounded-sm bg-background/95 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm">
              {tHome('new')}
            </span>
          )}
          {product.isBestSeller && (
            <span className="rounded-sm bg-primary px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground">
              {tHome('bestSeller')}
            </span>
          )}
          {discount > 0 && (
            <span className="rounded-sm bg-[#f4d8ce] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#9b3f2b]">
              -{discount}%
            </span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={'/product/' + product.slug}
            className="line-clamp-2 min-w-0 text-sm font-medium leading-snug transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {product.name[locale]}
          </Link>

          <div className="flex shrink-0 flex-col items-end gap-0.5 text-sm font-semibold">
            <span className={discount > 0 ? 'text-primary' : ''}>
              {formatPrice(price)}
            </span>
            {discount > 0 && (
              <span className="text-xs font-normal text-muted-foreground line-through">
                {formatPrice(product.price)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex min-h-8 items-center gap-1.5" aria-label={tProduct('color')}>
          {product.colors.slice(0, 5).map((color) => (
            <span
              key={color.hex}
              className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/10"
              style={{ backgroundColor: color.hex }}
              title={color.name[locale]}
              aria-label={color.name[locale]}
            />
          ))}
          {product.colors.length > 5 && (
            <span className="text-[10px] text-muted-foreground">
              +{product.colors.length - 5}
            </span>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3 h-9 w-full gap-2 rounded-sm text-xs"
          onClick={handleQuickAdd}
          disabled={!canQuickAdd}
          aria-label={
            !availableVariant
              ? tProduct('outOfStock') + ': ' + product.name[locale]
              : !canQuickAdd
                ? tProduct('stockLimitReached') + ': ' + product.name[locale]
                : tProduct('addToCart') + ': ' + product.name[locale]
          }
        >
          <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
          {!availableVariant
            ? tProduct('outOfStock')
            : canQuickAdd
              ? tProduct('addToCart')
              : tProduct('stockLimitReached')}
        </Button>
      </div>
    </motion.article>
  );
}

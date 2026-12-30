'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Minus, Plus, ShoppingBag, Truck, Maximize2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from '@/i18n/routing';
import type { Product, ProductVariant } from '@/lib/types';
import { useCartStore } from '@/lib/cart-store';
import { formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { ProductCard } from '@/components/product-card';
import { ProductImage } from '@/components/product-image';

const MAX_LINE_QUANTITY = 10;

function findVariant(
  product: Product,
  size: string,
  colorName: string | undefined,
): ProductVariant | undefined {
  return product.variants.find(
    (variant) =>
      variant.size === size &&
      (colorName === undefined || variant.color === colorName),
  );
}

function pickSize(
  product: Product,
  colorName: string | undefined,
  preferred: string,
): string {
  const inStock = (candidate: string) =>
    (findVariant(product, candidate, colorName)?.stock ?? 0) > 0;

  if (preferred && inStock(preferred)) return preferred;
  return product.sizes.find(inStock) ?? preferred ?? product.sizes[0] ?? '';
}

export function ProductDetail({
  product,
  related,
}: {
  product: Product;
  related: Product[];
}) {
  const t = useTranslations('Product');
  const locale = useLocale() as 'fr' | 'ar';
  const { addLine, openCart } = useCartStore();
  const initialColorName = product.colors[0]?.name.fr;

  const [image, setImage] = useState(product.images[0] ?? null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [colorHex, setColorHex] = useState<string | undefined>(
    product.colors[0]?.hex,
  );
  const [size, setSize] = useState(() =>
    pickSize(product, initialColorName, product.sizes[0] ?? ''),
  );
  const [quantity, setQuantity] = useState(1);

  const price = product.salePrice ?? product.price;
  const hasDiscount =
    product.salePrice !== undefined && product.salePrice < product.price;
  const selectedColor = product.colors.find(
    (color) => color.hex === colorHex,
  );
  const colorName = selectedColor?.name.fr;
  const variant = findVariant(product, size, colorName);
  const stock = variant?.stock ?? 0;
  const existingQuantity = useCartStore(
    (state) =>
      state.lines.find((line) => line.variantId === variant?.id)?.quantity ?? 0,
  );
  const remainingStock = Math.max(stock - existingQuantity, 0);
  const maxQuantity = Math.min(remainingStock, MAX_LINE_QUANTITY);
  const safeQuantity = Math.min(
    Math.max(quantity, 1),
    Math.max(maxQuantity, 1),
  );

  useEffect(() => {
    document.body.dataset.stickyBar = 'true';
    return () => {
      delete document.body.dataset.stickyBar;
    };
  }, []);

  useEffect(() => {
    if (!lightboxOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen]);

  const selectColor = (hex: string) => {
    const next = product.colors.find((color) => color.hex === hex);
    setColorHex(hex);
    setSize((current) => pickSize(product, next?.name.fr, current));
    setQuantity(1);
  };

  const selectSize = (next: string) => {
    setSize(next);
    setQuantity(1);
  };

  const addToCart = () => {
    if (!variant || remainingStock <= 0) return;
    addLine(variant.id, safeQuantity);
    openCart();
  };

  const closeLightbox = () => setLightboxOpen(false);

  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 py-8 pb-24 md:px-8 md:py-14 md:pb-20">
        <nav aria-label={t('category')} className="mb-6 text-sm text-muted-foreground">
          <Link href="/shop" className="transition-colors hover:text-primary">
            {t('category')}
          </Link>
          <span aria-hidden="true" className="mx-2">/</span>
          <span className="text-foreground">{product.name[locale]}</span>
        </nav>

        <div className="grid gap-10 md:grid-cols-2 md:gap-14">
          <div className="flex min-w-0 flex-col-reverse gap-3 md:flex-row">
            {product.images.length > 1 && (
              <div
                className="flex gap-2 overflow-x-auto pb-1 md:w-20 md:shrink-0 md:flex-col md:overflow-visible"
                aria-label={t('imagePreview')}
              >
                {product.images.map((src, index) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setImage(src)}
                    aria-label={t('imagePreview') + ' ' + (index + 1)}
                    aria-pressed={src === image}
                    className={
                      'relative h-20 w-16 shrink-0 overflow-hidden rounded-md border-2 transition-all md:h-24 md:w-20 ' +
                      (src === image
                        ? 'border-primary'
                        : 'border-transparent opacity-70 hover:opacity-100')
                    }
                  >
                    <ProductImage
                      src={src}
                      alt={product.name[locale] + ' — ' + (index + 1)}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={t('imagePreview')}
              className="group relative block aspect-[3/4] min-w-0 flex-1 cursor-zoom-in overflow-hidden rounded-md bg-secondary text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
            >
              <ProductImage
                src={image}
                alt={product.name[locale]}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <span className="absolute end-4 top-4 rounded-full bg-background/85 p-2 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
          </div>

          <div className="space-y-6">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                {product.category}
              </p>
              <h1 className="font-serif text-3xl leading-tight md:text-4xl">
                {product.name[locale]}
              </h1>
              <div className="mt-4 flex flex-wrap items-baseline gap-3">
                <p className="text-2xl font-semibold text-primary">
                  {formatPrice(price)}
                </p>
                {hasDiscount && (
                  <p className="text-base text-muted-foreground line-through">
                    {formatPrice(product.price)}
                  </p>
                )}
              </div>
            </div>

            <p className="leading-relaxed text-muted-foreground">
              {product.description[locale]}
            </p>

            {product.colors.length > 0 && (
              <fieldset>
                <legend className="mb-3 text-sm font-semibold">
                  {t('color')}
                  {selectedColor && (
                    <span className="ms-2 font-normal text-muted-foreground">
                      {selectedColor.name[locale]}
                    </span>
                  )}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => selectColor(color.hex)}
                      aria-label={color.name[locale]}
                      aria-pressed={colorHex === color.hex}
                      title={color.name[locale]}
                      className={
                        'h-9 w-9 rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ' +
                        (colorHex === color.hex
                          ? 'border-primary ring-2 ring-primary/20 scale-110'
                          : 'border-black/10')
                      }
                      style={{ backgroundColor: color.hex }}
                    />
                  ))}
                </div>
              </fieldset>
            )}

            <fieldset>
              <legend className="mb-3 text-sm font-semibold">{t('size')}</legend>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((item) => {
                  const variantStock =
                    findVariant(product, item, colorName)?.stock ?? 0;
                  const selected = size === item;

                  return (
                    <button
                      key={item}
                      type="button"
                      disabled={variantStock <= 0}
                      aria-pressed={selected}
                      onClick={() => selectSize(item)}
                      className={
                        'flex h-11 min-w-11 items-center justify-center rounded-md border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-30 ' +
                        (selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border hover:border-primary/50')
                      }
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex items-center justify-between rounded-md border border-border p-2">
              <span className="px-2 text-sm font-semibold">{t('quantity')}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={t('decreaseQuantity')}
                  className="flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-secondary disabled:opacity-40"
                  onClick={() => setQuantity(Math.max(1, safeQuantity - 1))}
                  disabled={safeQuantity <= 1}
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="w-7 text-center tabular-nums">{safeQuantity}</span>
                <button
                  type="button"
                  aria-label={t('increaseQuantity')}
                  className="flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-secondary disabled:opacity-40"
                  onClick={() => setQuantity(Math.min(maxQuantity, safeQuantity + 1))}
                  disabled={safeQuantity >= maxQuantity}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div aria-live="polite" className="space-y-2 text-sm text-muted-foreground">
              <p className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-primary" aria-hidden="true" />
                {remainingStock > 0
                  ? t('inStock')
                  : stock > 0
                    ? t('stockLimitReached')
                    : t('outOfStock')}
              </p>
              {remainingStock > 0 && remainingStock <= 3 && (
                <p className="font-medium text-primary">
                  {t('lowStock', { count: remainingStock })}
                </p>
              )}
            </div>

            <Button
              className="hidden w-full md:flex"
              size="lg"
              disabled={!remainingStock}
              onClick={addToCart}
            >
              <ShoppingBag className="me-2 h-4 w-4" aria-hidden="true" />
              {t('addToCart')}
            </Button>

            <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-border bg-background p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden">
              <Button className="flex-1" disabled={!remainingStock} onClick={addToCart}>
                <ShoppingBag className="me-2 h-4 w-4" aria-hidden="true" />
                {t('addToCart')}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-20 md:px-8">
          <h2 className="mb-8 font-serif text-3xl">{t('relatedProducts')}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('imagePreview')}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
            onClick={closeLightbox}
          >
            <button
              type="button"
              className="absolute end-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              onClick={(event) => {
                event.stopPropagation();
                closeLightbox();
              }}
              aria-label={t('closePreview')}
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
            <motion.div
              initial={{ scale: 0.96 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.96 }}
              className="relative h-[82vh] w-full max-w-4xl"
              onClick={(event) => event.stopPropagation()}
            >
              <ProductImage
                src={image}
                alt={product.name[locale]}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

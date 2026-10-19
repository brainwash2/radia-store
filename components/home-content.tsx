'use client';

import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { useTranslations } from 'next-intl';
import {
  ArrowUpRight,
  BadgeDollarSign,
  MessageCircle,
  RotateCcw,
  Truck,
} from 'lucide-react';
import type { Product } from '@/lib/types';
import { ProductCard } from '@/components/product-card';

type Props = { newArrivals: Product[]; bestSellers: Product[] };

export function HomeContent({ newArrivals, bestSellers }: Props) {
  const t = useTranslations('Home');
  const tNav = useTranslations('Nav');

  const categories = [
    {
      key: 'women' as const,
      image:
        'https://images.pexels.com/photos/7206226/pexels-photo-7206226.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    },
    {
      key: 'men' as const,
      image:
        'https://images.pexels.com/photos/17960004/pexels-photo-17960004.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    },
    {
      key: 'kids' as const,
      image:
        'https://images.pexels.com/photos/8084066/pexels-photo-8084066.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    },
    {
      key: 'accessories' as const,
      image:
        'https://images.pexels.com/photos/8396306/pexels-photo-8396306.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    },
  ];

  return (
    <div>
      <section className="relative min-h-[600px] overflow-hidden bg-[#e8ddd1] md:min-h-[680px]">
        <div className="absolute inset-0 bg-gradient-to-r from-[#e8ddd1] via-[#e8ddd1]/80 to-transparent" />
        <div className="absolute inset-y-0 end-0 w-full md:w-2/3">
          <Image
            src="https://images.pexels.com/photos/30471956/pexels-photo-30471956.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
            alt="RadiaStore collection"
            fill
            priority
            sizes="(max-width: 768px) 100vw, 66vw"
            className="object-cover object-top"
          />
        </div>
        <div className="relative mx-auto flex min-h-[600px] max-w-7xl items-center px-4 py-20 md:min-h-[680px] md:px-8">
          <div className="max-w-xl space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
              Collection 2024 / 25
            </p>
            <h1 className="font-serif text-5xl leading-[1.05] text-charcoal md:text-7xl">
              {t('heroTitle')}
            </h1>
            <p className="max-w-md text-base leading-relaxed text-charcoal/75 md:text-lg">
              {t('heroSubtitle')}
            </p>
            <Link
              href="/shop"
              className="inline-flex min-h-12 items-center gap-3 rounded-sm bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              <span>{t('heroCta')}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              RadiaStore
            </p>
            <h2 className="font-serif text-3xl md:text-4xl">{t('shopByCategory')}</h2>
          </div>
          <Link
            href="/shop"
            className="hidden text-sm font-medium underline underline-offset-4 md:block"
          >
            {t('viewAll')}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
          {categories.map((category) => (
            <Link
              key={category.key}
              href={`/shop?category=${category.key}`}
              className="group relative aspect-[3/4] overflow-hidden bg-secondary"
            >
              <Image
                src={category.image}
                alt={tNav(category.key)}
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <span className="absolute bottom-4 start-4 font-serif text-xl text-white md:bottom-6 md:start-6 md:text-2xl">
                {tNav(category.key)}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <ProductSection
        title={t('newArrivals')}
        description={t('newArrivalsDesc')}
        products={newArrivals}
        href="/shop?sort=new"
      />
      <ProductSection
        title={t('bestSellers')}
        description={t('bestSellersDesc')}
        products={bestSellers}
        href="/shop?sort=best"
        tinted
      />

      <section className="border-y border-border bg-card">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-10 px-4 py-12 md:grid-cols-4 md:px-8 md:py-16">
          {(
            [
              [BadgeDollarSign, 'trustCod', 'trustCodDesc'],
              [Truck, 'trustWilayas', 'trustWilayasDesc'],
              [RotateCcw, 'trustReturns', 'trustReturnsDesc'],
              [MessageCircle, 'trustWhatsapp', 'trustWhatsappDesc'],
            ] as const
          ).map(([Icon, titleKey, descKey]) => (
            <div
              key={titleKey}
              className="flex flex-col items-center gap-3 text-center"
            >
              <Icon className="h-7 w-7 text-primary" />
              <div>
                <h3 className="text-sm font-semibold">{t(titleKey)}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{t(descKey)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ProductSection({
  title,
  description,
  products,
  href,
  tinted,
}: {
  title: string;
  description: string;
  products: Product[];
  href: string;
  tinted?: boolean;
}) {
  const t = useTranslations('Home');
  return (
    <section
      className={`mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24 ${tinted ? 'bg-card' : ''}`}
    >
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h2 className="font-serif text-3xl md:text-4xl">{title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>
        <Link
          href={href}
          className="hidden text-sm font-medium underline underline-offset-4 md:block"
        >
          {t('viewAll')}
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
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

type Props = {
  newArrivals: Product[];
  bestSellers: Product[];
};

const categories = [
  {
    key: 'women' as const,
    image: 'https://images.pexels.com/photos/7206226/pexels-photo-7206226.jpeg?auto=compress&cs=tinysrgb&h=900&w=700',
  },
  {
    key: 'men' as const,
    image: 'https://images.pexels.com/photos/17960004/pexels-photo-17960004.jpeg?auto=compress&cs=tinysrgb&h=900&w=700',
  },
  {
    key: 'kids' as const,
    image: 'https://images.pexels.com/photos/8084066/pexels-photo-8084066.jpeg?auto=compress&cs=tinysrgb&h=900&w=700',
  },
  {
    key: 'accessories' as const,
    image: 'https://images.pexels.com/photos/8396306/pexels-photo-8396306.jpeg?auto=compress&cs=tinysrgb&h=900&w=700',
  },
];

const benefits = [
  { icon: BadgeDollarSign, title: 'trustCod', description: 'trustCodDesc' },
  { icon: Truck, title: 'trustWilayas', description: 'trustWilayasDesc' },
  { icon: RotateCcw, title: 'trustReturns', description: 'trustReturnsDesc' },
  { icon: MessageCircle, title: 'trustWhatsapp', description: 'trustWhatsappDesc' },
] as const;

export function HomeContent({ newArrivals, bestSellers }: Props) {
  const t = useTranslations('Home');
  const tNav = useTranslations('Nav');

  return (
    <div>
      <section
        aria-labelledby="home-hero-heading"
        className="relative isolate overflow-hidden bg-[#e8ddd1]"
      >
        <div className="relative h-[270px] sm:h-[340px] md:absolute md:inset-y-0 md:end-0 md:h-full md:w-[58%]">
          <Image
            src="https://images.pexels.com/photos/30471956/pexels-photo-30471956.jpeg?auto=compress&cs=tinysrgb&h=1400&w=1800"
            alt="RadiaStore — sélection de mode"
            fill
            priority
            sizes="(max-width: 768px) 100vw, 63vw"
            className="object-cover object-[center_28%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#e8ddd1] via-[#e8ddd1]/10 to-transparent md:hidden" />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-[#e8ddd1] via-[#e8ddd1]/70 to-transparent md:block rtl:bg-gradient-to-l" />
        </div>

        <div className="relative mx-auto flex min-h-[350px] max-w-7xl items-center px-4 pb-14 pt-0 md:min-h-[660px] md:px-8 md:py-20">
          <div className="relative -mt-8 w-full max-w-[31rem] space-y-6 md:mt-0 md:w-[44%] md:space-y-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-primary">
              {t('collectionLabel')}
            </p>

            <h1
              id="home-hero-heading"
              className="text-balance font-serif text-5xl leading-[1.02] tracking-tight text-charcoal sm:text-6xl xl:text-[4.25rem]"
            >
              {t('heroTitle')}
            </h1>

            <p className="max-w-md text-base leading-relaxed text-charcoal/75 md:text-lg">
              {t('heroSubtitle', { count: 69 })}
            </p>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href="/shop"
                className="inline-flex min-h-12 items-center gap-3 rounded-sm bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span>{t('heroCta')}</span>
                <ArrowUpRight className="h-4 w-4 rtl:rotate-[-90deg]" aria-hidden="true" />
              </Link>

              <Link
                href="/shop?sort=new"
                className="text-sm font-semibold text-charcoal underline decoration-primary/50 underline-offset-4 transition-colors hover:text-primary"
              >
                {t('shopNow')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="RadiaStore" className="border-y border-border bg-card">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-5 gap-y-7 px-4 py-8 sm:grid-cols-4 md:px-8 md:py-10">
          {benefits.map(({ icon: Icon, title, description }) => (
            <div key={title} className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold leading-snug">
                  {t(title, { count: 69 })}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t(description)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              RadiaStore
            </p>
            <h2 className="font-serif text-3xl md:text-4xl">{t('shopByCategory')}</h2>
          </div>
          <Link
            href="/shop"
            className="shrink-0 text-sm font-medium underline decoration-primary/50 underline-offset-4 transition-colors hover:text-primary"
          >
            {t('viewAll')}
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 md:gap-5">
          {categories.map((category) => (
            <Link
              key={category.key}
              href={'/shop?category=' + category.key}
              className="group relative aspect-[3/4] overflow-hidden bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
            >
              <Image
                src={category.image}
                alt={tNav(category.key)}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 300px"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent transition-colors group-hover:from-black/75" />
              <span className="absolute bottom-4 start-4 font-serif text-xl text-white sm:bottom-5 sm:start-5 sm:text-2xl">
                {tNav(category.key)}
              </span>
              <ArrowUpRight
                className="absolute bottom-5 end-4 h-5 w-5 text-white opacity-0 transition-all duration-300 group-hover:opacity-100 rtl:rotate-[-90deg]"
                aria-hidden="true"
              />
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
    </div>
  );
}

function ProductSection({
  title,
  description,
  products,
  href,
  tinted = false,
}: {
  title: string;
  description: string;
  products: Product[];
  href: string;
  tinted?: boolean;
}) {
  const t = useTranslations('Home');

  if (products.length === 0) return null;

  return (
    <section className={tinted ? 'border-y border-border bg-card' : ''}>
      <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              RadiaStore
            </p>
            <h2 className="font-serif text-3xl md:text-4xl">{title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{description}</p>
          </div>
          <Link
            href={href}
            className="shrink-0 text-sm font-medium underline decoration-primary/50 underline-offset-4 transition-colors hover:text-primary"
          >
            {t('viewAll')}
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-4 md:gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}

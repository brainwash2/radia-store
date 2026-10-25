import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProductBySlug, getRelatedProducts } from '@/lib/products/queries';
import { ProductDetail } from '@/components/product-detail';
import { safeJsonLd } from '@/lib/seo';
import { getNonce } from '@/lib/security/nonce';

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return {};
  const loc = locale as 'fr' | 'ar';
  const name = product.name[loc];
  const description = product.description[loc];
  return {
    title: name,
    description,
    alternates: {
      canonical: `/${locale}/product/${product.slug}`,
      languages: { fr: `/fr/product/${product.slug}`, ar: `/ar/product/${product.slug}` },
    },
    openGraph: { title: name, description, type: 'website', images: product.images.length > 0 ? [product.images[0]] : [] },
  };
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = await getRelatedProducts(product, 4);
  const loc = locale as 'fr' | 'ar';
  const hasStock = product.variants.some((v) => v.stock > 0);
  const nonce = await getNonce();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name[loc],
    description: product.description[loc],
    image: product.images,
    sku: product.id,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'DZD',
      price: product.salePrice ?? product.price,
      availability: hasStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <ProductDetail product={product} related={related} />
    </>
  );
}

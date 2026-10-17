import { notFound } from 'next/navigation';
import { getProductBySlug, products } from '@/data/products';
import { ProductDetail } from '@/components/product-detail';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() { return products.map((product) => ({ slug: product.slug })); }

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();
  return <ProductDetail product={product} />;
}

import type { MetadataRoute } from 'next';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { routing } from '@/i18n/routing';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://radia-store.vercel.app';
  const supabase = createSupabaseServiceRoleClient();
  const { data: products } = await supabase.from('active_products_summary').select('slug');
  const { data: categories } = await supabase.from('categories').select('slug').eq('is_active', true);

  const staticPaths = ['', '/shop', '/about', '/contact'];
  const entries: MetadataRoute.Sitemap = [];

  for (const path of staticPaths) {
    for (const locale of routing.locales) {
      entries.push({ url: `${base}/${locale}${path}`, changeFrequency: 'weekly', priority: path === '' ? 1 : 0.7 });
    }
  }
  for (const c of categories ?? []) {
    for (const locale of routing.locales) {
      entries.push({ url: `${base}/${locale}/shop?category=${c.slug}`, changeFrequency: 'weekly', priority: 0.6 });
    }
  }
  for (const p of products ?? []) {
    for (const locale of routing.locales) {
      entries.push({ url: `${base}/${locale}/product/${p.slug}`, changeFrequency: 'daily', priority: 0.8 });
    }
  }
  return entries;
}

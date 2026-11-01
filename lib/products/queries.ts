import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createSupabasePublicClient } from '@/lib/supabase/server';
import type { Product, LocalizedString, ProductColor, ProductVariant } from '@/lib/types';
import { sanitizeSearchTerm, buildSearchOr } from './search';
import { searchProducts } from '@/lib/search/meilisearch';

const IMAGE_BUCKET = 'product-images';
function imageUrlFromPath(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  return `${base}/storage/v1/object/public/${IMAGE_BUCKET}/${encoded}`;
}
export type ProductFilters = { category?: string; size?: string; color?: string; minPrice?: number; maxPrice?: number; sort?: 'new' | 'best' | 'asc' | 'desc'; q?: string; };
type DbCategoryRow = { id: string; slug: string; name_fr: string; name_ar: string; };
type DbVariantRow = { id: string; size: string; color_name_fr: string; color_name_ar: string; color_hex: string; sku: string | null; stock: number; };
type DbImageRow = { path: string; sort_order: number; alt_fr: string | null; alt_ar: string | null; };
type DbProductRow = { id: string; slug: string; name_fr: string; name_ar: string; description_fr: string; description_ar: string; price: number; sale_price: number | null; is_new: boolean; is_best_seller: boolean; category: DbCategoryRow | null; variants: DbVariantRow[]; images: DbImageRow[]; };
const PRODUCT_SELECT = `id, slug, name_fr, name_ar, description_fr, description_ar, price, sale_price, is_new, is_best_seller, category:categories!inner(id, slug, name_fr, name_ar), variants:product_variants(id, size, color_name_fr, color_name_ar, color_hex, sku, stock), images:product_images(path, sort_order, alt_fr, alt_ar)`;
function sortSizes(a: string, b: string) {
  const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'One Size'];
  const aIdx = order.indexOf(a); const bIdx = order.indexOf(b);
  if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
  if (aIdx !== -1) return -1; if (bIdx !== -1) return 1;
  return a.localeCompare(b, undefined, { numeric: true });
}
export function rowToProduct(row: DbProductRow): Product {
  const variants: ProductVariant[] = row.variants.map((v) => ({ id: v.id, size: v.size, color: v.color_name_fr, stock: v.stock }));
  const sizes: string[] = []; const colors: ProductColor[] = [];
  const seenSizes = new Set<string>(); const seenColorHex = new Set<string>();
  for (const v of row.variants) {
    if (!seenSizes.has(v.size)) { seenSizes.add(v.size); sizes.push(v.size); }
    if (!seenColorHex.has(v.color_hex)) { seenColorHex.add(v.color_hex); colors.push({ name: { fr: v.color_name_fr, ar: v.color_name_ar }, hex: v.color_hex }); }
  }
  sizes.sort(sortSizes);
  const images = [...row.images].sort((a, b) => a.sort_order - b.sort_order).map((i) => imageUrlFromPath(i.path));
  return { id: row.id, slug: row.slug, name: { fr: row.name_fr, ar: row.name_ar }, description: { fr: row.description_fr, ar: row.description_ar }, price: row.price, salePrice: row.sale_price ?? undefined, category: (row.category?.slug ?? 'accessories') as Product['category'], sizes, colors, variants, images, isNew: row.is_new, isBestSeller: row.is_best_seller };
}
export function matchesSize(product: Product, size: string): boolean { return product.sizes.includes(size); }
export function matchesColor(product: Product, hex: string): boolean { return product.colors.some((c) => c.hex === hex); }
export function matchesPriceRange(product: Product, min?: number, max?: number): boolean {
  const effective = product.salePrice ?? product.price;
  if (min !== undefined && effective < min) return false;
  if (max !== undefined && effective > max) return false;
  return true;
}

const PRODUCTS_TAG = 'products';
const CATEGORIES_TAG = 'categories';
const CATALOG_REVALIDATE_SECONDS = 120;

async function _listProducts(filters: ProductFilters): Promise<Product[]> {
  const supabase = createSupabasePublicClient();
  let query = supabase.from('products').select(PRODUCT_SELECT);
  if (filters.category) query = query.eq('category.slug', filters.category);

  const term = sanitizeSearchTerm(filters.q || '');
  if (term) {
    const meiliHits = await searchProducts(term);
    if (meiliHits !== null) {
      if (meiliHits.length === 0) return [];
      query = query.in('id', meiliHits.map((h) => h.id));
    } else {
      query = query.or(buildSearchOr(term));
    }
  }

  if (filters.sort === 'new') query = query.order('is_new', { ascending: false }).order('created_at', { ascending: false });
  else if (filters.sort === 'best') query = query.order('is_best_seller', { ascending: false });
  const { data, error } = await query;
  if (error) throw error;
  let products = (data as unknown as DbProductRow[]).map(rowToProduct);
  products = products.filter((p) => matchesPriceRange(p, filters.minPrice, filters.maxPrice));
  if (filters.size) products = products.filter((p) => matchesSize(p, filters.size!));
  if (filters.color) products = products.filter((p) => matchesColor(p, filters.color!));
  if (filters.sort === 'asc') products.sort((a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price));
  else if (filters.sort === 'desc') products.sort((a, b) => (b.salePrice ?? b.price) - (a.salePrice ?? a.price));
  return products;
}
export const listProducts = unstable_cache(_listProducts, ['list-products'], { tags: [PRODUCTS_TAG], revalidate: CATALOG_REVALIDATE_SECONDS });

async function _getProductBySlug(slug: string): Promise<Product | null> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('slug', slug).maybeSingle();
  if (error) throw error;
  return data ? rowToProduct(data as unknown as DbProductRow) : null;
}
export const getProductBySlug = cache(
  unstable_cache(_getProductBySlug, ['product-by-slug'], { tags: [PRODUCTS_TAG], revalidate: CATALOG_REVALIDATE_SECONDS }),
);

async function _getNewArrivals(limit: number): Promise<Product[]> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('is_new', true).order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return (data as unknown as DbProductRow[]).map(rowToProduct);
}
export const getNewArrivals = unstable_cache(_getNewArrivals, ['new-arrivals'], { tags: [PRODUCTS_TAG], revalidate: CATALOG_REVALIDATE_SECONDS });

async function _getBestSellers(limit: number): Promise<Product[]> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('is_best_seller', true).limit(limit);
  if (error) throw error;
  return (data as unknown as DbProductRow[]).map(rowToProduct);
}
export const getBestSellers = unstable_cache(_getBestSellers, ['best-sellers'], { tags: [PRODUCTS_TAG], revalidate: CATALOG_REVALIDATE_SECONDS });

async function _getRelatedProductsByCategory(category: string, excludeId: string, limit: number): Promise<Product[]> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('category.slug', category).neq('id', excludeId).limit(limit);
  if (error) throw error;
  return (data as unknown as DbProductRow[]).map(rowToProduct);
}
const cachedRelatedProducts = unstable_cache(_getRelatedProductsByCategory, ['related-products'], { tags: [PRODUCTS_TAG], revalidate: CATALOG_REVALIDATE_SECONDS });
export async function getRelatedProducts(product: Product, limit = 4): Promise<Product[]> {
  return cachedRelatedProducts(product.category, product.id, limit);
}

export type CategoryOption = { id: string; slug: string; name: LocalizedString };
async function _listCategories(): Promise<CategoryOption[]> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from('categories').select('id, slug, name_fr, name_ar').order('sort_order', { ascending: true });
  if (error) throw error;
  return (data as DbCategoryRow[]).map((c) => ({ id: c.id, slug: c.slug, name: { fr: c.name_fr, ar: c.name_ar } }));
}
export const listCategories = unstable_cache(_listCategories, ['list-categories'], { tags: [CATEGORIES_TAG], revalidate: 3600 });

export type AdminProductRow = { id: string; slug: string; name_fr: string; name_ar: string; description_fr: string; description_ar: string; price: number; sale_price: number | null; category_id: string; is_new: boolean; is_best_seller: boolean; images: { path: string; sort_order: number }[]; };
export async function listAdminProducts(): Promise<AdminProductRow[]> {
  const { requireAdmin } = await import('@/lib/auth/admin');
  await requireAdmin();
  const { createSupabaseServiceRoleClient } = await import('@/lib/supabase/server');
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from('products').select('id, slug, name_fr, name_ar, description_fr, description_ar, price, sale_price, category_id, is_new, is_best_seller, images:product_images(path, sort_order)').eq('is_active', true).order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as AdminProductRow[]).map((p) => ({ ...p, images: [...(p.images ?? [])].sort((a, b) => a.sort_order - b.sort_order) }));
}

export const ADMIN_PRODUCTS_PAGE_SIZE = 20;
export type AdminProductFilters = { q?: string; page: number };
export type AdminProductPage = { rows: AdminProductRow[]; total: number; page: number; pageSize: number; pageCount: number };

export async function listAdminProductsPage(filters: AdminProductFilters): Promise<AdminProductPage> {
  const { requireAdmin } = await import('@/lib/auth/admin');
  await requireAdmin();
  const { createSupabaseServiceRoleClient } = await import('@/lib/supabase/server');
  const supabase = createSupabaseServiceRoleClient();

  let query = supabase.from('products').select('id, slug, name_fr, name_ar, description_fr, description_ar, price, sale_price, category_id, is_new, is_best_seller, images:product_images(path, sort_order)', { count: 'exact' }).eq('is_active', true);

  if (filters.q) {
    const term = sanitizeSearchTerm(filters.q);
    if (term) query = query.or(buildSearchOr(term));
  }

  const from = (filters.page - 1) * ADMIN_PRODUCTS_PAGE_SIZE;
  const to = from + ADMIN_PRODUCTS_PAGE_SIZE - 1;
  const { data, error, count } = await query.order('created_at', { ascending: false }).range(from, to);
  if (error) throw error;

  const rows = (data as unknown as AdminProductRow[]).map((p) => ({ ...p, images: [...(p.images ?? [])].sort((a, b) => a.sort_order - b.sort_order) }));
  const total = count ?? 0;
  return { rows, total, page: filters.page, pageSize: ADMIN_PRODUCTS_PAGE_SIZE, pageCount: Math.max(1, Math.ceil(total / ADMIN_PRODUCTS_PAGE_SIZE)) };
}

export { imageUrlFromPath, IMAGE_BUCKET };

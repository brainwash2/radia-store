'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { IMAGE_BUCKET } from '@/lib/products/queries';
import { invalidateCache, CACHE_KEYS } from '@/lib/cache/redis';
import { indexProduct, removeProductFromIndex } from '@/lib/search/meilisearch';

const MAX_IMAGE_BYTES = 1 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const colorEntrySchema = z.object({ name_fr: z.string().min(1).max(80).trim(), name_ar: z.string().min(1).max(80).trim(), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/) });

const productFormSchema = z.object({
  slug: z.string().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).trim(), name_fr: z.string().min(1).max(200).trim(), name_ar: z.string().min(1).max(200).trim(), description_fr: z.string().min(1).max(5000).trim(), description_ar: z.string().min(1).max(5000).trim(), price: z.coerce.number().int().positive().max(10_000_000), sale_price: z.preprocess((v) => (v === '' || v === null || v === undefined ? null : v), z.coerce.number().int().positive().max(10_000_000).nullable()), category_id: z.string().uuid(), is_new: z.coerce.boolean().default(false), is_best_seller: z.coerce.boolean().default(false), sizes: z.array(z.string().min(1).max(10).trim()).max(12).refine(arr => arr.length > 0), colors: z.array(colorEntrySchema).max(12).refine(arr => arr.length > 0),
}).refine((data) => !data.sale_price || data.sale_price < data.price, { message: 'Sale price must be less than regular price', path: ['sale_price'] });

export type ProductFormState = { error?: string; success?: boolean };

function sanitizeFilename(name: string): string { return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100); }
function validateImageFile(file: File): string | null {
  if (file.size > MAX_IMAGE_BYTES) return 'Image must be ≤ 1 MB';
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'Image must be JPEG, PNG, or WebP';
  return null;
}

async function uploadImage(file: File): Promise<{ path: string } | { error: string }> {
  const validationError = validateImageFile(file);
  if (validationError) return { error: validationError };
  const supabase = createSupabaseServiceRoleClient();
  const key = `${crypto.randomUUID()}-${sanitizeFilename(file.name)}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(key, file, { contentType: file.type, upsert: false });
  if (error) return { error: error.message };
  return { path: key };
}

function parseProductForm(formData: FormData) {
  let sizes: string[] = []; let colors: { name_fr: string; name_ar: string; hex: string }[] = [];
  try { sizes = JSON.parse(formData.get('sizes') as string || '[]'); colors = JSON.parse(formData.get('colors') as string || '[]'); } catch { return { ok: false as const, error: 'Invalid sizes or colors format' }; }
  const raw = { slug: formData.get('slug'), name_fr: formData.get('name_fr'), name_ar: formData.get('name_ar'), description_fr: formData.get('description_fr'), description_ar: formData.get('description_ar'), price: formData.get('price'), sale_price: formData.get('sale_price'), category_id: formData.get('category_id'), is_new: formData.get('is_new') === 'on', is_best_seller: formData.get('is_best_seller') === 'on', sizes, colors };
  const parsed = productFormSchema.safeParse(raw);
  if (!parsed.success) { const first = parsed.error.issues[0]; return { ok: false as const, error: `${first.path.join('.')}: ${first.message}` }; }
  return { ok: true as const, data: parsed.data };
}

export async function createProductAction(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireAdmin();
  const parsed = parseProductForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  const { data } = parsed;

  let imagePath: string | null = null;
  const imageFile = formData.get('image');
  if (imageFile instanceof File && imageFile.size > 0) {
    const uploaded = await uploadImage(imageFile);
    if ('error' in uploaded) return { error: uploaded.error };
    imagePath = uploaded.path;
  }

  const supabase = createSupabaseServiceRoleClient();
  const { data: createdId, error } = await supabase.rpc('create_product_with_variants', {
    p_product: { slug: data.slug, name_fr: data.name_fr, name_ar: data.name_ar, description_fr: data.description_fr, description_ar: data.description_ar, price: data.price, sale_price: data.sale_price, category_id: data.category_id, is_new: data.is_new, is_best_seller: data.is_best_seller },
    p_variants: data.colors.flatMap(c => data.sizes.map(s => ({ size: s, name_fr: c.name_fr, name_ar: c.name_ar, hex: c.hex }))),
    p_image_path: imagePath,
  });

  if (error) {
    if (imagePath) await supabase.storage.from(IMAGE_BUCKET).remove([imagePath]);
    return { error: error.message };
  }

  if (createdId) {
    const { data: newProduct } = await supabase.from('products').select('id, slug, name_fr, name_ar, description_fr, description_ar, price, sale_price, category:categories(slug)').eq('id', createdId).single();
    if (newProduct) {
      void indexProduct({
        id: newProduct.id, slug: newProduct.slug, name_fr: newProduct.name_fr, name_ar: newProduct.name_ar,
        description_fr: newProduct.description_fr, description_ar: newProduct.description_ar,
        // Supabase returns joined tables as arrays. Handle the array here.
        category_slug: (newProduct.category as { slug: string }[] | null)?.[0]?.slug ?? '',
        price: newProduct.price, sale_price: newProduct.sale_price, is_active: true
      });
    }
  }

  void invalidateCache(CACHE_KEYS.dashboardMetrics);
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function updateProductAction(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireAdmin();
  const id = formData.get('id');
  if (!id || typeof id !== 'string' || !z.string().uuid().safeParse(id).success) return { error: 'invalid id' };

  const parsed = parseProductForm(formData);
  if (!parsed.ok) return { error: parsed.error };
  const { data } = parsed;

  const supabase = createSupabaseServiceRoleClient();
  const { error: updateError } = await supabase.from('products').update({ slug: data.slug, name_fr: data.name_fr, name_ar: data.name_ar, description_fr: data.description_fr, description_ar: data.description_ar, price: data.price, sale_price: data.sale_price, category_id: data.category_id, is_new: data.is_new, is_best_seller: data.is_best_seller }).eq('id', id);
  if (updateError) return { error: updateError.message };

  const imageFile = formData.get('image');
  if (imageFile instanceof File && imageFile.size > 0) {
    const uploaded = await uploadImage(imageFile);
    if ('error' in uploaded) return { error: uploaded.error };
    const { data: existing } = await supabase.from('product_images').select('id, path').eq('product_id', id).eq('sort_order', 0).maybeSingle();
    if (existing?.id) {
      await supabase.from('product_images').update({ path: uploaded.path }).eq('id', existing.id);
      await supabase.storage.from(IMAGE_BUCKET).remove([existing.path]);
    } else {
      await supabase.from('product_images').insert({ product_id: id, path: uploaded.path, sort_order: 0 });
    }
  }

  const { data: updatedProduct } = await supabase.from('products').select('id, slug, name_fr, name_ar, description_fr, description_ar, price, sale_price, category:categories(slug)').eq('id', id).single();
  if (updatedProduct) {
    void indexProduct({
      id: updatedProduct.id, slug: updatedProduct.slug, name_fr: updatedProduct.name_fr, name_ar: updatedProduct.name_ar,
      description_fr: updatedProduct.description_fr, description_ar: updatedProduct.description_ar,
      // Supabase returns joined tables as arrays. Handle the array here.
      category_slug: (updatedProduct.category as { slug: string }[] | null)?.[0]?.slug ?? '',
      price: updatedProduct.price, sale_price: updatedProduct.sale_price, is_active: true
    });
  }

  void invalidateCache(CACHE_KEYS.dashboardMetrics);
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function deleteProductAction(productId: string): Promise<ProductFormState> {
  await requireAdmin();
  if (!z.string().uuid().safeParse(productId).success) return { error: 'invalid id' };
  const supabase = createSupabaseServiceRoleClient();
  
  const { error: deleteError } = await supabase.from('products').update({ is_active: false }).eq('id', productId);
  if (deleteError) return { error: deleteError.message };

  void removeProductFromIndex(productId);
  void invalidateCache(CACHE_KEYS.dashboardMetrics);
  revalidatePath('/', 'layout');
  return { success: true };
}

-- 0016_atomic_product_create.sql
-- Purpose: Atomic product creation with variants and image. Fixes SKU not-null constraint.
create or replace function public.create_product_with_variants(
  p_product jsonb,
  p_variants jsonb,
  p_image_path text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_id uuid;
begin
  insert into public.products (
    slug, name_fr, name_ar, description_fr, description_ar, 
    price, sale_price, category_id, is_new, is_best_seller
  ) values (
    p_product->>'slug', p_product->>'name_fr', p_product->>'name_ar', 
    p_product->>'description_fr', p_product->>'description_ar',
    (p_product->>'price')::int, (p_product->>'sale_price')::int, 
    (p_product->>'category_id')::uuid, (p_product->>'is_new')::boolean, 
    (p_product->>'is_best_seller')::boolean
  ) returning id into v_product_id;

  insert into public.product_variants (
    product_id, size, color_name_fr, color_name_ar, color_hex, sku, stock
  )
  select 
    v_product_id, 
    (v->>'size'), 
    (v->>'name_fr'), 
    (v->>'name_ar'), 
    (v->>'hex'), 
    -- Generate a unique SKU: slug-size-hex
    (p_product->>'slug') || '-' || (v->>'size') || '-' || replace((v->>'hex'), '#', ''),
    0
  from jsonb_array_elements(p_variants) as v;

  if p_image_path is not null then
    insert into public.product_images (product_id, path, sort_order)
    values (v_product_id, p_image_path, 0);
  end if;

  return v_product_id;
end;
$$;
revoke all on function public.create_product_with_variants(jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.create_product_with_variants(jsonb, jsonb, text) to service_role;

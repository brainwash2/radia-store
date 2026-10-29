-- 0027_fix_rpc_columns.sql
-- Fix missing columns in production DB before the RPC can work.

-- 1. Fix order_status_history table (missing 'note' and 'changed_by')
alter table public.order_status_history 
  add column if not exists note text,
  add column if not exists changed_by uuid references auth.users(id) on delete set null;

-- 2. Ensure customer_id exists on orders
alter table public.orders
  add column if not exists customer_id uuid references auth.users(id) on delete set null;

-- 3. Re-apply create_order_atomic (using Claude's exact safe version)
create or replace function public.create_order_atomic(
  p_customer_name text,
  p_phone text,
  p_wilaya_code int,
  p_commune text,
  p_address text,
  p_delivery_type public.delivery_type,
  p_note text,
  p_items jsonb,
  p_payment_method text,
  p_idempotency_key text,
  p_honeypot text,
  p_customer_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_public_id text;
  v_subtotal int := 0;
  v_shipping int;
  v_total int;
  v_wilaya_fr text;
  v_wilaya_ar text;
  v_item jsonb;
  v_variant record;
  v_unit_price int;
begin
  if p_honeypot is not null and length(trim(p_honeypot)) > 0 then
    raise exception 'honeypot' using errcode = 'P0001';
  end if;

  if p_payment_method is null or p_payment_method not in ('cod', 'chargily', 'whatsapp') then
    raise exception 'invalid_payment_method' using errcode = 'P0001';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'empty_order' using errcode = 'P0001';
  end if;

  if p_customer_id is not null and not exists (select 1 from auth.users where id = p_customer_id) then
    raise exception 'invalid_customer' using errcode = 'P0001';
  end if;

  select name_fr, name_ar into v_wilaya_fr, v_wilaya_ar
  from public.wilayas where code = p_wilaya_code and is_active = true;
  if not found then raise exception 'unknown_wilaya' using errcode = 'P0002'; end if;

  v_shipping := public.get_shipping_fee(p_wilaya_code, p_delivery_type);

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    if (v_item->>'quantity')::int <= 0 or (v_item->>'quantity')::int > 10 then
      raise exception 'invalid_quantity' using errcode = 'P0001';
    end if;
    
    select pv.id, pv.product_id, pv.stock, p.price, p.sale_price, p.is_active, p.name_fr, p.name_ar, pv.size, pv.color_name_fr, pv.color_name_ar, pv.color_hex
    into v_variant
    from public.product_variants pv join public.products p on p.id = pv.product_id
    where pv.id = (v_item->>'variant_id')::uuid for update;

    if not found or not v_variant.is_active then raise exception 'invalid_variant' using errcode = 'P0001'; end if;
    if v_variant.stock < (v_item->>'quantity')::int then raise exception 'insufficient_stock' using errcode = 'P0001'; end if;

    v_unit_price := coalesce(v_variant.sale_price, v_variant.price);
    v_subtotal := v_subtotal + v_unit_price * (v_item->>'quantity')::int;

    update public.product_variants set stock = stock - (v_item->>'quantity')::int where id = v_variant.id;
  end loop;

  if v_subtotal <= 0 then raise exception 'empty_order' using errcode = 'P0001'; end if;
  v_total := v_subtotal + v_shipping;
  v_public_id := 'RS-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text),1,8));

  insert into public.orders (public_id, customer_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address, delivery_type, note, subtotal, shipping, total, status, idempotency_key)
  values (v_public_id, p_customer_id, trim(p_customer_name), trim(p_phone), p_wilaya_code, v_wilaya_fr, v_wilaya_ar, trim(p_commune), trim(p_address), p_delivery_type, nullif(trim(p_note),''), v_subtotal, v_shipping, v_total, 'new', p_idempotency_key)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    select p.price, p.sale_price, p.name_fr, p.name_ar, pv.size, pv.color_name_fr, pv.color_name_ar
    into v_variant from public.product_variants pv join public.products p on p.id=pv.product_id where pv.id=(v_item->>'variant_id')::uuid;
    v_unit_price := coalesce(v_variant.sale_price, v_variant.price);
    insert into public.order_items (order_id, product_id, variant_id, product_name_fr, product_name_ar, size, color_name_fr, color_name_ar, unit_price, quantity, line_total)
    select v_order_id, pv.product_id, pv.id, v_variant.name_fr, v_variant.name_ar, pv.size, pv.color_name_fr, pv.color_name_ar, v_unit_price, (v_item->>'quantity')::int, v_unit_price*(v_item->>'quantity')::int
    from public.product_variants pv where pv.id=(v_item->>'variant_id')::uuid;
  end loop;

  insert into public.payments (order_id, method, status, amount) values
    (v_order_id, p_payment_method, 'pending'::public.payment_status, v_total);

  insert into public.order_status_history (order_id, from_status, to_status, note) values (v_order_id, null, 'new', 'order.created');
  insert into public.automation_events (order_id, event_type, payload) values (v_order_id, 'order.created', jsonb_build_object('public_id', v_public_id, 'total', v_total, 'method', p_payment_method));
  insert into public.audit_log (actor, action, target_id, meta) values (p_customer_id, 'order.created', v_order_id::text, jsonb_build_object('public_id', v_public_id));

  return jsonb_build_object('order_id', v_order_id, 'public_id', v_public_id, 'total', v_total, 'shipping', v_shipping, 'subtotal', v_subtotal, 'payment_method', p_payment_method, 'duplicate', false);
end;
$$;

revoke all on function public.create_order_atomic(text,text,int,text,text,public.delivery_type,text,jsonb,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.create_order_atomic(text,text,int,text,text,public.delivery_type,text,jsonb,text,text,text,uuid) to service_role;

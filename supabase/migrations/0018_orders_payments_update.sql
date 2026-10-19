-- 0018_orders_payments_update.sql - Orders Core + Payments (Steps 5 & 6)
alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check 
  check (method in ('cod','manual_baridimob','chargily'));

create unique index if not exists payments_external_ref_uidx on public.payments(external_ref) where external_ref is not null;
create index if not exists payments_status_idx on public.payments(status);

alter table public.orders add column if not exists idempotency_key text unique;
alter table public.orders add column if not exists confirmation_token_hash text;
create index if not exists orders_public_id_uidx on public.orders(public_id);
create index if not exists orders_phone_created_idx on public.orders(phone, created_at desc);

create table if not exists public.automation_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  event_type text not null check (event_type in ('order.created','payment.proof_uploaded','payment.verified','payment.chargily_paid')),
  payload jsonb not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists automation_events_unprocessed_idx on public.automation_events(processed_at) where processed_at is null;
alter table public.automation_events enable row level security;

create table if not exists public.audit_log (
  id bigserial primary key,
  actor uuid references auth.users(id) on delete set null,
  action text not null,
  target_id text,
  meta jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_log enable row level security;

create table if not exists public.chargily_events (
  event_id text primary key,
  order_id uuid references public.orders(id) on delete set null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.chargily_events enable row level security;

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
  p_honeypot text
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
  v_is_provisional boolean;
  v_item jsonb;
  v_variant record;
  v_unit_price int;
begin
  if p_honeypot is not null and length(trim(p_honeypot)) > 0 then
    raise exception 'honeypot' using errcode = 'P0001';
  end if;

  if p_idempotency_key is not null then
    select id, public_id into v_order_id, v_public_id from public.orders where idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('order_id', v_order_id, 'public_id', v_public_id, 'duplicate', true);
    end if;
  end if;

  select name_fr, name_ar, is_provisional into v_wilaya_fr, v_wilaya_ar, v_is_provisional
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

  insert into public.orders (public_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address, delivery_type, note, subtotal, shipping, total, status, idempotency_key)
  values (v_public_id, trim(p_customer_name), trim(p_phone), p_wilaya_code, v_wilaya_fr, v_wilaya_ar, trim(p_commune), trim(p_address), p_delivery_type, nullif(trim(p_note),''), v_subtotal, v_shipping, v_total, 'new', p_idempotency_key)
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
    (v_order_id, p_payment_method, case when p_payment_method='cod' then 'pending' when p_payment_method='manual_baridimob' then 'awaiting_verification' else 'pending' end, v_total);

  insert into public.order_status_history (order_id, from_status, to_status, note) values (v_order_id, null, 'new', 'order.created');
  insert into public.automation_events (order_id, event_type, payload) values (v_order_id, 'order.created', jsonb_build_object('public_id', v_public_id, 'total', v_total, 'method', p_payment_method));
  insert into public.audit_log (action, target_id, meta) values ('order.created', v_order_id::text, jsonb_build_object('public_id', v_public_id));

  return jsonb_build_object('order_id', v_order_id, 'public_id', v_public_id, 'total', v_total, 'shipping', v_shipping, 'subtotal', v_subtotal, 'duplicate', false);
end;
$$;
revoke all on function public.create_order_atomic(text,text,int,text,text,public.delivery_type,text,jsonb,text,text,text) from public, anon, authenticated;
grant execute on function public.create_order_atomic(text,text,int,text,text,public.delivery_type,text,jsonb,text,text,text) to service_role;

revoke all on public.automation_events from anon, authenticated;
revoke all on public.audit_log from anon, authenticated;
revoke all on public.chargily_events from anon, authenticated;

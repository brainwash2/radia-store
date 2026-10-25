-- supabase/migrations/0024_customer_account.sql
-- Step 8: Customer Account.

alter table public.profiles
  add column if not exists phone text
    check (phone is null or phone ~ '^0[5-7][0-9]{8}$'),
  add column if not exists phone_verified_at timestamptz,
  add column if not exists address_wilaya_code int references public.wilayas(code) on update cascade on delete set null,
  add column if not exists address_commune text check (address_commune is null or length(address_commune) between 1 and 120),
  add column if not exists address_line text check (address_line is null or length(address_line) between 1 and 300),
  add column if not exists address_delivery_type public.delivery_type;

create unique index if not exists profiles_verified_phone_uidx
  on public.profiles (phone) where phone_verified_at is not null;

grant update (full_name, address_wilaya_code, address_commune, address_line, address_delivery_type)
  on public.profiles to authenticated;

drop function if exists public.create_order_atomic(text,text,int,text,text,public.delivery_type,text,jsonb,text,text,text);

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
  v_is_provisional boolean;
  v_item jsonb;
  v_variant record;
  v_unit_price int;
begin
  if p_honeypot is not null and length(trim(p_honeypot)) > 0 then
    raise exception 'honeypot' using errcode = 'P0001';
  end if;

  if p_customer_id is not null and not exists (select 1 from auth.users where id = p_customer_id) then
    raise exception 'invalid_customer' using errcode = 'P0001';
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
    (v_order_id, p_payment_method, case when p_payment_method='cod' then 'pending' when p_payment_method='manual_baridimob' then 'awaiting_verification' else 'pending' end, v_total);

  insert into public.order_status_history (order_id, from_status, to_status, note) values (v_order_id, null, 'new', 'order.created');
  insert into public.automation_events (order_id, event_type, payload) values (v_order_id, 'order.created', jsonb_build_object('public_id', v_public_id, 'total', v_total, 'method', p_payment_method));
  insert into public.audit_log (actor, action, target_id, meta) values (p_customer_id, 'order.created', v_order_id::text, jsonb_build_object('public_id', v_public_id));

  return jsonb_build_object('order_id', v_order_id, 'public_id', v_public_id, 'total', v_total, 'shipping', v_shipping, 'subtotal', v_subtotal, 'duplicate', false);
end;
$$;

revoke all on function public.create_order_atomic(text,text,int,text,text,public.delivery_type,text,jsonb,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.create_order_atomic(text,text,int,text,text,public.delivery_type,text,jsonb,text,text,text,uuid) to service_role;

create table if not exists public.phone_otp_codes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references auth.users(id) on delete cascade,
  phone text not null check (phone ~ '^0[5-7][0-9]{8}$'),
  code_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  attempt_count int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists phone_otp_codes_lookup_idx on public.phone_otp_codes (profile_id, phone, created_at desc);
create index if not exists phone_otp_codes_cleanup_idx on public.phone_otp_codes (expires_at);

alter table public.phone_otp_codes enable row level security;
revoke all on public.phone_otp_codes from anon, authenticated;

create or replace function public.request_phone_otp(
  p_profile_id uuid,
  p_phone text,
  p_code_hash text,
  p_ttl_seconds int default 600
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if p_profile_id is null or p_phone is null or p_code_hash is null then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if not exists (select 1 from auth.users where id = p_profile_id) then
    raise exception 'invalid_profile' using errcode = 'P0001';
  end if;
  if p_phone !~ '^0[5-7][0-9]{8}$' then
    raise exception 'invalid_phone' using errcode = 'P0001';
  end if;

  select id into v_owner from public.profiles where phone = p_phone and phone_verified_at is not null;
  if v_owner is not null and v_owner <> p_profile_id then
    raise exception 'phone_already_claimed' using errcode = 'P0001';
  end if;

  update public.phone_otp_codes
     set consumed_at = now()
   where profile_id = p_profile_id and phone = p_phone and consumed_at is null;

  insert into public.phone_otp_codes (profile_id, phone, code_hash, expires_at)
  values (p_profile_id, p_phone, p_code_hash, now() + (p_ttl_seconds || ' seconds')::interval);

  insert into public.audit_log (actor, action, target_id, meta)
  values (p_profile_id, 'account.otp_requested', p_profile_id::text, jsonb_build_object('phone', p_phone));

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.request_phone_otp(uuid, text, text, int) from public, anon, authenticated;
grant execute on function public.request_phone_otp(uuid, text, text, int) to service_role;

create or replace function public.verify_phone_otp(
  p_profile_id uuid,
  p_phone text,
  p_code_hash text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code public.phone_otp_codes%rowtype;
  v_claimed_ids text[];
  v_claimed_count int;
begin
  if p_profile_id is null or p_phone is null or p_code_hash is null then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  select * into v_code
  from public.phone_otp_codes
  where profile_id = p_profile_id and phone = p_phone and consumed_at is null
  order by created_at desc
  limit 1
  for update;

  if not found then
    raise exception 'no_pending_code' using errcode = 'P0001';
  end if;
  if v_code.expires_at < now() then
    raise exception 'code_expired' using errcode = 'P0001';
  end if;
  if v_code.attempt_count >= 5 then
    raise exception 'too_many_attempts' using errcode = 'P0001';
  end if;
  if v_code.code_hash <> p_code_hash then
    update public.phone_otp_codes set attempt_count = attempt_count + 1 where id = v_code.id;
    raise exception 'invalid_code' using errcode = 'P0001';
  end if;

  update public.phone_otp_codes set consumed_at = now() where id = v_code.id;

  update public.profiles
     set phone = p_phone, phone_verified_at = now()
   where id = p_profile_id;

  with claimed as (
    update public.orders
       set customer_id = p_profile_id
     where phone = p_phone and customer_id is null
    returning public_id
  )
  select coalesce(array_agg(public_id), '{}'), count(*) into v_claimed_ids, v_claimed_count from claimed;

  insert into public.audit_log (actor, action, target_id, meta)
  values (p_profile_id, 'account.phone_verified', p_profile_id::text,
          jsonb_build_object('phone', p_phone, 'claimed_orders', v_claimed_ids));

  return jsonb_build_object('ok', true, 'claimed_count', v_claimed_count, 'claimed_public_ids', to_jsonb(v_claimed_ids));
end;
$$;

revoke all on function public.verify_phone_otp(uuid, text, text) from public, anon, authenticated;
grant execute on function public.verify_phone_otp(uuid, text, text) to service_role;

create table if not exists public.account_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('deletion', 'export')),
  status text not null default 'pending' check (status in ('pending', 'done', 'rejected')),
  note text check (note is null or length(note) <= 500),
  resolution_note text check (resolution_note is null or length(resolution_note) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);

create index if not exists account_requests_status_idx on public.account_requests (status, created_at);
create index if not exists account_requests_profile_idx on public.account_requests (profile_id, created_at desc);

alter table public.account_requests enable row level security;
create policy account_requests_select on public.account_requests
  for select to authenticated using (profile_id = auth.uid() or public.is_admin());
grant select on public.account_requests to authenticated;
revoke all on public.account_requests from anon;

create or replace function public.file_account_request(
  p_profile_id uuid,
  p_type text,
  p_note text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if p_profile_id is null or not exists (select 1 from auth.users where id = p_profile_id) then
    raise exception 'invalid_profile' using errcode = 'P0001';
  end if;
  if p_type not in ('deletion', 'export') then
    raise exception 'invalid_type' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.account_requests
    where profile_id = p_profile_id and type = p_type and status = 'pending'
  ) then
    raise exception 'already_pending' using errcode = 'P0001';
  end if;

  insert into public.account_requests (profile_id, type, note) values (p_profile_id, p_type, v_note);

  insert into public.audit_log (actor, action, target_id, meta)
  values (p_profile_id, 'account.request_filed', p_profile_id::text, jsonb_build_object('type', p_type));

  return jsonb_build_object('ok', true, 'type', p_type);
end;
$$;

revoke all on function public.file_account_request(uuid, text, text) from public, anon, authenticated;
grant execute on function public.file_account_request(uuid, text, text) to service_role;

create or replace function public.admin_resolve_account_request(
  p_actor uuid,
  p_request_id uuid,
  p_status text,
  p_note text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.account_requests%rowtype;
begin
  if p_actor is null
     or not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status not in ('done', 'rejected') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;

  select * into v_request from public.account_requests where id = p_request_id for update;
  if not found then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'already_resolved' using errcode = 'P0001';
  end if;

  update public.account_requests
     set status = p_status, resolution_note = nullif(trim(coalesce(p_note, '')), ''),
         resolved_at = now(), resolved_by = p_actor
   where id = p_request_id;

  insert into public.audit_log (actor, action, target_id, meta)
  values (p_actor, 'account.request_resolved', p_request_id::text,
          jsonb_build_object('type', v_request.type, 'status', p_status, 'profile_id', v_request.profile_id));

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.admin_resolve_account_request(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_resolve_account_request(uuid, uuid, text, text) to service_role;

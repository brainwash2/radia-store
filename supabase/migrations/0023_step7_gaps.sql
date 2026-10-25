-- supabase/migrations/0023_step7_gaps.sql
-- Step 7 close-out: Shipping Rates Editor + Users/Roles management.

create or replace function public.admin_bulk_upsert_shipping_rates(
  p_actor uuid,
  p_rows jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_code int;
  v_home int;
  v_desk int;
  v_updated int := 0;
begin
  if p_actor is null
     or not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_rows) = 0 then
    raise exception 'empty_input' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_rows) > 69 then
    raise exception 'too_many_rows' using errcode = 'P0001';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_code := (v_row->>'wilaya_code')::int;
    v_home := (v_row->>'home_fee')::int;
    v_desk := (v_row->>'desk_fee')::int;

    if v_code is null or v_home is null or v_desk is null then
      raise exception 'invalid_row' using errcode = 'P0001';
    end if;
    if v_home <= 0 or v_desk <= 0 or v_home > 50000 or v_desk > 50000 then
      raise exception 'invalid_fee' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.wilayas where code = v_code) then
      raise exception 'unknown_wilaya' using errcode = 'P0002';
    end if;

    insert into public.shipping_rates (wilaya_code, home_fee, desk_fee)
    values (v_code, v_home, v_desk)
    on conflict (wilaya_code) do update
      set home_fee = excluded.home_fee, desk_fee = excluded.desk_fee, updated_at = now()
      where public.shipping_rates.home_fee <> excluded.home_fee
         or public.shipping_rates.desk_fee <> excluded.desk_fee;

    v_updated := v_updated + 1;
  end loop;

  insert into public.audit_log (actor, action, target_id, meta)
  values (p_actor, 'shipping_rates.bulk_updated', null, jsonb_build_object('rows', p_rows));

  return jsonb_build_object('ok', true, 'rows_processed', v_updated);
end;
$$;

revoke all on function public.admin_bulk_upsert_shipping_rates(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.admin_bulk_upsert_shipping_rates(uuid, jsonb) to service_role;

create or replace function public.admin_set_wilaya_active(
  p_actor uuid,
  p_wilaya_code int,
  p_is_active boolean
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_found boolean;
begin
  if p_actor is null
     or not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_wilaya_code is null or p_is_active is null then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  update public.wilayas set is_active = p_is_active where code = p_wilaya_code
  returning true into v_found;

  if v_found is null then
    raise exception 'unknown_wilaya' using errcode = 'P0002';
  end if;

  insert into public.audit_log (actor, action, target_id, meta)
  values (p_actor, 'wilaya.active_toggled', p_wilaya_code::text, jsonb_build_object('is_active', p_is_active));

  return jsonb_build_object('ok', true, 'wilaya_code', p_wilaya_code, 'is_active', p_is_active);
end;
$$;

revoke all on function public.admin_set_wilaya_active(uuid, int, boolean) from public, anon, authenticated;
grant execute on function public.admin_set_wilaya_active(uuid, int, boolean) to service_role;

create or replace function public.admin_set_user_role(
  p_actor uuid,
  p_target uuid,
  p_role text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target_current_role text;
  v_admin_count int;
begin
  if p_actor is null
     or not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role not in ('customer', 'admin') then
    raise exception 'invalid_role' using errcode = 'P0001';
  end if;
  if p_target is null then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_target = p_actor then
    raise exception 'cannot_change_own_role' using errcode = 'P0001';
  end if;

  select role into v_target_current_role from public.profiles where id = p_target for update;
  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;

  if v_target_current_role = p_role then
    return jsonb_build_object('ok', true, 'user_id', p_target, 'role', p_role, 'unchanged', true);
  end if;

  if v_target_current_role = 'admin' and p_role = 'customer' then
    select count(*) into v_admin_count from public.profiles where role = 'admin';
    if v_admin_count <= 1 then
      raise exception 'last_admin' using errcode = 'P0001';
    end if;
  end if;

  update public.profiles set role = p_role where id = p_target;

  insert into public.audit_log (actor, action, target_id, meta)
  values (p_actor, 'user.role_changed', p_target::text, jsonb_build_object('from', v_target_current_role, 'to', p_role));

  return jsonb_build_object('ok', true, 'user_id', p_target, 'role', p_role, 'unchanged', false);
end;
$$;

revoke all on function public.admin_set_user_role(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_set_user_role(uuid, uuid, text) to service_role;

create or replace function public.admin_list_users(
  p_actor uuid,
  p_q text default null,
  p_role text default null,
  p_limit int default 25,
  p_offset int default 0
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := nullif(trim(coalesce(p_q, '')), '');
  v_total int;
  v_rows jsonb;
begin
  if p_actor is null
     or not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role is not null and p_role not in ('customer', 'admin') then
    raise exception 'invalid_role' using errcode = 'P0001';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_limit' using errcode = 'P0001';
  end if;

  select count(*) into v_total
  from public.profiles p
  where (p_role is null or p.role = p_role)
    and (v_q is null or p.full_name ilike '%'||v_q||'%' or p.email ilike '%'||v_q||'%');

  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) into v_rows
  from (
    select
      p.id, p.email, p.full_name, p.role, p.phone,
      (p.phone_verified_at is not null) as phone_verified,
      p.created_at,
      coalesce(o.orders_count, 0) as orders_count
    from public.profiles p
    left join (
      select customer_id, count(*) as orders_count
      from public.orders
      where customer_id is not null
      group by customer_id
    ) o on o.customer_id = p.id
    where (p_role is null or p.role = p_role)
      and (v_q is null or p.full_name ilike '%'||v_q||'%' or p.email ilike '%'||v_q||'%')
    order by p.created_at desc
    limit p_limit offset p_offset
  ) x;

  return jsonb_build_object('rows', v_rows, 'total', v_total);
end;
$$;

revoke all on function public.admin_list_users(uuid, text, text, int, int) from public, anon, authenticated;
grant execute on function public.admin_list_users(uuid, text, text, int, int) to service_role;

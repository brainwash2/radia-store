-- 0026_payment_pivot.sql — Step 10.5
insert into public.audit_log (actor, action, target_id, meta)
select null, 'payment.legacy_baridimob_migrated', p.id::text,
       jsonb_build_object('order_id', p.order_id, 'status', p.status, 'amount', p.amount, 'proof_path', p.proof_path)
  from public.payments p
 where p.method = 'manual_baridimob';

update public.payments p
   set method = 'cod',
       status = case
         when p.status in ('paid', 'refunded') then p.status
         when o.status in ('cancelled', 'returned') then 'failed'::public.payment_status
         else 'pending'::public.payment_status
       end,
       proof_path = null,
       reject_reason = null
  from public.orders o
 where o.id = p.order_id and p.method = 'manual_baridimob';

alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check
  check (method in ('cod', 'chargily', 'whatsapp'));

drop function if exists public.admin_review_payment(uuid, boolean, uuid, text, text);
drop index if exists public.payments_review_queue_idx;
drop policy if exists payment_proofs_admin_all on storage.objects;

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
  v_existing record;
  v_unit_price int;
  v_qty int;
  v_lines jsonb := '[]'::jsonb;
begin
  if p_honeypot is not null and length(trim(p_honeypot)) > 0 then raise exception 'honeypot' using errcode = 'P0001'; end if;
  if p_payment_method is null or p_payment_method not in ('cod', 'chargily', 'whatsapp') then raise exception 'invalid_payment_method' using errcode = 'P0001'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'empty_order' using errcode = 'P0001'; end if;
  if p_customer_id is not null and not exists (select 1 from auth.users where id = p_customer_id) then raise exception 'invalid_customer' using errcode = 'P0001'; end if;

  if p_idempotency_key is not null then
    select o.id, o.public_id, o.phone, o.subtotal, o.shipping, o.total,
           (select pay.method from public.payments pay where pay.order_id = o.id order by pay.created_at desc, pay.id desc limit 1) as method
      into v_existing from public.orders o where o.idempotency_key = p_idempotency_key;
    if found then
      if v_existing.phone <> trim(p_phone) then raise exception 'idempotency_conflict' using errcode = 'P0001'; end if;
      return jsonb_build_object('order_id', v_existing.id, 'public_id', v_existing.public_id, 'total', v_existing.total, 'shipping', v_existing.shipping, 'subtotal', v_existing.subtotal, 'payment_method', v_existing.method, 'duplicate', true);
    end if;
  end if;

  select name_fr, name_ar into v_wilaya_fr, v_wilaya_ar from public.wilayas where code = p_wilaya_code and is_active = true;
  if not found then raise exception 'unknown_wilaya' using errcode = 'P0002'; end if;

  v_shipping := public.get_shipping_fee(p_wilaya_code, p_delivery_type);

  for v_item in select e.value from jsonb_array_elements(p_items) as e order by (e.value ->> 'variant_id')::uuid
  loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty <= 0 or v_qty > 10 then raise exception 'invalid_quantity' using errcode = 'P0001'; end if;

    select pv.id, pv.product_id, pv.stock, pv.size, pv.color_name_fr, pv.color_name_ar, p.price, p.sale_price, p.is_active, p.name_fr, p.name_ar
      into v_variant from public.product_variants pv join public.products p on p.id = pv.product_id
     where pv.id = (v_item ->> 'variant_id')::uuid for update of pv;

    if not found or not v_variant.is_active then raise exception 'invalid_variant' using errcode = 'P0001'; end if;
    if v_variant.stock < v_qty then raise exception 'insufficient_stock' using errcode = 'P0001'; end if;

    v_unit_price := coalesce(v_variant.sale_price, v_variant.price);
    v_subtotal := v_subtotal + v_unit_price * v_qty;
    update public.product_variants set stock = stock - v_qty where id = v_variant.id;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'variant_id', v_variant.id, 'product_id', v_variant.product_id, 'name_fr', v_variant.name_fr, 'name_ar', v_variant.name_ar,
      'size', v_variant.size, 'color_name_fr', v_variant.color_name_fr, 'color_name_ar', v_variant.color_name_ar,
      'unit_price', v_unit_price, 'quantity', v_qty));
  end loop;

  if v_subtotal <= 0 then raise exception 'empty_order' using errcode = 'P0001'; end if;
  v_total := v_subtotal + v_shipping;
  v_public_id := 'RS-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));

  insert into public.orders (public_id, customer_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address, delivery_type, note, subtotal, shipping, total, status, idempotency_key)
  values (v_public_id, p_customer_id, trim(p_customer_name), trim(p_phone), p_wilaya_code, v_wilaya_fr, v_wilaya_ar, trim(p_commune), trim(p_address), p_delivery_type, nullif(trim(p_note), ''), v_subtotal, v_shipping, v_total, 'new', p_idempotency_key)
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, variant_id, product_name_fr, product_name_ar, size, color_name_fr, color_name_ar, unit_price, quantity, line_total)
  select v_order_id, (l.line ->> 'product_id')::uuid, (l.line ->> 'variant_id')::uuid, l.line ->> 'name_fr', l.line ->> 'name_ar', l.line ->> 'size', l.line ->> 'color_name_fr', l.line ->> 'color_name_ar', (l.line ->> 'unit_price')::int, (l.line ->> 'quantity')::int, (l.line ->> 'unit_price')::int * (l.line ->> 'quantity')::int
    from jsonb_array_elements(v_lines) as l(line);

  insert into public.payments (order_id, method, status, amount) values (v_order_id, p_payment_method, 'pending'::public.payment_status, v_total);
  insert into public.order_status_history (order_id, from_status, to_status, note) values (v_order_id, null, 'new', 'order.created');
  insert into public.automation_events (order_id, event_type, payload) values (v_order_id, 'order.created', jsonb_build_object('public_id', v_public_id, 'total', v_total, 'method', p_payment_method));
  insert into public.audit_log (actor, action, target_id, meta) values (p_customer_id, 'order.created', v_order_id::text, jsonb_build_object('public_id', v_public_id));

  return jsonb_build_object('order_id', v_order_id, 'public_id', v_public_id, 'total', v_total, 'shipping', v_shipping, 'subtotal', v_subtotal, 'payment_method', p_payment_method, 'duplicate', false);
end;
$$;

create or replace function public._apply_order_transition(p_order_id uuid, p_to public.order_status, p_actor uuid, p_expected_from public.order_status, p_note text, p_carrier text, p_tracking_number text, p_source text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_order public.orders%rowtype; v_payment public.payments%rowtype; v_has_payment boolean; v_refund_required boolean := false; v_note text := nullif(trim(coalesce(p_note, '')), ''); v_carrier text := nullif(trim(coalesce(p_carrier, '')), ''); v_tracking text := nullif(trim(coalesce(p_tracking_number, '')), '');
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found' using errcode = 'P0002'; end if;
  if p_expected_from is not null and v_order.status <> p_expected_from then raise exception 'stale_status' using errcode = 'P0001'; end if;
  if not public.order_transition_allowed(v_order.status, p_to) then raise exception 'illegal_transition' using errcode = 'P0001', detail = v_order.status::text || ' -> ' || p_to::text; end if;
  select * into v_payment from public.payments where order_id = p_order_id order by created_at desc, id desc limit 1 for update; v_has_payment := found;
  if p_to = 'confirmed' and v_has_payment and v_payment.method = 'chargily' and v_payment.status <> 'paid' then raise exception 'payment_not_verified' using errcode = 'P0001'; end if;
  if p_to = 'shipped' then
    update public.orders set status = p_to, carrier = v_carrier, tracking_number = v_tracking, shipped_at = now() where id = p_order_id;
  elsif p_to = 'delivered' then
    update public.orders set status = p_to, delivered_at = now() where id = p_order_id;
    if v_has_payment and v_payment.method in ('cod', 'whatsapp') and v_payment.status = 'pending' then update public.payments set status = 'paid', verified_by = p_actor, verified_at = now() where id = v_payment.id; end if;
  elsif p_to in ('cancelled', 'returned') then
    update public.orders set status = p_to where id = p_order_id;
    update public.product_variants pv set stock = pv.stock + s.qty from (select variant_id, sum(quantity)::int as qty from public.order_items where order_id = p_order_id group by variant_id) s where pv.id = s.variant_id;
    if v_has_payment then
      if v_payment.status in ('pending', 'awaiting_verification') then update public.payments set status = 'failed' where id = v_payment.id;
      elsif v_payment.status = 'paid' then v_refund_required := true; end if;
    end if;
  else
    update public.orders set status = p_to where id = p_order_id;
  end if;
  insert into public.order_status_history (order_id, from_status, to_status, changed_by, note) values (p_order_id, v_order.status, p_to, p_actor, coalesce(v_note, p_source));
  insert into public.audit_log (actor, action, target_id, meta) values (p_actor, 'order.status_changed', p_order_id::text, jsonb_build_object('public_id', v_order.public_id, 'from', v_order.status, 'to', p_to, 'source', p_source, 'refund_required', v_refund_required, 'carrier', v_carrier, 'tracking_number', v_tracking));
  insert into public.automation_events (order_id, event_type, payload) values (p_order_id, 'order.status_changed', jsonb_build_object('public_id', v_order.public_id, 'from', v_order.status, 'to', p_to, 'carrier', v_carrier, 'tracking_number', v_tracking));
  return jsonb_build_object('order_id', p_order_id, 'public_id', v_order.public_id, 'from', v_order.status, 'to', p_to, 'refund_required', v_refund_required);
end;
$$;

drop function if exists public.process_chargily_event(text, text, uuid, int, jsonb);
create or replace function public.process_chargily_event(p_event_id text, p_event_type text, p_order_id uuid, p_amount int, p_payload jsonb, p_checkout_id text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_inserted int; v_order public.orders%rowtype; v_payment public.payments%rowtype;
begin
  if p_event_id is null or length(trim(p_event_id)) = 0 then raise exception 'invalid_event' using errcode = 'P0001'; end if;
  if p_order_id is not null then select * into v_order from public.orders where id = p_order_id for update; if not found then raise exception 'order_not_found' using errcode = 'P0002'; end if; end if;
  insert into public.chargily_events (event_id, order_id, payload) values (p_event_id, p_order_id, coalesce(p_payload, '{}'::jsonb)) on conflict (event_id) do nothing; get diagnostics v_inserted = row_count;
  if v_inserted = 0 then return jsonb_build_object('duplicate', true, 'processed', false); end if;
  if p_order_id is null or p_event_type not in ('checkout.paid', 'payment.succeeded', 'checkout.failed', 'checkout.expired') then return jsonb_build_object('duplicate', false, 'processed', false); end if;
  select * into v_payment from public.payments where order_id = p_order_id and method = 'chargily' order by created_at desc, id desc limit 1 for update; if not found then raise exception 'payment_not_found' using errcode = 'P0002'; end if;
  if p_event_type in ('checkout.failed', 'checkout.expired') then
    if v_payment.status = 'pending' and (v_payment.external_ref is null or v_payment.external_ref = p_checkout_id) then
      update public.payments set status = 'failed' where id = v_payment.id;
      insert into public.audit_log (actor, action, target_id, meta) values (null, 'payment.chargily_' || split_part(p_event_type, '.', 2), v_payment.id::text, jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id, 'event_id', p_event_id));
    end if;
    return jsonb_build_object('duplicate', false, 'processed', true, 'order_id', v_order.id);
  end if;
  if v_payment.external_ref is not null and p_checkout_id is distinct from v_payment.external_ref then raise exception 'checkout_mismatch' using errcode = 'P0001'; end if;
  if p_amount is not null and p_amount <> v_payment.amount then raise exception 'amount_mismatch' using errcode = 'P0001'; end if;
  if v_payment.status = 'paid' then return jsonb_build_object('duplicate', false, 'processed', false, 'already_paid', true); end if;
  update public.payments set status = 'paid', external_ref = coalesce(external_ref, p_event_id), verified_at = now() where id = v_payment.id;
  insert into public.audit_log (actor, action, target_id, meta) values (null, 'payment.chargily_paid', v_payment.id::text, jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id, 'event_id', p_event_id, 'order_status', v_order.status));
  insert into public.automation_events (order_id, event_type, payload) values (v_order.id, 'payment.chargily_paid', jsonb_build_object('public_id', v_order.public_id, 'amount', v_payment.amount, 'event_id', p_event_id));
  if v_order.status = 'new' then perform public._apply_order_transition(v_order.id, 'confirmed', null, 'new', 'chargily.paid', null, null, 'chargily');
  elsif v_order.status in ('cancelled', 'returned') then insert into public.audit_log (actor, action, target_id, meta) values (null, 'payment.paid_on_closed_order', v_order.id::text, jsonb_build_object('public_id', v_order.public_id, 'order_status', v_order.status, 'event_id', p_event_id, 'refund_required', true)); end if;
  return jsonb_build_object('duplicate', false, 'processed', true, 'order_id', v_order.id);
end; $$;

create or replace function public.attach_chargily_checkout(p_order_id uuid, p_checkout_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_order public.orders%rowtype; v_payment public.payments%rowtype;
begin
  if p_order_id is null or p_checkout_id is null or length(trim(p_checkout_id)) = 0 then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  select * into v_order from public.orders where id = p_order_id for update; if not found then raise exception 'order_not_found' using errcode = 'P0002'; end if;
  if v_order.status <> 'new' then raise exception 'order_closed' using errcode = 'P0001'; end if;
  select * into v_payment from public.payments where order_id = p_order_id and method = 'chargily' order by created_at desc, id desc limit 1 for update; if not found then raise exception 'payment_not_found' using errcode = 'P0002'; end if;
  if v_payment.status not in ('pending', 'failed') then raise exception 'not_payable' using errcode = 'P0001'; end if;
  update public.payments set external_ref = trim(p_checkout_id), status = 'pending' where id = v_payment.id;
  insert into public.audit_log (actor, action, target_id, meta) values (null, 'payment.chargily_checkout_attached', v_payment.id::text, jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id, 'checkout_id', trim(p_checkout_id)));
  return jsonb_build_object('ok', true);
end; $$;

create or replace function public.expire_unpaid_online_orders(p_minutes int default 60) returns int language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_count int := 0;
begin
  if p_minutes is null or p_minutes < 15 then raise exception 'invalid_minutes' using errcode = 'P0001'; end if;
  for v_id in select o.id from public.orders o where o.status = 'new' and o.created_at < now() - make_interval(mins => p_minutes) and exists (select 1 from public.payments p where p.order_id = o.id and p.method = 'chargily' and p.status in ('pending', 'failed')) order by o.created_at limit 200 for update of o skip locked
  loop
    perform public._apply_order_transition(v_id, 'cancelled', null, 'new', 'auto-expired: unpaid online payment', null, null, 'system'); v_count := v_count + 1;
  end loop;
  return v_count;
end; $$;

revoke all on function public.process_chargily_event(text, text, uuid, int, jsonb, text) from public, anon, authenticated;
grant execute on function public.process_chargily_event(text, text, uuid, int, jsonb, text) to service_role;
revoke all on function public.attach_chargily_checkout(uuid, text) from public, anon, authenticated;
grant execute on function public.attach_chargily_checkout(uuid, text) to service_role;
revoke all on function public.expire_unpaid_online_orders(int) from public, anon, authenticated;
grant execute on function public.expire_unpaid_online_orders(int) to service_role;

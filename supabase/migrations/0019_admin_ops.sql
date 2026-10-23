-- 0019_admin_ops.sql - Step 7: Admin operations
--
-- Adds, on top of 0005/0018:
--   * shipping + payment-review columns
--   * the order status transition matrix, enforced in the database
--   * admin_transition_order()   : validated status change + history + audit + restock + COD sync
--   * admin_review_payment()     : BaridiMob proof approve / reject
--   * process_chargily_event()   : atomic, idempotent Chargily webhook processing
--   * admin_dashboard_metrics()  : real aggregates (Africa/Algiers day boundaries)
--
-- Security model (matches CODEBASE_GUIDE section 7):
--   * every function is SECURITY DEFINER with search_path = '' and is revoked from
--     public/anon/authenticated; only service_role may call the public entry points
--   * admin_* entry points additionally verify that p_actor is an admin profile, so a
--     leaked service-role call without a real admin id still fails closed
--   * _apply_order_transition() is internal: not executable by ANY API role

-- ---------------------------------------------------------------------------
-- 1. Columns and indexes
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists carrier text
    check (carrier is null or length(carrier) between 1 and 80),
  add column if not exists tracking_number text
    check (tracking_number is null or length(tracking_number) between 1 and 80),
  add column if not exists shipped_at timestamptz,
  add column if not exists delivered_at timestamptz;

alter table public.payments
  add column if not exists verified_by uuid references auth.users(id) on delete set null,
  add column if not exists verified_at timestamptz,
  add column if not exists reject_reason text
    check (reject_reason is null or length(reject_reason) between 3 and 500);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_wilaya_idx on public.orders (wilaya_code);
create index if not exists orders_delivered_at_idx on public.orders (delivered_at) where delivered_at is not null;
create index if not exists payments_review_queue_idx
  on public.payments (created_at)
  where status = 'awaiting_verification';

-- The outbox needs the new event types.
alter table public.automation_events drop constraint if exists automation_events_event_type_check;
alter table public.automation_events add constraint automation_events_event_type_check
  check (event_type in (
    'order.created',
    'order.status_changed',
    'payment.proof_uploaded',
    'payment.verified',
    'payment.rejected',
    'payment.chargily_paid'
  ));

-- ---------------------------------------------------------------------------
-- 2. Transition matrix (single source of truth; mirrored in lib/orders/transitions.ts)
--    new       -> confirmed | cancelled
--    confirmed -> shipped   | cancelled
--    shipped   -> delivered | returned
--    delivered / returned / cancelled are terminal
-- ---------------------------------------------------------------------------
create or replace function public.order_transition_allowed(
  p_from public.order_status,
  p_to public.order_status
) returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_from
    when 'new'       then p_to in ('confirmed', 'cancelled')
    when 'confirmed' then p_to in ('shipped', 'cancelled')
    when 'shipped'   then p_to in ('delivered', 'returned')
    else false
  end;
$$;

revoke all on function public.order_transition_allowed(public.order_status, public.order_status) from public, anon, authenticated;
grant execute on function public.order_transition_allowed(public.order_status, public.order_status) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Internal worker: validates + applies ONE transition. No caller authorization here;
--    callers (admin_transition_order, admin_review_payment, process_chargily_event)
--    are responsible for that. Not executable by any API role.
-- ---------------------------------------------------------------------------
create or replace function public._apply_order_transition(
  p_order_id uuid,
  p_to public.order_status,
  p_actor uuid,
  p_expected_from public.order_status,
  p_note text,
  p_carrier text,
  p_tracking_number text,
  p_source text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_has_payment boolean;
  v_refund_required boolean := false;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_carrier text := nullif(trim(coalesce(p_carrier, '')), '');
  v_tracking text := nullif(trim(coalesce(p_tracking_number, '')), '');
begin
  -- Lock order first, then its payment (same order everywhere => no deadlocks).
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;

  if p_expected_from is not null and v_order.status <> p_expected_from then
    raise exception 'stale_status' using errcode = 'P0001';
  end if;

  if not public.order_transition_allowed(v_order.status, p_to) then
    raise exception 'illegal_transition' using errcode = 'P0001',
      detail = v_order.status::text || ' -> ' || p_to::text;
  end if;

  select * into v_payment
  from public.payments
  where order_id = p_order_id
  order by created_at desc, id desc
  limit 1
  for update;
  v_has_payment := found;

  -- Prepaid orders cannot be confirmed before the money is verified.
  if p_to = 'confirmed'
     and v_has_payment
     and v_payment.method in ('manual_baridimob', 'chargily')
     and v_payment.status <> 'paid' then
    raise exception 'payment_not_verified' using errcode = 'P0001';
  end if;

  if p_to = 'shipped' then
    update public.orders
       set status = p_to, carrier = v_carrier, tracking_number = v_tracking, shipped_at = now()
     where id = p_order_id;

  elsif p_to = 'delivered' then
    update public.orders set status = p_to, delivered_at = now() where id = p_order_id;
    -- Cash collected by the courier: the COD payment is now settled.
    if v_has_payment and v_payment.method = 'cod' and v_payment.status = 'pending' then
      update public.payments
         set status = 'paid', verified_by = p_actor, verified_at = now()
       where id = v_payment.id;
    end if;

  elsif p_to in ('cancelled', 'returned') then
    update public.orders set status = p_to where id = p_order_id;

    -- Put the reserved stock back (sum per variant: one order may repeat a variant).
    update public.product_variants pv
       set stock = pv.stock + s.qty
      from (
        select variant_id, sum(quantity)::int as qty
        from public.order_items
        where order_id = p_order_id
        group by variant_id
      ) s
     where pv.id = s.variant_id;

    if v_has_payment then
      if v_payment.status in ('pending', 'awaiting_verification') then
        update public.payments set status = 'failed' where id = v_payment.id;
      elsif v_payment.status = 'paid' then
        -- Money was received: refunding is a manual, out-of-band step. Flag it.
        v_refund_required := true;
      end if;
    end if;

  else
    update public.orders set status = p_to where id = p_order_id;
  end if;

  insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
  values (p_order_id, v_order.status, p_to, p_actor, coalesce(v_note, p_source));

  insert into public.audit_log (actor, action, target_id, meta)
  values (
    p_actor,
    'order.status_changed',
    p_order_id::text,
    jsonb_build_object(
      'public_id', v_order.public_id,
      'from', v_order.status,
      'to', p_to,
      'source', p_source,
      'refund_required', v_refund_required,
      'carrier', v_carrier,
      'tracking_number', v_tracking
    )
  );

  insert into public.automation_events (order_id, event_type, payload)
  values (
    p_order_id,
    'order.status_changed',
    jsonb_build_object(
      'public_id', v_order.public_id,
      'from', v_order.status,
      'to', p_to,
      'carrier', v_carrier,
      'tracking_number', v_tracking
    )
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'public_id', v_order.public_id,
    'from', v_order.status,
    'to', p_to,
    'refund_required', v_refund_required
  );
end;
$$;

revoke all on function public._apply_order_transition(uuid, public.order_status, uuid, public.order_status, text, text, text, text)
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Admin: change an order's status
-- ---------------------------------------------------------------------------
create or replace function public.admin_transition_order(
  p_order_id uuid,
  p_to public.order_status,
  p_actor uuid,
  p_expected_from public.order_status default null,
  p_note text default null,
  p_carrier text default null,
  p_tracking_number text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_actor is null
     or not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return public._apply_order_transition(
    p_order_id, p_to, p_actor, p_expected_from, p_note, p_carrier, p_tracking_number, 'admin'
  );
end;
$$;

revoke all on function public.admin_transition_order(uuid, public.order_status, uuid, public.order_status, text, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_transition_order(uuid, public.order_status, uuid, public.order_status, text, text, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- 5. Admin: BaridiMob proof review (approve / reject)
-- ---------------------------------------------------------------------------
-- p_expected_proof_path: the proof the admin was LOOKING at. If the customer replaced it in
-- the meantime the call fails with 'proof_changed', so money is never approved against a file
-- nobody reviewed (time-of-check / time-of-use race). NULL skips the check (API / SQL callers).
create or replace function public.admin_review_payment(
  p_payment_id uuid,
  p_approve boolean,
  p_actor uuid,
  p_reason text default null,
  p_expected_proof_path text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_order_status public.order_status;
begin
  if p_actor is null
     or not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'invalid_decision' using errcode = 'P0001';
  end if;

  select order_id into v_order_id from public.payments where id = p_payment_id;
  if v_order_id is null then
    raise exception 'payment_not_found' using errcode = 'P0002';
  end if;

  -- Same lock order as _apply_order_transition: order, then payment.
  select * into v_order from public.orders where id = v_order_id for update;
  select * into v_payment from public.payments where id = p_payment_id for update;

  if v_payment.method <> 'manual_baridimob' or v_payment.status <> 'awaiting_verification' then
    raise exception 'not_reviewable' using errcode = 'P0001';
  end if;
  if v_payment.proof_path is null then
    raise exception 'no_proof' using errcode = 'P0001';
  end if;
  if p_expected_proof_path is not null and p_expected_proof_path <> v_payment.proof_path then
    raise exception 'proof_changed' using errcode = 'P0001';
  end if;
  -- The proof must live in this order's own folder (blocks cross-order proof reuse).
  if not starts_with(v_payment.proof_path, v_order.id::text || '/') then
    raise exception 'invalid_proof_path' using errcode = 'P0001';
  end if;

  v_order_status := v_order.status;

  if p_approve then
    update public.payments
       set status = 'paid', verified_by = p_actor, verified_at = now(), reject_reason = null
     where id = p_payment_id;

    insert into public.audit_log (actor, action, target_id, meta)
    values (p_actor, 'payment.approved', p_payment_id::text,
            jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id, 'amount', v_payment.amount));

    insert into public.automation_events (order_id, event_type, payload)
    values (v_order.id, 'payment.verified',
            jsonb_build_object('public_id', v_order.public_id, 'amount', v_payment.amount, 'method', v_payment.method));

    -- A verified prepayment confirms a new order automatically.
    if v_order.status = 'new' then
      perform public._apply_order_transition(
        v_order.id, 'confirmed', p_actor, 'new', 'payment.approved', null, null, 'payment_review'
      );
      v_order_status := 'confirmed';
    end if;

    return jsonb_build_object(
      'payment_id', p_payment_id,
      'order_id', v_order.id,
      'payment_status', 'paid',
      'order_status', v_order_status
    );
  end if;

  if v_reason is null or length(v_reason) < 3 then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;

  update public.payments
     set status = 'failed', verified_by = p_actor, verified_at = now(), reject_reason = v_reason
   where id = p_payment_id;

  insert into public.audit_log (actor, action, target_id, meta)
  values (p_actor, 'payment.rejected', p_payment_id::text,
          jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id, 'reason', v_reason));

  insert into public.automation_events (order_id, event_type, payload)
  values (v_order.id, 'payment.rejected',
          jsonb_build_object('public_id', v_order.public_id, 'reason', v_reason));

  return jsonb_build_object(
    'payment_id', p_payment_id,
    'order_id', v_order.id,
    'payment_status', 'failed',
    'order_status', v_order_status
  );
end;
$$;

revoke all on function public.admin_review_payment(uuid, boolean, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_review_payment(uuid, boolean, uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 6. Chargily webhook: atomic + idempotent (replaces the non-atomic route logic)
--    - event row and all effects commit together or not at all
--    - amount mismatch raises 'amount_mismatch' (whole transaction rolls back)
--    - a paid event for an already closed order is recorded and flagged for refund
-- ---------------------------------------------------------------------------
create or replace function public.process_chargily_event(
  p_event_id text,
  p_event_type text,
  p_order_id uuid,
  p_amount int,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted int;
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
begin
  if p_event_id is null or length(trim(p_event_id)) = 0 then
    raise exception 'invalid_event' using errcode = 'P0001';
  end if;

  if p_order_id is not null then
    select * into v_order from public.orders where id = p_order_id for update;
    if not found then
      raise exception 'order_not_found' using errcode = 'P0002';
    end if;
  end if;

  insert into public.chargily_events (event_id, order_id, payload)
  values (p_event_id, p_order_id, coalesce(p_payload, '{}'::jsonb))
  on conflict (event_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    return jsonb_build_object('duplicate', true, 'processed', false);
  end if;

  if p_order_id is null or p_event_type not in ('checkout.paid', 'payment.succeeded') then
    return jsonb_build_object('duplicate', false, 'processed', false);
  end if;

  select * into v_payment
  from public.payments
  where order_id = p_order_id and method = 'chargily'
  order by created_at desc, id desc
  limit 1
  for update;
  if not found then
    raise exception 'payment_not_found' using errcode = 'P0002';
  end if;

  if p_amount is not null and p_amount <> v_payment.amount then
    raise exception 'amount_mismatch' using errcode = 'P0001';
  end if;

  if v_payment.status = 'paid' then
    return jsonb_build_object('duplicate', false, 'processed', false, 'already_paid', true);
  end if;

  update public.payments
     set status = 'paid', external_ref = p_event_id, verified_at = now()
   where id = v_payment.id;

  insert into public.audit_log (actor, action, target_id, meta)
  values (null, 'payment.chargily_paid', v_payment.id::text,
          jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id,
                             'event_id', p_event_id, 'order_status', v_order.status));

  insert into public.automation_events (order_id, event_type, payload)
  values (v_order.id, 'payment.chargily_paid',
          jsonb_build_object('public_id', v_order.public_id, 'amount', v_payment.amount, 'event_id', p_event_id));

  if v_order.status = 'new' then
    perform public._apply_order_transition(
      v_order.id, 'confirmed', null, 'new', 'chargily.paid', null, null, 'chargily'
    );
  elsif v_order.status in ('cancelled', 'returned') then
    insert into public.audit_log (actor, action, target_id, meta)
    values (null, 'payment.paid_on_closed_order', v_order.id::text,
            jsonb_build_object('public_id', v_order.public_id, 'order_status', v_order.status,
                               'event_id', p_event_id, 'refund_required', true));
  end if;

  return jsonb_build_object('duplicate', false, 'processed', true, 'order_id', v_order.id);
end;
$$;

revoke all on function public.process_chargily_event(text, text, uuid, int, jsonb) from public, anon, authenticated;
grant execute on function public.process_chargily_event(text, text, uuid, int, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- 7. Dashboard metrics. "Today" is the Africa/Algiers calendar day, not UTC.
--    booked   = total of non-cancelled orders CREATED in the window
--    realized = total of orders DELIVERED in the window
-- ---------------------------------------------------------------------------
create or replace function public.admin_dashboard_metrics(
  p_tz text default 'Africa/Algiers',
  p_low_stock int default 3
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_day_start timestamptz := date_trunc('day', now() at time zone p_tz) at time zone p_tz;
  v_30d_start timestamptz;
begin
  v_30d_start := v_day_start - interval '29 days';

  return jsonb_build_object(
    'generated_at', now(),
    'day_start', v_day_start,
    'low_stock_threshold', p_low_stock,

    'orders_today', (select count(*) from public.orders where created_at >= v_day_start),
    'booked_today', (select coalesce(sum(total), 0) from public.orders
                      where created_at >= v_day_start and status <> 'cancelled'),
    'realized_today', (select coalesce(sum(total), 0) from public.orders
                        where status = 'delivered' and delivered_at >= v_day_start),

    'orders_30d', (select count(*) from public.orders where created_at >= v_30d_start),
    'booked_30d', (select coalesce(sum(total), 0) from public.orders
                    where created_at >= v_30d_start and status <> 'cancelled'),
    'realized_30d', (select coalesce(sum(total), 0) from public.orders
                      where status = 'delivered' and delivered_at >= v_30d_start),

    'pending_confirmations', (select count(*) from public.orders where status = 'new'),
    'proofs_to_verify', (select count(*) from public.payments
                          where method = 'manual_baridimob'
                            and status = 'awaiting_verification'
                            and proof_path is not null),
    'awaiting_proof', (select count(*) from public.payments
                        where method = 'manual_baridimob'
                          and status = 'awaiting_verification'
                          and proof_path is null),

    'orders_by_status', (
      select coalesce(jsonb_object_agg(s.status::text, s.c), '{}'::jsonb)
      from (select status, count(*) as c from public.orders group by status) s
    ),

    'low_stock_count', (
      select count(*)
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
      where p.is_active and pv.stock <= p_low_stock
    ),
    'low_stock_items', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'variant_id', x.id,
            'sku', x.sku,
            'product_name', x.name_fr,
            'size', x.size,
            'color', x.color_name_fr,
            'stock', x.stock
          )
          order by x.stock, x.name_fr, x.size
        ),
        '[]'::jsonb
      )
      from (
        select pv.id, pv.sku, p.name_fr, pv.size, pv.color_name_fr, pv.stock
        from public.product_variants pv
        join public.products p on p.id = pv.product_id
        where p.is_active and pv.stock <= p_low_stock
        order by pv.stock asc, p.name_fr, pv.size
        limit 10
      ) x
    )
  );
end;
$$;

revoke all on function public.admin_dashboard_metrics(text, int) from public, anon, authenticated;
grant execute on function public.admin_dashboard_metrics(text, int) to service_role;

begin;
select plan(72);

-- ---------------------------------------------------------------------------
-- Fixtures (created as the test runner, BEFORE any role switch)
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
 ('aaaaaaaa-1111-4111-8111-111111111111','00000000-0000-0000-0000-000000000000','authenticated','authenticated','admin7@test.local',now(),'{}','{}',now(),now()),
 ('cccccccc-2222-4222-8222-222222222222','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cust7@test.local',now(),'{}','{}',now(),now());
update public.profiles set role = 'admin' where id = 'aaaaaaaa-1111-4111-8111-111111111111';

create temp table fx (k text primary key, v text);
grant all on fx to public;
insert into fx values
  ('admin', 'aaaaaaaa-1111-4111-8111-111111111111'),
  ('customer', 'cccccccc-2222-4222-8222-222222222222'),
  ('variant', (select id::text from public.product_variants order by id limit 1));
update public.product_variants set stock = 10 where id = (select v::uuid from fx where k = 'variant');

-- Fixture helper: builds an order the way create_order_atomic would (reserving stock),
-- but with direct inserts so these tests do not depend on that RPC.
create function pg_temp.mk_order(p_key text, p_method text, p_qty int) returns uuid language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
  v_variant uuid := (select v::uuid from fx where k = 'variant');
  v_price int;
  v_pay_status public.payment_status :=
    (case p_method when 'manual_baridimob' then 'awaiting_verification' else 'pending' end)::public.payment_status;
begin
  select coalesce(p.sale_price, p.price) into v_price
    from public.product_variants pv join public.products p on p.id = pv.product_id
   where pv.id = v_variant;
  insert into public.orders (id, public_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar,
                             commune, address, delivery_type, subtotal, shipping, total, status, idempotency_key)
  values (v_id, 'RS-T7-' || upper(substr(md5(p_key), 1, 8)), 'Test Client', '0555123456', 16, 'Alger', 'الجزائر',
          'Commune', 'Adresse de test', 'home', v_price * p_qty, 400, v_price * p_qty + 400, 'new', p_key);
  insert into public.order_items (order_id, product_id, variant_id, product_name_fr, product_name_ar, size,
                                  color_name_fr, color_name_ar, unit_price, quantity, line_total)
  select v_id, pv.product_id, pv.id, 'Produit', 'منتج', pv.size, pv.color_name_fr, pv.color_name_ar,
         v_price, p_qty, v_price * p_qty
    from public.product_variants pv where pv.id = v_variant;
  insert into public.payments (order_id, method, status, amount)
  values (v_id, p_method, v_pay_status, v_price * p_qty + 400);
  insert into public.order_status_history (order_id, from_status, to_status, note) values (v_id, null, 'new', 'order.created');
  update public.product_variants set stock = stock - p_qty where id = v_variant;
  return v_id;
end $$;
create function pg_temp.stock() returns int language sql as $$
  select stock from public.product_variants where id = (select v::uuid from fx where k = 'variant')
$$;
create function pg_temp.admin() returns uuid language sql as $$ select v::uuid from fx where k = 'admin' $$;
create function pg_temp.customer() returns uuid language sql as $$ select v::uuid from fx where k = 'customer' $$;

-- ---------------------------------------------------------------------------
-- 1. Transition matrix (11)
-- ---------------------------------------------------------------------------
select is(public.order_transition_allowed('new','confirmed'), true,  'new -> confirmed allowed');
select is(public.order_transition_allowed('new','cancelled'), true,  'new -> cancelled allowed');
select is(public.order_transition_allowed('new','shipped'), false,   'new -> shipped rejected');
select is(public.order_transition_allowed('confirmed','shipped'), true, 'confirmed -> shipped allowed');
select is(public.order_transition_allowed('confirmed','delivered'), false, 'confirmed -> delivered rejected');
select is(public.order_transition_allowed('shipped','delivered'), true, 'shipped -> delivered allowed');
select is(public.order_transition_allowed('shipped','returned'), true,  'shipped -> returned allowed');
select is(public.order_transition_allowed('delivered','returned'), false, 'delivered is terminal');
select is(public.order_transition_allowed('cancelled','new'), false,    'cancelled is terminal');
select is(public.order_transition_allowed('returned','shipped'), false, 'returned is terminal');
select is(public.order_transition_allowed('new','new'), false,          'same-status transition rejected');

-- ---------------------------------------------------------------------------
-- 2. Privileges: API roles cannot call the entry points (5)
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select public.admin_transition_order(gen_random_uuid(), 'confirmed', gen_random_uuid()) $$,
  '42501', 'permission denied for function admin_transition_order', 'anon cannot transition orders');
select throws_ok($$ select public.process_chargily_event('e', 'checkout.paid', null, null, '{}') $$,
  '42501', 'permission denied for function process_chargily_event', 'anon cannot process chargily events');
reset role;

set local role authenticated;
select throws_ok($$ select public.admin_review_payment(gen_random_uuid(), true, gen_random_uuid(), null, null) $$,
  '42501', 'permission denied for function admin_review_payment', 'authenticated cannot review payments');
select throws_ok($$ select public.admin_dashboard_metrics() $$,
  '42501', 'permission denied for function admin_dashboard_metrics', 'authenticated cannot read metrics');
reset role;

set local role service_role;
select throws_ok($$ select public._apply_order_transition(gen_random_uuid(), 'confirmed', null, null, null, null, null, 'x') $$,
  '42501', 'permission denied for function _apply_order_transition', 'even service_role cannot call the internal worker');
reset role;

-- ---------------------------------------------------------------------------
-- 3. Actor authorization inside the RPC (2)
-- ---------------------------------------------------------------------------
select throws_ok(
  format($$ select public.admin_transition_order(%L, 'confirmed', %L) $$, pg_temp.mk_order('t-auth', 'cod', 1), pg_temp.customer()),
  '42501', 'forbidden', 'a non-admin actor is rejected');
select throws_ok(
  $$ select public.admin_transition_order(gen_random_uuid(), 'confirmed', null) $$,
  '42501', 'forbidden', 'a null actor is rejected');

-- ---------------------------------------------------------------------------
-- 4. COD happy path: new -> confirmed -> shipped -> delivered (15)
-- ---------------------------------------------------------------------------
update public.product_variants set stock = 10 where id = (select v::uuid from fx where k = 'variant');
insert into fx values ('cod1', pg_temp.mk_order('t-cod-1', 'cod', 2)::text);
select is(pg_temp.stock(), 8, 'creating a 2-unit order reserved the stock (10 -> 8)');

select is(
  (public.admin_transition_order((select v::uuid from fx where k = 'cod1'), 'confirmed', pg_temp.admin(), 'new') ->> 'to'),
  'confirmed', 'admin confirms a COD order');
select throws_ok(
  format($$ select public.admin_transition_order(%L, 'cancelled', %L, 'new') $$, (select v from fx where k = 'cod1'), pg_temp.admin()),
  'P0001', 'stale_status', 'a stale UI (expected new, actually confirmed) is rejected');
select throws_ok(
  format($$ select public.admin_transition_order(%L, 'delivered', %L, 'confirmed') $$, (select v from fx where k = 'cod1'), pg_temp.admin()),
  'P0001', 'illegal_transition', 'confirmed -> delivered is illegal');
select lives_ok(
  format($$ select public.admin_transition_order(%L, 'shipped', %L, 'confirmed', null, 'Yalidine', 'YAL-123') $$, (select v from fx where k = 'cod1'), pg_temp.admin()),
  'admin ships with carrier + tracking');
select is((select carrier || '/' || tracking_number from public.orders where id = (select v::uuid from fx where k = 'cod1')),
  'Yalidine/YAL-123', 'carrier and tracking number were stored');
select isnt((select shipped_at from public.orders where id = (select v::uuid from fx where k = 'cod1')), null, 'shipped_at was set');
select is((select status::text from public.payments where order_id = (select v::uuid from fx where k = 'cod1')),
  'pending', 'COD payment stays pending while shipped');
select lives_ok(
  format($$ select public.admin_transition_order(%L, 'delivered', %L, 'shipped') $$, (select v from fx where k = 'cod1'), pg_temp.admin()),
  'admin marks the order delivered');
select is((select status::text from public.orders where id = (select v::uuid from fx where k = 'cod1')), 'delivered', 'order is delivered');
select isnt((select delivered_at from public.orders where id = (select v::uuid from fx where k = 'cod1')), null, 'delivered_at was set');
select is((select status::text || '/' || (verified_by = pg_temp.admin())::text from public.payments where order_id = (select v::uuid from fx where k = 'cod1')),
  'paid/true', 'delivery settles the COD payment and records who did it');
select is((select count(*)::int from public.order_status_history where order_id = (select v::uuid from fx where k = 'cod1')),
  4, 'history has creation + 3 transitions');
select is((select count(*)::int from public.order_status_history where order_id = (select v::uuid from fx where k = 'cod1') and changed_by = pg_temp.admin()),
  3, 'the 3 transitions are attributed to the admin');
select is((select count(*)::int from public.audit_log where action = 'order.status_changed' and target_id = (select v from fx where k = 'cod1')),
  3, 'each transition wrote an audit_log row');
select throws_ok(
  format($$ select public.admin_transition_order(%L, 'returned', %L) $$, (select v from fx where k = 'cod1'), pg_temp.admin()),
  'P0001', 'illegal_transition', 'delivered is terminal');

-- ---------------------------------------------------------------------------
-- 5. Cancel and return restock the variant (8)
-- ---------------------------------------------------------------------------
update public.product_variants set stock = 10 where id = (select v::uuid from fx where k = 'variant');
insert into fx values ('cod2', pg_temp.mk_order('t-cod-2', 'cod', 3)::text);
select is(pg_temp.stock(), 7, 'creating a 3-unit order reserved the stock');
select lives_ok(
  format($$ select public.admin_transition_order(%L, 'cancelled', %L, 'new') $$, (select v from fx where k = 'cod2'), pg_temp.admin()),
  'admin cancels a new order');
select is(pg_temp.stock(), 10, 'cancelling restocked the variant');
select is((select status::text from public.payments where order_id = (select v::uuid from fx where k = 'cod2')),
  'failed', 'cancelling fails the pending payment');
select throws_ok(
  format($$ select public.admin_transition_order(%L, 'cancelled', %L) $$, (select v from fx where k = 'cod2'), pg_temp.admin()),
  'P0001', 'illegal_transition', 'a second cancel cannot restock twice');
select is(pg_temp.stock(), 10, 'stock is unchanged after the rejected second cancel');

insert into fx values ('cod3', pg_temp.mk_order('t-cod-3', 'cod', 1)::text);
select lives_ok(format($$ select public.admin_transition_order(%L, 'confirmed', %L) $$, (select v from fx where k = 'cod3'), pg_temp.admin()), 'cod3 is confirmed');
select lives_ok(format($$ select public.admin_transition_order(%L, 'shipped', %L) $$, (select v from fx where k = 'cod3'), pg_temp.admin()), 'cod3 is shipped');
select is((public.admin_transition_order((select v::uuid from fx where k = 'cod3'), 'returned', pg_temp.admin()) ->> 'refund_required'),
  'false', 'returning an unpaid COD order needs no refund');
select is(pg_temp.stock(), 10, 'returning restocked the variant');

-- ---------------------------------------------------------------------------
-- 6. BaridiMob review (11)
-- ---------------------------------------------------------------------------
insert into fx values ('bm1', pg_temp.mk_order('t-bm-1', 'manual_baridimob', 1)::text);
insert into fx values ('bm1pay', (select id::text from public.payments where order_id = (select v::uuid from fx where k = 'bm1')));
select throws_ok(
  format($$ select public.admin_transition_order(%L, 'confirmed', %L) $$, (select v from fx where k = 'bm1'), pg_temp.admin()),
  'P0001', 'payment_not_verified', 'a BaridiMob order cannot be confirmed before the proof is approved');
select throws_ok(
  format($$ select public.admin_review_payment(%L, true, %L) $$, (select v from fx where k = 'bm1pay'), pg_temp.admin()),
  'P0001', 'no_proof', 'reviewing without an uploaded proof is rejected');

update public.payments set proof_path = gen_random_uuid()::text || '/other-order.png' where id = (select v::uuid from fx where k = 'bm1pay');
select throws_ok(
  format($$ select public.admin_review_payment(%L, true, %L) $$, (select v from fx where k = 'bm1pay'), pg_temp.admin()),
  'P0001', 'invalid_proof_path', 'a proof stored in another order''s folder is rejected');

update public.payments set proof_path = (select v from fx where k = 'bm1') || '/proof.png' where id = (select v::uuid from fx where k = 'bm1pay');
select throws_ok(
  format($$ select public.admin_review_payment(%L, false, %L) $$, (select v from fx where k = 'bm1pay'), pg_temp.admin()),
  'P0001', 'reason_required', 'rejecting needs a reason');
select is(
  (public.admin_review_payment((select v::uuid from fx where k = 'bm1pay'), false, pg_temp.admin(), 'Montant illisible') ->> 'payment_status'),
  'failed', 'rejecting marks the payment failed');
select is((select reject_reason from public.payments where id = (select v::uuid from fx where k = 'bm1pay')),
  'Montant illisible', 'the reject reason is stored');
select throws_ok(
  format($$ select public.admin_review_payment(%L, true, %L) $$, (select v from fx where k = 'bm1pay'), pg_temp.admin()),
  'P0001', 'not_reviewable', 'a rejected payment is no longer reviewable');

-- the customer uploads a new proof: the application flips it back to awaiting_verification
update public.payments set status = 'awaiting_verification', proof_path = (select v from fx where k = 'bm1') || '/proof2.png'
 where id = (select v::uuid from fx where k = 'bm1pay');
select throws_ok(
  format($$ select public.admin_review_payment(%L, true, %L, null, %L) $$,
         (select v from fx where k = 'bm1pay'), pg_temp.admin(), (select v from fx where k = 'bm1') || '/proof.png'),
  'P0001', 'proof_changed', 'approving a proof that was replaced after the admin opened it is refused');
select is(
  (public.admin_review_payment((select v::uuid from fx where k = 'bm1pay'), true, pg_temp.admin(), null,
     (select v from fx where k = 'bm1') || '/proof2.png') ->> 'order_status'),
  'confirmed', 'approving the proof the admin actually saw confirms the new order');
select is((select status::text || '/' || (verified_by = pg_temp.admin())::text from public.payments where id = (select v::uuid from fx where k = 'bm1pay')),
  'paid/true', 'approved payment is paid and attributed to the admin');
select throws_ok(
  format($$ select public.admin_review_payment(%L, true, %L) $$, (select v from fx where k = 'bm1pay'), pg_temp.admin()),
  'P0001', 'not_reviewable', 'an approved payment cannot be approved twice');
select throws_ok(
  format($$ select public.admin_review_payment(%L, true, %L) $$,
         (select id::text from public.payments where order_id = (select v::uuid from fx where k = 'cod1')), pg_temp.admin()),
  'P0001', 'not_reviewable', 'COD payments are not reviewable');

-- ---------------------------------------------------------------------------
-- 7. Chargily event processing (9)
-- ---------------------------------------------------------------------------
insert into fx values ('ch1', pg_temp.mk_order('t-ch-1', 'chargily', 1)::text);
select throws_ok(
  format($$ select public.process_chargily_event('evt-ch-1', 'checkout.paid', %L, 1, '{}') $$, (select v from fx where k = 'ch1')),
  'P0001', 'amount_mismatch', 'an amount mismatch aborts processing');
select is((select count(*)::int from public.chargily_events where event_id = 'evt-ch-1'), 0, 'a rejected event is not recorded (can be retried)');
select is(
  (public.process_chargily_event('evt-ch-1', 'checkout.paid', (select v::uuid from fx where k = 'ch1'),
     (select amount from public.payments where order_id = (select v::uuid from fx where k = 'ch1')), '{}'::jsonb) ->> 'processed'),
  'true', 'a valid paid event is processed');
select is((select status::text || '/' || external_ref from public.payments where order_id = (select v::uuid from fx where k = 'ch1')),
  'paid/evt-ch-1', 'payment is paid with the event id as external_ref');
select is((select status::text from public.orders where id = (select v::uuid from fx where k = 'ch1')), 'confirmed', 'the order was confirmed through the transition worker');
select is((select count(*)::int from public.order_status_history where order_id = (select v::uuid from fx where k = 'ch1') and note = 'chargily.paid'),
  1, 'the confirmation is in order_status_history');
select is(
  (public.process_chargily_event('evt-ch-1', 'checkout.paid', (select v::uuid from fx where k = 'ch1'), null, '{}'::jsonb) ->> 'duplicate'),
  'true', 'replaying the same event id is a no-op');

insert into fx values ('ch2', pg_temp.mk_order('t-ch-2', 'chargily', 1)::text);
select lives_ok(format($$ select public.admin_transition_order(%L, 'cancelled', %L) $$, (select v from fx where k = 'ch2'), pg_temp.admin()), 'ch2 is cancelled before its payment event arrives');
select lives_ok(format($$ select public.process_chargily_event('evt-ch-2', 'checkout.paid', %L, null, '{}') $$, (select v from fx where k = 'ch2')), 'a late paid event for a cancelled order is still recorded');
select is((select count(*)::int from public.audit_log where action = 'payment.paid_on_closed_order' and target_id = (select v from fx where k = 'ch2')),
  1, 'a payment arriving on a cancelled order is flagged for refund');
select is((select status::text from public.orders where id = (select v::uuid from fx where k = 'ch2')), 'cancelled', 'and the order stays cancelled');

-- ---------------------------------------------------------------------------
-- 8. Dashboard metrics (5)
-- ---------------------------------------------------------------------------
update public.product_variants set stock = 1 where id = (select v::uuid from fx where k = 'variant');
select is((public.admin_dashboard_metrics() ->> 'orders_today')::int,
  (select count(*)::int from public.orders where created_at >= date_trunc('day', now() at time zone 'Africa/Algiers') at time zone 'Africa/Algiers'),
  'orders_today counts the Africa/Algiers calendar day');
select is((public.admin_dashboard_metrics() ->> 'booked_today')::bigint,
  (select coalesce(sum(total), 0)::bigint from public.orders
    where created_at >= date_trunc('day', now() at time zone 'Africa/Algiers') at time zone 'Africa/Algiers' and status <> 'cancelled'),
  'booked_today excludes cancelled orders');
select is((public.admin_dashboard_metrics() ->> 'realized_today')::bigint,
  (select coalesce(sum(total), 0)::bigint from public.orders
    where status = 'delivered' and delivered_at >= date_trunc('day', now() at time zone 'Africa/Algiers') at time zone 'Africa/Algiers'),
  'realized_today only counts delivered orders');
select is((public.admin_dashboard_metrics() ->> 'pending_confirmations')::int,
  (select count(*)::int from public.orders where status = 'new'), 'pending_confirmations counts new orders');
select ok((public.admin_dashboard_metrics() ->> 'low_stock_count')::int >= 1
  and jsonb_array_length(public.admin_dashboard_metrics() -> 'low_stock_items') between 1 and 10,
  'low stock lists the variant we dropped to 1 unit (max 10 rows)');

select * from finish();
rollback;

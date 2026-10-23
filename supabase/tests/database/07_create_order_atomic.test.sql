begin;
select plan(14);

-- Regression test for 0020: create_order_atomic() must work against a real database
-- (0018 failed with "column status is of type payment_status but expression is of type text"),
-- and the orders it creates must flow through the Step 7 admin RPCs.

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
 ('aaaaaaaa-7777-4777-8777-777777777777','00000000-0000-0000-0000-000000000000','authenticated','authenticated','admin07@test.local',now(),'{}','{}',now(),now());
update public.profiles set role = 'admin' where id = 'aaaaaaaa-7777-4777-8777-777777777777';

create temp table fx (k text primary key, v text);
grant all on fx to public;
insert into fx values ('variant', (select id::text from public.product_variants order by id limit 1));
update public.product_variants set stock = 10 where id = (select v::uuid from fx where k = 'variant');

create function pg_temp.items(p_qty int) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('variant_id', (select v from fx where k = 'variant'), 'quantity', p_qty))
$$;
create function pg_temp.stock() returns int language sql as $$
  select stock from public.product_variants where id = (select v::uuid from fx where k = 'variant')
$$;

insert into fx values ('cod', (public.create_order_atomic('Amina Benali', '0555123456', 16, 'Alger Centre', '12 Rue Didouche Mourad', 'home', null, pg_temp.items(2), 'cod', 'idem-07-cod', null) ->> 'order_id'));
select is(pg_temp.stock(), 8, 'a COD order reserves its stock');
select is((select status::text from public.payments where order_id = (select v::uuid from fx where k = 'cod')),
  'pending', 'COD payment starts pending');
select is((select count(*)::int from public.order_status_history where order_id = (select v::uuid from fx where k = 'cod') and note = 'order.created'),
  1, 'creation is recorded in order_status_history');

select is((public.create_order_atomic('Amina Benali', '0555123456', 16, 'Alger Centre', '12 Rue Didouche Mourad', 'home', null, pg_temp.items(2), 'cod', 'idem-07-cod', null) ->> 'duplicate'),
  'true', 'replaying the idempotency key returns the same order');
select is(pg_temp.stock(), 8, 'and does not reserve stock twice');

-- (created in their own statements: a row written by a function inside a query is not visible to that same query)
insert into fx values ('bm', (public.create_order_atomic('Sofiane H', '0661123456', 31, 'Oran', '3 Rue Y', 'desk', null, pg_temp.items(1), 'manual_baridimob', 'idem-07-bm', null) ->> 'order_id'));
insert into fx values ('ch', (public.create_order_atomic('Lamia C', '0770123456', 25, 'Constantine', '5 Rue Z', 'home', null, pg_temp.items(1), 'chargily', 'idem-07-ch', null) ->> 'order_id'));
select is((select status::text from public.payments where order_id = (select v::uuid from fx where k = 'bm')),
  'awaiting_verification', 'BaridiMob payment starts awaiting_verification');
select is((select status::text from public.payments where order_id = (select v::uuid from fx where k = 'ch')),
  'pending', 'Chargily payment starts pending');

select throws_ok($$ select public.create_order_atomic('X', '0555123456', 16, 'c', 'a', 'home', null,
  (select jsonb_build_array(jsonb_build_object('variant_id', v, 'quantity', 9)) from fx where k = 'variant'), 'cod', 'idem-07-oos', null) $$,
  'P0001', 'insufficient_stock', 'ordering more than the stock fails');
select throws_ok($$ select public.create_order_atomic('X', '0555123456', 999, 'c', 'a', 'home', null,
  (select jsonb_build_array(jsonb_build_object('variant_id', v, 'quantity', 1)) from fx where k = 'variant'), 'cod', 'idem-07-w', null) $$,
  'P0002', 'unknown_wilaya', 'an unknown wilaya fails closed');
select throws_ok($$ select public.create_order_atomic('X', '0555123456', 16, 'c', 'a', 'home', null,
  (select jsonb_build_array(jsonb_build_object('variant_id', v, 'quantity', 1)) from fx where k = 'variant'), 'cod', 'idem-07-hp', 'bot') $$,
  'P0001', 'honeypot', 'a filled honeypot is rejected');

-- End to end: an RPC-created order flows through the Step 7 admin functions.
select is((public.admin_transition_order((select v::uuid from fx where k = 'cod'), 'confirmed', 'aaaaaaaa-7777-4777-8777-777777777777', 'new') ->> 'to'),
  'confirmed', 'admin confirms an order created by create_order_atomic');
select is(pg_temp.stock(), 6, 'stock is still reserved after confirmation (3 orders of 2, 1, 1 units were created: 10-2-1-1 = 6)');
select lives_ok(format($$ select public.admin_transition_order(%L, 'cancelled', 'aaaaaaaa-7777-4777-8777-777777777777', 'confirmed') $$, (select v from fx where k = 'cod')),
  'admin cancels it');
select is(pg_temp.stock(), 8, 'cancelling returns exactly the 2 reserved units');

select * from finish();
rollback;

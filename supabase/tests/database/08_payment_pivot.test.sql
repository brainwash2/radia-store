begin;
select plan(24);
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values ('aaaaaaaa-8888-4888-8888-888888888888','00000000-0000-0000-0000-000000000000','authenticated','authenticated','admin08@test.local',now(),'{}','{}',now(),now());
update public.profiles set role = 'admin' where id = 'aaaaaaaa-8888-4888-8888-888888888888';
create temp table fx (k text primary key, v text);
grant all on fx to public;
insert into fx values ('variant', (select id::text from public.product_variants order by id limit 1));
update public.product_variants set stock = 20 where id = (select v::uuid from fx where k = 'variant');
create function pg_temp.items(p_qty int) returns jsonb language sql as $$ select jsonb_build_array(jsonb_build_object('variant_id', (select v from fx where k = 'variant'), 'quantity', p_qty)) $$;
create function pg_temp.stock() returns int language sql as $$ select stock from public.product_variants where id = (select v::uuid from fx where k = 'variant') $$;

insert into fx values ('wa', (public.create_order_atomic('Amina Test', '0555123456', 16, 'Alger', '12 Rue de Test, Alger', 'home', null, pg_temp.items(1), 'whatsapp', 'idem-08-wa', null) ->> 'order_id'));
select is((select method || '/' || status::text from public.payments where order_id = (select v::uuid from fx where k = 'wa')), 'whatsapp/pending', 'a WhatsApp order starts with a pending whatsapp payment');
select throws_ok($$ select public.create_order_atomic('A B', '0555123456', 16, 'c', 'a long address', 'home', null, pg_temp.items(1), 'manual_baridimob', 'idem-08-x', null) $$, 'P0001', 'invalid_payment_method', 'manual_baridimob is rejected by the RPC');
select is((public.create_order_atomic('Amina Test', '0555123456', 16, 'Alger', '12 Rue de Test, Alger', 'home', null, pg_temp.items(1), 'whatsapp', 'idem-08-wa', null) ->> 'duplicate'), 'true', 'replaying the idempotency key returns the same order');
select throws_ok($$ select public.create_order_atomic('Amina Test', '0666000000', 16, 'Alger', '12 Rue de Test, Alger', 'home', null, pg_temp.items(1), 'whatsapp', 'idem-08-wa', null) $$, 'P0001', 'idempotency_conflict', 'a replay from another phone is refused');
select ok((public.create_order_atomic('Amina Test', '0555123456', 16, 'Alger', '12 Rue de Test, Alger', 'home', null, pg_temp.items(1), 'whatsapp', 'idem-08-wa', null) ->> 'total') is not null, 'the replay result carries the total');
select throws_ok($$ insert into public.payments (order_id, method, status, amount) values ((select v::uuid from fx where k = 'wa'), 'manual_baridimob', 'pending', 1) $$, '23514', 'new row for relation "payments" violates check constraint "payments_method_check"', 'the constraint refuses manual_baridimob');

insert into fx values ('ch', (public.create_order_atomic('Sofiane Test', '0661123456', 31, 'Oran', '3 Rue de Test, Oran', 'home', null, pg_temp.items(1), 'chargily', 'idem-08-ch', null) ->> 'order_id'));
select is((public.attach_chargily_checkout((select v::uuid from fx where k = 'ch'), 'chk-08-1') ->> 'ok'), 'true', 'attach binds a checkout id');
select throws_ok(format($$ select public.process_chargily_event('evt-08-bad', 'checkout.paid', %L, %s, '{}'::jsonb, 'chk-OTHER') $$, (select v from fx where k = 'ch'), (select amount from public.payments where order_id = (select v::uuid from fx where k = 'ch'))), 'P0001', 'checkout_mismatch', 'a paid event for a different checkout is refused');
select is((public.process_chargily_event('evt-08-fail', 'checkout.failed', (select v::uuid from fx where k = 'ch'), null, '{}'::jsonb, 'chk-08-1') ->> 'processed'), 'true', 'a failed event is processed');
select is((select status::text from public.payments where order_id = (select v::uuid from fx where k = 'ch')), 'failed', 'the payment is marked failed');
select is((select status::text from public.orders where id = (select v::uuid from fx where k = 'ch')), 'new', 'the order stays new (retry possible)');
select lives_ok(format($$ select public.attach_chargily_checkout(%L, 'chk-08-2') $$, (select v from fx where k = 'ch')), 'a retry attaches a new checkout');
select is((select status::text || '/' || external_ref from public.payments where order_id = (select v::uuid from fx where k = 'ch')), 'pending/chk-08-2', 'the payment is pending again on the new checkout');
select is((public.process_chargily_event('evt-08-paid', 'checkout.paid', (select v::uuid from fx where k = 'ch'), (select amount from public.payments where order_id = (select v::uuid from fx where k = 'ch')), '{}'::jsonb, 'chk-08-2') ->> 'processed'), 'true', 'the matching paid event is processed');
select is((select status::text from public.orders where id = (select v::uuid from fx where k = 'ch')), 'confirmed', 'and confirms the order');

insert into fx values ('s0', pg_temp.stock()::text);
insert into fx values ('ch2', (public.create_order_atomic('Lamia Test', '0770123456', 25, 'Constantine', '5 Rue de Test', 'home', null, pg_temp.items(1), 'chargily', 'idem-08-ch2', null) ->> 'order_id'));
update public.orders set created_at = now() - interval '3 hours' where id in ((select v::uuid from fx where k = 'ch2'), (select v::uuid from fx where k = 'wa'));
select ok(public.expire_unpaid_online_orders(60) >= 1, 'the expiry job cancels stale unpaid online orders');
select is((select status::text from public.orders where id = (select v::uuid from fx where k = 'ch2')), 'cancelled', 'the stale Chargily order is cancelled');
select is(pg_temp.stock()::text, (select v from fx where k = 's0'), 'its stock was restored');
select is((select status::text from public.orders where id = (select v::uuid from fx where k = 'wa')), 'new', 'a stale WhatsApp order is not auto-cancelled');
select throws_ok(format($$ select public.attach_chargily_checkout(%L, 'chk-08-3') $$, (select v from fx where k = 'ch2')), 'P0001', 'order_closed', 'no checkout can be attached to a cancelled order');

set local role anon;
select throws_ok($$ select public.expire_unpaid_online_orders(60) $$, '42501', 'permission denied for function expire_unpaid_online_orders', 'anon cannot run the expiry job');
reset role;

select is((public.admin_transition_order((select v::uuid from fx where k = 'wa'), 'confirmed', 'aaaaaaaa-8888-4888-8888-888888888888', 'new') ->> 'to'), 'confirmed', 'admin confirms a WhatsApp order with no payment gate');
select lives_ok(format($$ select public.admin_transition_order(%L, 'shipped', 'aaaaaaaa-8888-4888-8888-888888888888', 'confirmed') $$, (select v from fx where k = 'wa')), 'it ships');
select lives_ok(format($$ select public.admin_transition_order(%L, 'delivered', 'aaaaaaaa-8888-4888-8888-888888888888', 'shipped') $$, (select v from fx where k = 'wa')), 'it is delivered');
select is((select status::text from public.payments where order_id = (select v::uuid from fx where k = 'wa')), 'paid', 'delivery settles the WhatsApp payment');

select * from finish();
rollback;

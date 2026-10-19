begin;
select plan(11);
-- fixtures are created as the test runner (postgres) BEFORE switching role
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-000000000000','authenticated','authenticated','admin@test.local',now(),'{}','{}',now(),now()),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-000000000000','authenticated','authenticated','alice@test.local',now(),'{}','{}',now(),now()),
 ('33333333-3333-3333-3333-333333333333','00000000-0000-0000-0000-000000000000','authenticated','authenticated','bob@test.local',now(),'{}','{}',now(),now());
update public.profiles set role = 'admin' where id = '11111111-1111-1111-1111-111111111111';
insert into public.orders (public_id, customer_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address, delivery_type, subtotal, shipping, total) values
 ('RS-TEST-A','22222222-2222-2222-2222-222222222222','Alice','0555123456',16,'Alger','الجزائر','c','a','home',1000,400,1400),
 ('RS-TEST-B','33333333-3333-3333-3333-333333333333','Bob','0666123456',31,'Oran','وهران','c','a','home',2000,400,2400);
insert into public.order_status_history (order_id, from_status, to_status, note) select id, null, 'new', 'created' from public.orders where public_id like 'RS-TEST-%';
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*)::int from public.orders), 1, 'Alice sees exactly 1 order');
select is((select public_id from public.orders), 'RS-TEST-A', 'and it is her own order');
select is((select count(*)::int from public.orders where public_id = 'RS-TEST-B'), 0, 'Alice cannot see Bob''s order');
select is((select count(*)::int from public.order_status_history), 1, 'Alice sees only her own status history');
select throws_ok($$ insert into public.orders (public_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address, delivery_type, subtotal, shipping, total) values ('RS-TEST-HACK','H','0555123456',16,'A','A','A','A','home',0,0,0) $$, '42501', 'permission denied for table orders', 'customer cannot insert orders');
select throws_ok($$ update public.orders set status = 'shipped' where public_id = 'RS-TEST-A' $$, '42501', 'permission denied for table orders', 'customer cannot update orders');
select throws_ok($$ update public.profiles set role = 'admin' where id = '22222222-2222-2222-2222-222222222222' $$, '42501', 'permission denied for table profiles', 'customer cannot escalate role');
select lives_ok($$ update public.profiles set full_name = 'Alice Updated' where id = '22222222-2222-2222-2222-222222222222' $$, 'customer can update own full_name');
select is(public.is_admin(), false, 'customer is not admin');
select throws_ok($$ select public.decrement_stock_atomic(gen_random_uuid(), 1) $$, '42501', 'permission denied for function decrement_stock_atomic', 'customer cannot execute decrement_stock_atomic');
select throws_ok('select * from public.contact_messages limit 1', '42501', 'permission denied for table contact_messages', 'customer cannot read contact messages');

select * from finish();
rollback;

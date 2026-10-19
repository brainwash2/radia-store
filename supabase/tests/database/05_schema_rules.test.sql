begin;
select plan(6);

select is((select count(*)::int from public.wilayas where is_provisional), 11, 'exactly 11 provisional wilayas');
select has_column('public', 'orders', 'wilaya_name_fr', 'orders snapshot the wilaya name');
select lives_ok($$ insert into public.orders (public_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address, delivery_type, subtotal, shipping, total) values ('RS-TEST-P','P','0555123456',59,'Aflou','أفلو','c','a','home',100,700,800) $$, 'order can reference a provisional wilaya');
select lives_ok($$ update public.wilayas set code = 70 where code = 59 $$, 'a provisional code can be corrected even with orders attached');
select is((select wilaya_code from public.orders where public_id = 'RS-TEST-P'), 70, 'the order follows the corrected code (ON UPDATE CASCADE)');
select lives_ok($$ insert into public.payments (order_id, method, status, amount) select id, 'manual_baridimob', 'awaiting_verification', 800 from public.orders where public_id = 'RS-TEST-P' $$, 'payments accept manual_baridimob / awaiting_verification');

select * from finish();
rollback;

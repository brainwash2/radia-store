begin;
select plan(13);
set local role anon;

select is((select count(*)::int from public.wilayas where is_active), 69, 'anon sees 69 active wilayas');
select is((select count(*)::int from public.categories), 4, 'anon sees 4 categories');
select is((select count(*)::int from public.products), 16, 'anon sees 16 products');
select is((select count(*)::int from public.product_variants), 93, 'anon sees 93 variants');
select is((select count(*)::int from public.product_images), 48, 'anon sees 48 images');
select is((select count(*)::int from public.settings where is_public), 3, 'anon sees the 3 public settings');
select throws_ok('select * from public.orders limit 1', '42501', 'permission denied for table orders', 'anon cannot read orders');
select is(public.get_shipping_fee(16,'home'), 400, 'anon can call get_shipping_fee');
select is(public.is_admin(), false, 'anon is not admin');
select lives_ok('select * from public.active_products_summary', 'anon can read the catalog view');
select throws_ok($$ insert into public.contact_messages (name, email, message) values ('x','a@b.co','hi') $$, '42501', 'permission denied for table contact_messages', 'anon cannot insert contact messages directly');
select throws_ok($$ select public.decrement_stock_atomic(gen_random_uuid(), 1) $$, '42501', 'permission denied for function decrement_stock_atomic', 'anon cannot execute decrement_stock_atomic');
select throws_ok('select * from public.shipping_rates limit 1', '42501', 'permission denied for table shipping_rates', 'anon cannot read shipping_rates directly');

select * from finish();
rollback;

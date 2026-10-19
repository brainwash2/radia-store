begin;
select plan(10);

select is(public.get_shipping_fee(16,'home'), 400, 'base tier, home');
select is(public.get_shipping_fee(16,'desk'), 200, 'base tier, desk');
select is(public.get_shipping_fee(3,'home'), 700, 'high plateau tier, home');
select is(public.get_shipping_fee(1,'home'), 1000, 'south tier, home');
select throws_ok($$ select public.get_shipping_fee(999,'home') $$, 'P0002', 'unknown_wilaya', 'unknown wilaya fails closed');

update public.wilayas set is_active = false where code = 16;
select throws_ok($$ select public.get_shipping_fee(16,'home') $$, 'P0002', 'inactive_wilaya', 'inactive wilaya fails closed');

insert into public.wilayas (code, slug, name_fr, name_ar, is_active) values (998, 'test-no-rate', 'T', 'T', true);
select throws_ok($$ select public.get_shipping_fee(998,'home') $$, 'P0002', 'missing_shipping_rate', 'wilaya without a rate fails closed');

update public.product_variants set stock = 3 where id = (select id from public.product_variants order by id limit 1);
set local role service_role;
select is(public.decrement_stock_atomic((select id from public.product_variants order by id limit 1), 2), 1, 'service_role decrements stock and gets the new value');
select throws_ok($$ select public.decrement_stock_atomic((select id from public.product_variants order by id limit 1), 2) $$, 'P0001', 'insufficient_stock', 'cannot oversell');
select throws_ok($$ select public.decrement_stock_atomic((select id from public.product_variants order by id limit 1), 0) $$, 'P0001', 'invalid_quantity', 'zero quantity rejected');

select * from finish();
rollback;

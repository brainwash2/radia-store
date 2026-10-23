-- supabase/dev/seed_dev_orders.sql
-- DEV ONLY. Fake orders so the Step 7 admin dashboard has something to show.
--
-- NOT a migration and NOT supabase/seed.sql: run it by hand against a DEV database.
-- It is safe to re-run: it deletes its own rows first (public_id like 'RS-SEED-%').
--
-- To run it you must confirm you are on a DEV database by uncommenting the next line:
--
-- select set_config('radiastore.confirm_dev_seed', 'yes', false);
--
-- What it creates (12 orders, spread over ~4 days, with items, payments and history):
--   new / COD                         x1   -> shows in "a confirmer"
--   new / BaridiMob + proof           x1   -> shows in the verification queue
--   new / BaridiMob, no proof yet     x1   -> shows as "en attente de justificatif"
--   new / BaridiMob, proof rejected   x1   -> shows in "rejetes recemment"
--   confirmed / COD                   x1
--   confirmed / Chargily (paid)       x1
--   shipped / COD (Yalidine)          x1
--   delivered / COD                   x2   -> one delivered "today" (realized revenue)
--   delivered / BaridiMob (paid)      x1
--   cancelled / COD                   x1
--   returned / COD                    x1
--
-- To see a real proof image in the queue: open Supabase Studio > Storage > payment-proofs and upload
-- any png to   00000000-0000-4000-8000-000000000002/seed-proof.png
-- (order RS-SEED-0002; its id is deterministic).
--
-- Notes:
--   * Stock is NOT decremented by the seed (it inserts rows directly). Cancelling or returning a seeded
--     order therefore adds its units to the stock, which is fine for a dev database.
--   * It sets 3 variants to stock 1..3 so the "stock faible" widget has content.

do $$
begin
  if coalesce(current_setting('radiastore.confirm_dev_seed', true), '') <> 'yes' then
    raise exception 'Refusing to seed: uncomment the set_config line at the top of this file to confirm this is a DEV database.';
  end if;
end $$;

begin;

delete from public.orders where public_id like 'RS-SEED-%';

drop table if exists _seed;
create temp table _seed (
  n int primary key,
  hours_ago int not null,
  status public.order_status not null,
  method text not null,
  pay_status public.payment_status not null,
  wilaya int not null,
  customer text not null,
  phone text not null,
  delivery public.delivery_type not null,
  commune text not null,
  address text not null,
  note text,
  item_count int not null,
  carrier text,
  tracking text,
  with_proof boolean not null default false,
  reject_reason text,
  delivered_hours_ago int
);

insert into _seed (n, hours_ago, status, method, pay_status, wilaya, customer, phone, delivery, commune, address, note, item_count, carrier, tracking, with_proof, reject_reason, delivered_hours_ago) values
 (1,   1, 'new',       'cod',              'pending',               16, 'Amina Benali',     '0555123401', 'home', 'Alger Centre',  '12 Rue Didouche Mourad',          'Appeler avant de livrer',  2, null,        null,           false, null, null),
 (2,   2, 'new',       'manual_baridimob', 'awaiting_verification', 31, 'Sofiane Haddad',   '0661123402', 'home', 'Bir El Djir',   'Cite 1200 logements, bat C',      null,                       1, null,        null,           true,  null, null),
 (3,   3, 'new',       'manual_baridimob', 'awaiting_verification', 25, 'Lamia Cherif',     '0770123403', 'desk', 'Constantine',   'Bureau Yalidine El Khroub',       null,                       1, null,        null,           false, null, null),
 (4,  30, 'new',       'manual_baridimob', 'failed',                 9, 'Rachid Mansouri',   '0550123404', 'home', 'Blida',         '5 Rue des Martyrs',               null,                       2, null,        null,           true,  'Capture illisible, merci de renvoyer le recu', null),
 (5,   5, 'confirmed', 'cod',              'pending',               19, 'Nadia Bouzid',      '0662123405', 'home', 'Setif',         'Hay El Hidhab, villa 14',         null,                       3, null,        null,           false, null, null),
 (6,   6, 'confirmed', 'chargily',         'paid',                  16, 'Yacine Meziane',    '0771123406', 'desk', 'Bab Ezzouar',   'Bureau ZR Express Bab Ezzouar',   null,                       1, null,        null,           false, null, null),
 (7,  26, 'shipped',   'cod',              'pending',               13, 'Karima Belkacem',   '0553123407', 'home', 'Tlemcen',       '8 Boulevard Colonel Lotfi',       null,                       2, 'Yalidine',  'YAL-889234',   false, null, null),
 (8,   9, 'delivered', 'cod',              'paid',                  16, 'Sarah Kaci',        '0664123408', 'home', 'Hydra',         '3 Chemin Doudou Mokhtar',         null,                       2, 'ZR Express','ZR-4410021',   false, null, 1),
 (9,  50, 'delivered', 'cod',              'paid',                  31, 'Omar Benyoucef',    '0774123409', 'home', 'Oran',          '22 Rue Larbi Ben M''hidi',        null,                       1, 'Yalidine',  'YAL-770112',   false, null, 24),
 (10, 52, 'delivered', 'manual_baridimob', 'paid',                   5, 'Imene Ferhat',      '0556123410', 'desk', 'Batna',         'Bureau Maystro Batna',            null,                       2, 'Maystro',   'MAY-33019',    true,  null, 30),
 (11, 56, 'cancelled', 'cod',              'failed',                15, 'Walid Rahmani',     '0667123411', 'home', 'Tizi Ouzou',    'Rue de la Liberte',               'Client injoignable',       1, null,        null,           false, null, null),
 (12, 75, 'returned',  'cod',              'failed',                 6, 'Soumia Amrani',     '0777123412', 'home', 'Bejaia',        '14 Rue Hamma Loulou',             'Taille incorrecte',        1, 'ZR Express','ZR-4409876',   false, null, null);

-- Orders (totals are filled once the items exist).
insert into public.orders (id, public_id, customer_name, phone, wilaya_code, wilaya_name_fr, wilaya_name_ar, commune, address,
                           delivery_type, note, subtotal, shipping, total, status, carrier, tracking_number, created_at)
select ('00000000-0000-4000-8000-' || lpad(s.n::text, 12, '0'))::uuid,
       'RS-SEED-' || lpad(s.n::text, 4, '0'),
       s.customer, s.phone, s.wilaya, w.name_fr, w.name_ar, s.commune, s.address,
       s.delivery, s.note, 0, public.get_shipping_fee(s.wilaya, s.delivery), public.get_shipping_fee(s.wilaya, s.delivery), s.status,
       s.carrier, s.tracking,
       now() - make_interval(hours => s.hours_ago)
  from _seed s join public.wilayas w on w.code = s.wilaya;

-- Items: deterministic variant picks over the active catalog.
with variants as (
  select pv.id as variant_id, pv.product_id, pv.size, pv.color_name_fr, pv.color_name_ar,
         p.name_fr, p.name_ar, coalesce(p.sale_price, p.price) as unit_price,
         row_number() over (order by pv.sku) as rn,
         count(*) over () as cnt
    from public.product_variants pv join public.products p on p.id = pv.product_id
   where p.is_active
)
insert into public.order_items (order_id, product_id, variant_id, product_name_fr, product_name_ar, size,
                                color_name_fr, color_name_ar, unit_price, quantity, line_total)
select ('00000000-0000-4000-8000-' || lpad(s.n::text, 12, '0'))::uuid,
       v.product_id, v.variant_id, v.name_fr, v.name_ar, v.size, v.color_name_fr, v.color_name_ar,
       v.unit_price, 1 + ((s.n + k) % 2), v.unit_price * (1 + ((s.n + k) % 2))
  from _seed s
  cross join lateral generate_series(1, s.item_count) k
  join variants v on v.rn = ((s.n * 7 + k * 3) % v.cnt) + 1;

update public.orders o
   set subtotal = t.sub, total = t.sub + o.shipping
  from (select order_id, sum(line_total)::int as sub from public.order_items group by order_id) t
 where t.order_id = o.id and o.public_id like 'RS-SEED-%';

-- Payments.
insert into public.payments (order_id, method, status, amount, proof_path, reject_reason, verified_at, created_at)
select o.id, s.method, s.pay_status, o.total,
       case when s.with_proof then o.id::text || '/seed-proof.png' end,
       s.reject_reason,
       case when s.pay_status = 'paid' or s.reject_reason is not null then o.created_at + interval '30 minutes' end,
       o.created_at
  from _seed s join public.orders o on o.public_id = 'RS-SEED-' || lpad(s.n::text, 4, '0');

-- Delivered dates (the "realized revenue" metric reads delivered_at / shipped_at).
update public.orders o
   set delivered_at = now() - make_interval(hours => s.delivered_hours_ago),
       shipped_at   = now() - make_interval(hours => s.delivered_hours_ago + 12)
  from _seed s
 where o.public_id = 'RS-SEED-' || lpad(s.n::text, 4, '0') and s.status = 'delivered';
update public.orders o
   set shipped_at = o.created_at + interval '3 hours'
  from _seed s
 where o.public_id = 'RS-SEED-' || lpad(s.n::text, 4, '0') and s.status in ('shipped', 'returned');

-- Status history following each order's path.
insert into public.order_status_history (order_id, from_status, to_status, note, created_at)
select o.id,
       lag(t.step) over (partition by o.id order by t.ord),
       t.step,
       'seed',
       o.created_at + (t.ord - 1) * interval '20 minutes'
  from _seed s
  join public.orders o on o.public_id = 'RS-SEED-' || lpad(s.n::text, 4, '0')
  cross join lateral unnest(
    case s.status
      when 'new'       then array['new']::public.order_status[]
      when 'confirmed' then array['new','confirmed']::public.order_status[]
      when 'shipped'   then array['new','confirmed','shipped']::public.order_status[]
      when 'delivered' then array['new','confirmed','shipped','delivered']::public.order_status[]
      when 'cancelled' then array['new','cancelled']::public.order_status[]
      else                  array['new','confirmed','shipped','returned']::public.order_status[]
    end
  ) with ordinality as t(step, ord);

-- Low-stock content for the dashboard widget.
update public.product_variants pv
   set stock = x.new_stock
  from (select id, (row_number() over (order by sku))::int as new_stock
          from public.product_variants order by sku limit 3) x
 where pv.id = x.id;

drop table _seed;
commit;

select status, count(*) as orders from public.orders where public_id like 'RS-SEED-%' group by status order by status;

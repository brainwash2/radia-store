create table if not exists public.orders ( 
  id uuid primary key default gen_random_uuid(), 
  public_id text unique not null, 
  customer_id uuid references auth.users(id) on delete set null, 
  customer_name text not null, 
  phone text not null, 
  wilaya_code int not null references public.wilayas(code) on update cascade on delete restrict, 
  wilaya_name_fr text not null, 
  wilaya_name_ar text not null, 
  commune text not null, 
  address text not null, 
  delivery_type public.delivery_type not null, 
  note text, 
  subtotal int not null check (subtotal >= 0), 
  shipping int not null check (shipping >= 0), 
  total int not null check (total = subtotal + shipping), 
  status public.order_status not null default 'new', 
  created_at timestamptz not null default now(), 
  updated_at timestamptz not null default now() 
);
create index if not exists orders_customer_idx on public.orders(customer_id);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);
drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at before update on public.orders for each row execute function public.set_updated_at();

create table if not exists public.order_items ( 
  id uuid primary key default gen_random_uuid(), 
  order_id uuid not null references public.orders(id) on delete cascade, 
  product_id uuid not null references public.products(id) on delete restrict, 
  variant_id uuid not null references public.product_variants(id) on delete restrict, 
  product_name_fr text not null, 
  product_name_ar text not null, 
  size text not null, 
  color_name_fr text not null, 
  color_name_ar text not null, 
  unit_price int not null check (unit_price >= 0), 
  quantity int not null check (quantity > 0), 
  line_total int not null check (line_total = unit_price * quantity), 
  created_at timestamptz not null default now() 
);
create index if not exists order_items_order_idx on public.order_items(order_id);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists order_status_history_order_idx on public.order_status_history(order_id);

create table if not exists public.payments ( 
  id uuid primary key default gen_random_uuid(), 
  order_id uuid not null references public.orders(id) on delete cascade, 
  method text not null default 'cod' check (method in ('cod','manual_baridimob','chargily')), 
  status public.payment_status not null default 'pending', 
  amount int not null check (amount >= 0), 
  external_ref text, 
  proof_path text, 
  created_at timestamptz not null default now(), 
  updated_at timestamptz not null default now() 
);
create index if not exists payments_order_idx on public.payments(order_id);
drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at before update on public.payments for each row execute function public.set_updated_at();

create or replace function public.decrement_stock_atomic(p_variant_id uuid, p_quantity int) returns int language plpgsql security definer set search_path = '' as $$ declare v_new_stock int; begin if p_quantity is null or p_quantity <= 0 then raise exception 'invalid_quantity' using errcode = 'P0001'; end if; update public.product_variants set stock = stock - p_quantity where id = p_variant_id and stock >= p_quantity returning stock into v_new_stock; if v_new_stock is null then raise exception 'insufficient_stock' using errcode = 'P0001'; end if; return v_new_stock; end; $$;
revoke all on function public.decrement_stock_atomic(uuid, int) from public, anon, authenticated;
grant execute on function public.decrement_stock_atomic(uuid, int) to service_role;

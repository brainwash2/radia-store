do $$ begin create type public.order_status as enum ('new','confirmed','shipped','delivered','returned','cancelled'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_status as enum ('pending','awaiting_verification','paid','failed','refunded'); exception when duplicate_object then null; end $$;
do $$ begin create type public.delivery_type as enum ('home','desk'); exception when duplicate_object then null; end $$;
create or replace function public.set_updated_at() returns trigger language plpgsql security definer set search_path = '' as $$ begin new.updated_at = now(); return new; end; $$;
revoke all on function public.set_updated_at() from public, anon, authenticated;

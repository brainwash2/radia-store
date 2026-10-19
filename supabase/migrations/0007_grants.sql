revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;
-- Future objects must NOT be auto-exposed to the API roles (Supabase default privileges would do it).
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.wilayas to anon, authenticated;
grant select on public.categories to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.product_variants to anon, authenticated;
grant select on public.product_images to anon, authenticated;
grant select on public.settings to anon, authenticated;
grant select on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant select on public.payments to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select on public.order_status_history to authenticated;
-- The revokes above also removed these; re-grant them (RLS policies call is_admin(); the view and the RPC are public by design).
grant select on public.active_products_summary to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_shipping_fee(int, public.delivery_type) to anon, authenticated;

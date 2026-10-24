-- 0022_fix_service_role_grants.sql
-- Surgical grants for service_role to respect the Principle of Least Privilege.
-- This bypasses RLS for backend server actions but limits the blast radius if the key is ever compromised.

grant usage on schema public to service_role;

-- Explicitly grant access ONLY to the tables the backend actually needs.
grant select, insert, update, delete on public.products to service_role;
grant select, insert, update, delete on public.product_variants to service_role;
grant select, insert, update, delete on public.product_images to service_role;
grant select, insert, update, delete on public.categories to service_role;
grant select, insert, update, delete on public.orders to service_role;
grant select, insert, update, delete on public.order_items to service_role;
grant select, insert, update, delete on public.payments to service_role;
grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.wilayas to service_role;
grant select, insert, update, delete on public.shipping_rates to service_role;
grant select, insert, update, delete on public.settings to service_role;
grant select, insert, update, delete on public.audit_log to service_role;
grant select, insert, update, delete on public.automation_events to service_role;
grant select, insert, update, delete on public.chargily_events to service_role;
grant select, insert, update, delete on public.auth_rate_limits to service_role;

grant usage, select on all sequences in schema public to service_role;

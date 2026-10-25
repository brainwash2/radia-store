-- 0025_fix_step8_grants.sql
-- Grant service_role access to the new tables created in 0024.
-- Without this, the admin users page crashes with a 500 when fetching account_requests.

grant select, insert, update, delete on public.account_requests to service_role;
grant select, insert, update, delete on public.phone_otp_codes to service_role;

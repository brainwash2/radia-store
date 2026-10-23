alter table public.wilayas enable row level security;
grant select on public.wilayas to anon, authenticated;
drop policy if exists wilayas_select on public.wilayas;
create policy wilayas_select on public.wilayas for select to anon, authenticated using (is_active);

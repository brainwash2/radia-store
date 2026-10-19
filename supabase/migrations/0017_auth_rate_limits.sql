-- 0017_auth_rate_limits.sql
-- Step 4: app-level rate limiting for auth server actions.
-- Fail-safe: DB-backed so it survives serverless / multi-instance deploys.

create table if not exists public.auth_rate_limits (
  id bigserial primary key,
  bucket text not null,
  identifier text not null,
  attempted_at timestamptz not null default now()
);

create index if not exists auth_rate_limits_lookup_idx
  on public.auth_rate_limits (bucket, identifier, attempted_at desc);

create index if not exists auth_rate_limits_cleanup_idx
  on public.auth_rate_limits (attempted_at);

alter table public.auth_rate_limits enable row level security;
-- No policies for anon/authenticated: only service_role via RPC.

revoke all on public.auth_rate_limits from anon, authenticated;
revoke all on sequence public.auth_rate_limits_id_seq from anon, authenticated;

create or replace function public.consume_auth_rate_limit(
  p_bucket text,
  p_identifier text,
  p_max int,
  p_window_seconds int
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
  v_oldest timestamptz;
  v_retry_after int;
begin
  if p_bucket is null or length(p_bucket) = 0 then
    raise exception 'invalid_bucket' using errcode = 'P0001';
  end if;
  if p_identifier is null or length(p_identifier) = 0 then
    raise exception 'invalid_identifier' using errcode = 'P0001';
  end if;
  if p_max is null or p_max < 1 then
    raise exception 'invalid_max' using errcode = 'P0001';
  end if;
  if p_window_seconds is null or p_window_seconds < 1 then
    raise exception 'invalid_window' using errcode = 'P0001';
  end if;

  -- Prune stale rows for this key to keep the table small.
  delete from public.auth_rate_limits
  where bucket = p_bucket
    and identifier = p_identifier
    and attempted_at < now() - (p_window_seconds || ' seconds')::interval;

  select count(*), min(attempted_at)
    into v_count, v_oldest
  from public.auth_rate_limits
  where bucket = p_bucket and identifier = p_identifier;

  if v_count >= p_max then
    v_retry_after := greatest(
      1,
      p_window_seconds - extract(epoch from (now() - v_oldest))::int
    );
    return jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'retry_after', v_retry_after
    );
  end if;

  insert into public.auth_rate_limits (bucket, identifier)
  values (p_bucket, p_identifier);

  return jsonb_build_object(
    'allowed', true,
    'remaining', p_max - v_count - 1,
    'retry_after', 0
  );
end;
$$;

revoke all on function public.consume_auth_rate_limit(text, text, int, int)
  from public, anon, authenticated;
grant execute on function public.consume_auth_rate_limit(text, text, int, int)
  to service_role;
create table if not exists public.contact_messages ( id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 1 and 200), email text not null check (length(email) between 3 and 200 and email ~ '^[^@]+@[^@]+\.[^@]+$'), message text not null check (length(message) between 1 and 5000), created_at timestamptz not null default now() );
create index if not exists contact_messages_created_idx on public.contact_messages(created_at desc);
create table if not exists public.settings ( key text primary key, value text not null, is_public boolean not null default false, updated_at timestamptz not null default now() );
drop trigger if exists settings_set_updated_at on public.settings;
create trigger settings_set_updated_at before update on public.settings for each row execute function public.set_updated_at();

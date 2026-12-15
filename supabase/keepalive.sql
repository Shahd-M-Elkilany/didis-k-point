-- Optional heartbeat for the "Keep Supabase awake" GitHub workflow.
-- Run this once in Supabase → SQL Editor. After that, each ping also
-- writes one tiny row, which Supabase counts as real database activity.
-- It touches nothing else: one table with one row that only this
-- function can change.
create table if not exists public.keepalive (
  id int primary key default 1 check (id = 1),
  pinged_at timestamptz not null default now()
);
alter table public.keepalive enable row level security;  -- no policies: nobody can read or write it directly

create or replace function public.keepalive_ping()
returns timestamptz
language sql
security definer
set search_path = public
as $$
  insert into public.keepalive (id, pinged_at) values (1, now())
  on conflict (id) do update set pinged_at = excluded.pinged_at
  returning pinged_at;
$$;

revoke all on function public.keepalive_ping() from public;
grant execute on function public.keepalive_ping() to anon, authenticated;

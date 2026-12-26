-- Didi's K-point — who may edit the journal itself.
-- 1. Sign up on the site first (Start your own diary) with the email you want as the owner.
-- 2. Put that email between the quotes on the next line, then run this whole file in
--    Supabase → SQL Editor. Running it again is safe.
select set_config('kpoint.owner_email', 'PUT-YOUR-EMAIL-HERE', false);

create table if not exists public.admins (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  role     text not null check (role in ('owner','admin')),
  added_at timestamptz not null default now()
);
create unique index if not exists admins_one_owner on public.admins (role) where role = 'owner';

-- People can see only their own row, and nobody can write to the table from the website.
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;
drop policy if exists "see your own admin row" on public.admins;
create policy "see your own admin row" on public.admins
  for select to authenticated using ((select auth.uid()) = user_id);

-- The owner's three buttons. Each one checks it really is the owner asking.
create or replace function public.require_owner() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid() and role = 'owner') then
    raise exception 'Only the owner can do that.';
  end if;
end $$;

create or replace function public.list_admins()
returns table (user_id uuid, email text, display_name text, role text)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  return query
    select a.user_id, u.email::text, p.display_name, a.role
    from public.admins a
    join auth.users u on u.id = a.user_id
    left join public.profiles p on p.id = a.user_id
    order by (a.role = 'owner') desc, a.added_at;
end $$;

create or replace function public.add_admin(person_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare person uuid;
begin
  perform public.require_owner();
  select u.id into person from auth.users u
    where lower(u.email) = lower(trim(person_email)) and u.email_confirmed_at is not null;
  if person is null then
    raise exception 'Nobody has signed up and confirmed that email yet. Ask them to start a diary first.';
  end if;
  insert into public.admins (user_id, role) values (person, 'admin') on conflict (user_id) do nothing;
end $$;

create or replace function public.remove_admin(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  delete from public.admins a where a.user_id = person and a.role <> 'owner';
end $$;

revoke all on function public.require_owner(), public.list_admins(), public.add_admin(text), public.remove_admin(uuid)
  from public, anon, authenticated;
grant execute on function public.list_admins(), public.add_admin(text), public.remove_admin(uuid) to authenticated;

-- Make the email at the top the owner.
do $$
declare person uuid;
begin
  select id into person from auth.users
    where lower(email) = lower(trim(current_setting('kpoint.owner_email')));
  if person is null then
    raise exception 'No account on the site uses that email yet. Sign up on the site first, then run this again.';
  end if;
  delete from public.admins where role = 'owner' or user_id = person;
  insert into public.admins (user_id, role) values (person, 'owner');
end $$;

select 'Done. The owner is ' || current_setting('kpoint.owner_email') as result;

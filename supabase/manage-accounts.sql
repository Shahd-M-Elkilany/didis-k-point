-- Didi's K-point — let the owner and admins pause and delete accounts.
-- Run admins.sql first (and articles-social.sql, if you use likes and comments). Then paste this
-- whole file into Supabase → SQL Editor and run it. Running it again is safe, and running it
-- pauses and deletes nothing by itself.
--   · the owner can pause or delete anyone except themselves
--   · an admin can pause or delete readers, but not the owner or another admin
-- A paused person can still sign in and read, but can't change their diary, like or comment, and
-- nobody else can open their diary. Nothing is removed, and unpausing puts it all back.

create table if not exists public.paused_accounts (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  paused_at timestamptz not null default now()
);
alter table public.paused_accounts enable row level security;     -- only the functions below touch it
revoke all on public.paused_accounts from anon, authenticated;

create or replace function public.paused_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(p.user_id), '{}') from public.paused_accounts p
$$;

-- These add to the existing rules; a change has to pass both.
drop policy if exists "paused diaries are hidden" on public.diary;
drop policy if exists "paused can't add"          on public.diary;
drop policy if exists "paused can't change"       on public.diary;
drop policy if exists "paused can't remove"       on public.diary;
create policy "paused diaries are hidden" on public.diary as restrictive for select
  using (user_id = (select auth.uid()) or user_id <> all ((select public.paused_ids())::uuid[]));
create policy "paused can't add" on public.diary as restrictive for insert to authenticated
  with check ((select auth.uid()) <> all ((select public.paused_ids())::uuid[]));
create policy "paused can't change" on public.diary as restrictive for update to authenticated
  using ((select auth.uid()) <> all ((select public.paused_ids())::uuid[]));
create policy "paused can't remove" on public.diary as restrictive for delete to authenticated
  using ((select auth.uid()) <> all ((select public.paused_ids())::uuid[]));
drop policy if exists "paused can't rename" on public.profiles;
create policy "paused can't rename" on public.profiles as restrictive for update to authenticated
  using ((select auth.uid()) <> all ((select public.paused_ids())::uuid[]));
-- a paused admin isn't an admin until they're unpaused; this also stops their saves to the journal
drop policy if exists "paused admins are off" on public.admins;
create policy "paused admins are off" on public.admins as restrictive for select to authenticated
  using (user_id <> all ((select public.paused_ids())::uuid[]));
do $$
declare t text;
begin
  foreach t in array array['article_reactions','article_comments'] loop
    if to_regclass('public.'||t) is null then continue; end if;
    execute format('drop policy if exists "paused can''t add" on public.%I', t);
    execute format('drop policy if exists "paused can''t remove" on public.%I', t);
    execute format('create policy "paused can''t add" on public.%I as restrictive for insert to authenticated
      with check ((select auth.uid()) <> all ((select public.paused_ids())::uuid[]))', t);
    execute format('create policy "paused can''t remove" on public.%I as restrictive for delete to authenticated
      using ((select auth.uid()) <> all ((select public.paused_ids())::uuid[]))', t);
  end loop;
end $$;

-- Stops with a plain message unless the person asking may manage this account.
create or replace function public.may_manage(person uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare mine text; theirs text;
begin
  select a.role into mine   from public.admins a where a.user_id = auth.uid() and a.user_id <> all (public.paused_ids());
  select a.role into theirs from public.admins a where a.user_id = person;
  if mine is null then raise exception 'Only an admin can do that.'; end if;
  if person = auth.uid() then raise exception 'You can''t do that to the account you''re signed in with.'; end if;
  if theirs = 'owner' then raise exception 'The owner''s account can''t be paused or deleted.'; end if;
  if theirs is not null and mine <> 'owner' then raise exception 'Only the owner can do that to another admin.'; end if;
end $$;

-- The people on the site. Only the owner is shown email addresses.
drop function if exists public.list_accounts();
create function public.list_accounts()
returns table (user_id uuid, email text, display_name text, joined timestamptz, dramas bigint, role text, paused boolean, can_manage boolean)
language plpgsql stable security definer set search_path = '' as $$
declare mine text;
begin
  select a.role into mine from public.admins a where a.user_id = auth.uid() and a.user_id <> all (public.paused_ids());
  if mine is null then raise exception 'Only an admin can do that.'; end if;
  return query
    select u.id, case when mine = 'owner' then u.email::text end, p.display_name, u.created_at,
      (select count(*) from public.diary d where d.user_id = u.id),
      a.role,
      exists (select 1 from public.paused_accounts x where x.user_id = u.id),
      u.id <> auth.uid() and (a.role is null or (mine = 'owner' and a.role <> 'owner'))
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.admins a on a.user_id = u.id
    order by u.created_at;
end $$;

create or replace function public.pause_account(person uuid, pause boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.may_manage(person);
  if pause then
    insert into public.paused_accounts (user_id) values (person) on conflict do nothing;
  else
    delete from public.paused_accounts x where x.user_id = person;
  end if;
end $$;

-- Deletes the sign-in and everything that belongs to it: diary, likes, reposts and comments.
create or replace function public.delete_account(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.may_manage(person);
  delete from auth.users u where u.id = person;
  if not found then raise exception 'That account is already gone.'; end if;
end $$;

revoke all on function public.paused_ids(), public.may_manage(uuid), public.list_accounts(),
  public.pause_account(uuid, boolean), public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.paused_ids() to anon, authenticated;
grant execute on function public.list_accounts(), public.pause_account(uuid, boolean), public.delete_account(uuid) to authenticated;

notify pgrst, 'reload schema';
select 'Done. Admins can pause and delete accounts from their account menu.' as result;

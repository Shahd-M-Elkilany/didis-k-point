-- Didi's K-point — let the owner and admins delete accounts.
-- Run admins.sql first. Then paste this whole file into Supabase → SQL Editor and run it.
-- Running it again is safe, and running it deletes nothing by itself.
--   · the owner can delete anyone except themselves
--   · an admin can delete readers, but not the owner or another admin

-- Who can be deleted by the person asking. Only the owner is shown email addresses.
create or replace function public.list_accounts()
returns table (user_id uuid, email text, display_name text, joined timestamptz, dramas bigint, role text, can_delete boolean)
language plpgsql stable security definer set search_path = '' as $$
declare mine text;
begin
  select a.role into mine from public.admins a where a.user_id = auth.uid();
  if mine is null then raise exception 'Only an admin can do that.'; end if;
  return query
    select u.id, case when mine = 'owner' then u.email::text end, p.display_name, u.created_at,
      (select count(*) from public.diary d where d.user_id = u.id),
      a.role,
      u.id <> auth.uid() and (a.role is null or (mine = 'owner' and a.role <> 'owner'))
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.admins a on a.user_id = u.id
    order by u.created_at;
end $$;

-- Deletes the sign-in and everything that belongs to it: diary, likes, reposts and comments.
create or replace function public.delete_account(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare mine text; theirs text;
begin
  select a.role into mine   from public.admins a where a.user_id = auth.uid();
  select a.role into theirs from public.admins a where a.user_id = person;
  if mine is null then raise exception 'Only an admin can do that.'; end if;
  if person = auth.uid() then raise exception 'You can''t delete the account you''re signed in with.'; end if;
  if theirs = 'owner' then raise exception 'The owner''s account can''t be deleted.'; end if;
  if theirs is not null and mine <> 'owner' then raise exception 'Only the owner can delete another admin.'; end if;
  delete from auth.users u where u.id = person;
  if not found then raise exception 'That account is already gone.'; end if;
end $$;

revoke all on function public.list_accounts(), public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.list_accounts(), public.delete_account(uuid) to authenticated;

notify pgrst, 'reload schema';
select 'Done. Admins can delete accounts from their account menu.' as result;

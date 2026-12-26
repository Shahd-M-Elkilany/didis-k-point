-- Didi's K-point — likes, reposts and comments on articles.
-- Paste this whole file into Supabase → SQL Editor → New query → Run. Running it again is safe.
-- Anyone can read them. Only someone signed in can add one, always under their own name.

create table if not exists public.article_reactions (
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  article_id text not null check (char_length(article_id) between 1 and 120),
  kind       text not null check (kind in ('like','repost')),
  created_at timestamptz not null default now(),
  primary key (user_id, article_id, kind)
);
create index if not exists article_reactions_article on public.article_reactions (article_id, kind);

create table if not exists public.article_comments (
  id         bigint generated always as identity primary key,
  article_id text not null check (char_length(article_id) between 1 and 120),
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) <= 2000 and body ~ '\S'),
  created_at timestamptz not null default now()
);
create index if not exists article_comments_article on public.article_comments (article_id, created_at);
create index if not exists article_comments_user on public.article_comments (user_id, created_at);

-- Who runs the site, so their comments carry a label and they can remove other people's.
-- Reads the table from admins.sql; until that has been run, the list is empty.
create or replace function public.article_staff()
returns table (user_id uuid, role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if to_regclass('public.admins') is null then return; end if;
  return query execute 'select a.user_id, a.role from public.admins a';
end $$;
revoke all on function public.article_staff() from public;
grant execute on function public.article_staff() to anon, authenticated;

alter table public.article_reactions enable row level security;
alter table public.article_comments  enable row level security;
revoke all on public.article_reactions, public.article_comments from anon, authenticated;
grant select on public.article_reactions, public.article_comments to anon, authenticated;
-- the name and the time are filled in by the database, never by the browser
grant insert (article_id, kind) on public.article_reactions to authenticated;
grant insert (article_id, body) on public.article_comments  to authenticated;
grant delete on public.article_reactions, public.article_comments to authenticated;

drop policy if exists "anyone can read reactions" on public.article_reactions;
drop policy if exists "own reaction insert"       on public.article_reactions;
drop policy if exists "own reaction delete"       on public.article_reactions;
create policy "anyone can read reactions" on public.article_reactions for select using (true);
create policy "own reaction insert" on public.article_reactions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own reaction delete" on public.article_reactions for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "anyone can read comments"       on public.article_comments;
drop policy if exists "own comment insert"             on public.article_comments;
drop policy if exists "own comment or staff can remove" on public.article_comments;
create policy "anyone can read comments" on public.article_comments for select using (true);
create policy "own comment insert" on public.article_comments for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own comment or staff can remove" on public.article_comments for delete to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) in (select s.user_id from public.article_staff() s));

-- no flooding: five comments a minute each
create or replace function public.comment_pace() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.article_comments c
      where c.user_id = new.user_id and c.created_at > now() - interval '1 minute') >= 5 then
    raise exception 'That''s a lot of comments at once. Wait a minute and try again.';
  end if;
  return new;
end $$;
revoke all on function public.comment_pace() from public, anon, authenticated;
drop trigger if exists comment_pace on public.article_comments;
create trigger comment_pace before insert on public.article_comments
  for each row execute function public.comment_pace();

-- the totals for the list of articles
create or replace view public.article_counts with (security_invoker = true) as
  select article_id,
    count(*) filter (where kind = 'like')    as likes,
    count(*) filter (where kind = 'repost')  as reposts,
    count(*) filter (where kind = 'comment') as comments
  from (select article_id, kind from public.article_reactions
        union all select article_id, 'comment' from public.article_comments) x
  group by article_id;
revoke all on public.article_counts from anon, authenticated;
grant select on public.article_counts to anon, authenticated;

notify pgrst, 'reload schema';
select 'Done. Likes, comments and reposts are on.' as result;

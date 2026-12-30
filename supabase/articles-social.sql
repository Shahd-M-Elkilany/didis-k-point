-- Didi's K-point — likes, reposts and comments on articles.
-- Paste this whole file into Supabase → SQL Editor → New query → Run. Running it again is safe.
-- Anyone can read them. Liking and commenting need no account; reposting does.
-- Someone signed in always acts under their own name, a guest is always anonymous.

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
-- a guest's comment has no user
alter table public.article_comments alter column user_id drop not null;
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

-- ── guests ──────────────────────────────────────────────────────
-- Each browser makes up a random key. Only a scrambled copy is kept, so a guest can take back
-- their own like or comment, and nobody can see which ones came from the same person.
-- These three tables can't be read or written from the website, only through the functions below.
create table if not exists public.article_guest_likes (
  article_id text not null check (char_length(article_id) between 1 and 120),
  guest      text not null,
  created_at timestamptz not null default now(),
  primary key (article_id, guest)
);
create table if not exists public.article_guest_comments (
  comment_id bigint primary key references public.article_comments(id) on delete cascade,
  guest      text not null
);
-- who did what lately (scrambled), only to stop flooding; older than an hour is cleared
create table if not exists public.article_guest_pace (
  who  text not null,
  kind text not null,
  at   timestamptz not null default now()
);
create index if not exists article_guest_pace_at on public.article_guest_pace (at);
alter table public.article_guest_likes    enable row level security;
alter table public.article_guest_comments enable row level security;
alter table public.article_guest_pace     enable row level security;
revoke all on public.article_guest_likes, public.article_guest_comments, public.article_guest_pace from anon, authenticated;

create or replace function public.guest_key(guest uuid) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(guest::text, 'utf8')), 'hex')
$$;

-- A limit for one connection, and one for all guests together in case someone gets around it.
create or replace function public.guest_pace(what text, guest uuid, each_minute int, all_ten_minutes int) returns void
language plpgsql security definer set search_path = '' as $$
declare h json := nullif(current_setting('request.headers', true), '')::json; me text;
begin
  me := encode(sha256(convert_to(coalesce(h->>'cf-connecting-ip',
    nullif(trim(split_part(h->>'x-forwarded-for', ',', 1)), ''), guest::text), 'utf8')), 'hex');
  delete from public.article_guest_pace p where p.at < now() - interval '1 hour';
  if (select count(*) from public.article_guest_pace p where p.who = me and p.kind = what and p.at > now() - interval '1 minute') >= each_minute
  or (select count(*) from public.article_guest_pace p where p.kind = what and p.at > now() - interval '10 minutes') >= all_ten_minutes then
    raise exception 'It''s a bit busy here. Wait a few minutes and try again.';
  end if;
  insert into public.article_guest_pace (who, kind) values (me, what);
end $$;

create or replace function public.guest_state(article text, guest uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'liked', exists (select 1 from public.article_guest_likes l where l.article_id = article and l.guest = public.guest_key($2)),
    'comments', coalesce((select json_agg(c.id) from public.article_comments c
      join public.article_guest_comments g on g.comment_id = c.id
      where c.article_id = article and g.guest = public.guest_key($2)), '[]'::json))
$$;

create or replace function public.guest_like(article text, guest uuid, liked boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not liked then
    delete from public.article_guest_likes l where l.article_id = article and l.guest = public.guest_key($2);
    return;
  end if;
  if article is null or guest is null then raise exception 'Something is missing.'; end if;
  perform public.guest_pace('like', guest, 20, 300);
  insert into public.article_guest_likes (article_id, guest) values (article, public.guest_key($2)) on conflict do nothing;
end $$;

create or replace function public.guest_comment(article text, guest uuid, words text) returns void
language plpgsql security definer set search_path = '' as $$
declare made bigint;
begin
  if article is null or guest is null then raise exception 'Something is missing.'; end if;
  if words ~* '(https?://|www\.)' then raise exception 'Links need an account. Sign in to post one.'; end if;
  perform public.guest_pace('comment', guest, 5, 40);
  insert into public.article_comments (article_id, user_id, body) values (article, null, words) returning id into made;
  insert into public.article_guest_comments (comment_id, guest) values (made, public.guest_key($2));
end $$;

create or replace function public.guest_uncomment(comment bigint, guest uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.article_comments c using public.article_guest_comments g
    where c.id = comment and g.comment_id = c.id and g.guest = public.guest_key($2);
  return found;
end $$;

create or replace function public.guest_like_counts() returns table (article_id text, n bigint)
language sql stable security definer set search_path = '' as $$
  select l.article_id, count(*) from public.article_guest_likes l group by l.article_id
$$;

revoke all on function public.guest_key(uuid), public.guest_pace(text, uuid, int, int), public.guest_state(text, uuid),
  public.guest_like(text, uuid, boolean), public.guest_comment(text, uuid, text), public.guest_uncomment(bigint, uuid),
  public.guest_like_counts() from public, anon, authenticated;
grant execute on function public.guest_state(text, uuid), public.guest_like(text, uuid, boolean),
  public.guest_comment(text, uuid, text), public.guest_uncomment(bigint, uuid), public.guest_like_counts() to anon, authenticated;

-- the totals for the list of articles
create or replace view public.article_counts with (security_invoker = true) as
  select article_id,
    count(*) filter (where kind = 'like')
      + coalesce(max(guests), 0)             as likes,
    count(*) filter (where kind = 'repost')  as reposts,
    count(*) filter (where kind = 'comment') as comments
  from (select article_id, kind, null::bigint as guests from public.article_reactions
        union all select article_id, 'comment', null from public.article_comments
        union all select article_id, 'guest', n from public.guest_like_counts()) x
  group by article_id;
revoke all on public.article_counts from anon, authenticated;
grant select on public.article_counts to anon, authenticated;

notify pgrst, 'reload schema';
select 'Done. Likes, comments and reposts are on, and guests can like and comment.' as result;

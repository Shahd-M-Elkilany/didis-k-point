-- Didi's K-point — personal diaries for everyone who signs up.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Didi's own journal stays in data.json on GitHub; this only holds other people's diaries.

-- one row per person
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 40),
  created_at   timestamptz not null default now()
);

-- one row per drama in someone's diary
create table if not exists public.diary (
  user_id    uuid not null references auth.users(id) on delete cascade,
  show_id    text not null check (char_length(show_id) <= 120),   -- id from data.json, or "tmdb-tv-123"
  status     text not null check (status in ('W','S','L','U','D')),
  scores     numeric[] check (scores is null or array_length(scores,1) = 5),
  my_rate    numeric check (my_rate between 0 and 5),
  progress   text check (char_length(progress) <= 40),
  watched    text check (char_length(watched) <= 10),              -- "2026-11"
  review     text check (char_length(review) <= 20000),
  pick       boolean not null default false,
  show       jsonb,      -- only for dramas not on Didi's list: title, year, poster, network, episodes…
  updated_at timestamptz not null default now(),
  primary key (user_id, show_id)
);

alter table public.profiles enable row level security;
alter table public.diary    enable row level security;

-- anyone can read every diary; only the owner can change theirs
create policy "anyone can read profiles" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id);

create policy "anyone can read diaries" on public.diary for select using (true);
create policy "own diary insert" on public.diary for insert with check (auth.uid() = user_id);
create policy "own diary update" on public.diary for update using (auth.uid() = user_id);
create policy "own diary delete" on public.diary for delete using (auth.uid() = user_id);

-- make a profile automatically when someone signs up
create or replace function public.new_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)));
  return new;
end $$;
drop trigger if exists on_signup on auth.users;
create trigger on_signup after insert on auth.users
  for each row execute function public.new_profile();
-- Let the website talk to the two tables (fixes "permission denied for table diary").
-- Row-level security still decides WHICH rows: anyone reads, only the owner writes.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.diary to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.diary to authenticated;

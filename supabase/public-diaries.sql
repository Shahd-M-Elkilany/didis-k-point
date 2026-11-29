-- Make every diary readable by everyone (still only editable by its owner).
-- Run this once in Supabase → SQL Editor if you ran the first schema.sql already.
drop policy if exists "own profile read" on public.profiles;
drop policy if exists "own diary read"   on public.diary;
drop policy if exists "anyone can read profiles" on public.profiles;
drop policy if exists "anyone can read diaries"  on public.diary;
create policy "anyone can read profiles" on public.profiles for select using (true);
create policy "anyone can read diaries"  on public.diary    for select using (true);

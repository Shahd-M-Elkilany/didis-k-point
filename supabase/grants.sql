-- Let the website talk to the two tables (fixes "permission denied for table diary").
-- Row-level security still decides WHICH rows: anyone reads, only the owner writes.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.diary to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.diary to authenticated;

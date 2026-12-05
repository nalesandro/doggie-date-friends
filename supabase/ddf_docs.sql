-- Meet People demo: one table for all shared data (profiles, connections, meetups, reports, staff settings).
-- Run once in the Supabase SQL editor of the project in config.js.
-- DEMO-GRADE ACCESS: anyone with the site's public key can read and change every row.
-- Fine for a sign-off demo with test accounts. Before real users: add Supabase Auth and per-user policies.
create table if not exists public.ddf_docs (
  col text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
alter table public.ddf_docs enable row level security;
drop policy if exists "ddf demo read" on public.ddf_docs;
drop policy if exists "ddf demo insert" on public.ddf_docs;
drop policy if exists "ddf demo update" on public.ddf_docs;
drop policy if exists "ddf demo delete" on public.ddf_docs;
create policy "ddf demo read" on public.ddf_docs for select to anon, authenticated using (true);
create policy "ddf demo insert" on public.ddf_docs for insert to anon, authenticated with check (true);
create policy "ddf demo update" on public.ddf_docs for update to anon, authenticated using (true) with check (true);
create policy "ddf demo delete" on public.ddf_docs for delete to anon, authenticated using (true);
grant select, insert, update, delete on public.ddf_docs to anon, authenticated;

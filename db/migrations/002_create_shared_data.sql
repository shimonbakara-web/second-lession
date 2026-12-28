-- 002: One shared row for everybody who has the link (no login).
-- Decision: security is not important for now (see docs/project.md, section 4).
-- RLS still limits the table to a single row, id = 'main'.
-- The table user_data from 001 stays, empty and unused.

create table public.shared_data (
  id         text primary key default 'main' check (id = 'main'),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.shared_data is
  'The task table data (tags, weeks, marks) shared by everyone with the link. Only one row: id = main.';

alter table public.shared_data enable row level security;

create policy "Anyone can read the shared data"
  on public.shared_data for select
  to anon, authenticated
  using (id = 'main');

create policy "Anyone can create the shared row"
  on public.shared_data for insert
  to anon, authenticated
  with check (id = 'main');

create policy "Anyone can update the shared row"
  on public.shared_data for update
  to anon, authenticated
  using (id = 'main')
  with check (id = 'main');

-- No delete policy: nobody can delete the row through the website's key.
grant select, insert, update on public.shared_data to anon, authenticated;

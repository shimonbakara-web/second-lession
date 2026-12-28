-- 001: One row per user with all of the task table's data (JSON).
-- RLS: every user can read and change only their own row.

create table public.user_data (
  user_id    uuid primary key default auth.uid()
             references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.user_data is
  'Task table data per user (tags, weeks, marks), same shape as localStorage "monthly-tasks".';

alter table public.user_data enable row level security;

create policy "Users can read their own data"
  on public.user_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own data"
  on public.user_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own data"
  on public.user_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Only logged-in users may touch the table at all (anonymous visitors get nothing).
revoke all on public.user_data from anon;
grant select, insert, update on public.user_data to authenticated;

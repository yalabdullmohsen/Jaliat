-- Private personal follow-up markers; never update request or booking status.
begin;
create table if not exists public.personal_work_followup (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dept text not null check (length(dept) between 1 and 40),
  request_key text not null check (length(request_key) between 1 and 240),
  finished_at timestamptz not null default now(),
  primary key (user_id, dept, request_key)
);
alter table public.personal_work_followup enable row level security;
revoke all on public.personal_work_followup from public, anon, authenticated;
grant select, delete on public.personal_work_followup to authenticated;
grant insert (user_id, dept, request_key) on public.personal_work_followup to authenticated;
drop policy if exists own_followup_read on public.personal_work_followup;
create policy own_followup_read on public.personal_work_followup
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists own_followup_add on public.personal_work_followup;
create policy own_followup_add on public.personal_work_followup
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists own_followup_remove on public.personal_work_followup;
create policy own_followup_remove on public.personal_work_followup
  for delete to authenticated using (user_id = (select auth.uid()));
commit;

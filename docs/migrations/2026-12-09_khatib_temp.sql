-- 2026-12-09 طلب يوسف: خطيب مؤقت لمسجد لفترة محددة، ينتهي تلقائيًا بانتهائها، وتُسجَّل له خطب الجمعة في المكافآت (add208)
create table if not exists public.khatib_temp (
  id uuid primary key default gen_random_uuid(),
  kh_id text not null, name text not null, cid text, phone text default '',
  d_from date not null, d_to date not null, note text default '',
  created_by uuid default auth.uid(), created_at timestamptz default now(), dept text default cur_dept(),
  constraint khatib_temp_range check (d_to >= d_from)
);
create index if not exists khatib_temp_kh_idx on public.khatib_temp (kh_id, d_from, d_to);
alter table public.khatib_temp enable row level security;
create policy "dept_jl" on public.khatib_temp as restrictive for all to authenticated
  using ((dept = (select cur_dept())) and ((select dept_ok((select cur_dept()))) or (current_user = 'jl_portal'::name)))
  with check ((dept = (select cur_dept())) and ((select dept_ok((select cur_dept()))) or (current_user = 'jl_portal'::name)));
create policy "jl_friday_men" on public.khatib_temp as restrictive for all using (dept = 'com_m') with check (dept = 'com_m');
create policy "kt: staff read" on public.khatib_temp for select to authenticated using ((select my_role()) is not null);
create policy "kt: editors insert" on public.khatib_temp for insert to authenticated with check ((select my_role()) = any (array['admin','editor']));
create policy "kt: editors update" on public.khatib_temp for update to authenticated using ((select my_role()) = any (array['admin','editor'])) with check ((select my_role()) = any (array['admin','editor']));
create policy "kt: editors delete" on public.khatib_temp for delete to authenticated using ((select my_role()) = any (array['admin','editor']));
revoke all on public.khatib_temp from anon;
grant select, insert, update, delete on public.khatib_temp to authenticated;

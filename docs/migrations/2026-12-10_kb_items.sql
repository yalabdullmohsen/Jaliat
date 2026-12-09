-- v232: «الذاكرة المؤسسية» — جدول إضافي للتعاميم والقرارات والأدلة والإجراءات المعتمدة (لا يوجد مكان سابق لها).
-- القراءة: كل موظف في قسمه (dept = cur_dept() و dept_ok). الإضافة والتعديل: المدير والمحرر في قسمه فقط. لا سياسة حذف (لا حذف من الواجهة).
-- لا يغيّر أي جدول قائم ولا يمنح صلاحيات جديدة لأي دور قائم.
create table if not exists public.kb_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('تعميم','قرار','دليل','إجراء')),
  title text not null check (length(btrim(title)) between 3 and 300),
  body text not null default '' check (length(body) <= 20000),
  ref_no text check (ref_no is null or length(ref_no) <= 60),
  issued_on date,
  tags text[] not null default '{}',
  dept text not null default cur_dept(),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
create index if not exists kb_items_dept_idx on public.kb_items (dept, issued_on desc);
alter table public.kb_items enable row level security;
create policy kb_read on public.kb_items for select to authenticated
  using ((select my_role()) is not null and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))));
create policy kb_insert on public.kb_items for insert to authenticated
  with check ((select my_role()) = any (array['admin','editor']) and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))) and created_by = (select auth.uid()));
create policy kb_update on public.kb_items for update to authenticated
  using ((select my_role()) = any (array['admin','editor']) and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))))
  with check ((select my_role()) = any (array['admin','editor']) and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))) and updated_by = (select auth.uid()));
revoke all on public.kb_items from anon;
grant select, insert, update on public.kb_items to authenticated;
comment on table public.kb_items is 'v232 الذاكرة المؤسسية: تعاميم وقرارات وأدلة وإجراءات معتمدة، لكل قسم (RLS بالقسم)، إضافة وتعديل للمدير والمحرر.';

-- التراجع:
-- drop table if exists public.kb_items;

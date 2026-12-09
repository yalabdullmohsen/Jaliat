-- P0-H1 (v250، 10/12/2026، بموافقة المالك الصريحة 1:36 ص): الأرقام المدنية في sermon_import.
-- قبل: si_read = my_role() is not null لـ{anon,authenticated} بلا قسم → أي موظف من أي قسم يقرأ الأرقام المدنية؛ ولـanon صلاحيات كاملة على الجدول.
-- بعد: قراءة فقط لمن قسمه يشمل الجاليات (dept_ok('com_m')، أي com_m أو مراقبتها أو all) وله وظيفيًا has_perm('civil_view') أو دور admin.
--      لا تُمنح civil_view لأحد. لا قراءة للجدول من الواجهة أصلًا (الاستيراد والترقية عبر دوال security definer)، فلا حاجة لدالة مقنّعة.
--      anon: سحب كل الصلاحيات. authenticated: SELECT فقط (لا INSERT/UPDATE/DELETE/TRUNCATE).

revoke all on table public.sermon_import from anon;
revoke insert, update, delete, truncate, references, trigger on table public.sermon_import from authenticated;
drop policy if exists si_read on public.sermon_import;
create policy si_read on public.sermon_import for select to authenticated
  using ((select public.dept_ok('com_m')) and ((select public.my_role()) = 'admin' or (select public.has_perm('civil_view'))));

-- التراجع (لا يُنفَّذ تلقائيًا؛ يعيد الثغرة، فلا يُستعمل إلا بقرار صريح من المالك):
-- drop policy if exists si_read on public.sermon_import;
-- create policy si_read on public.sermon_import for select to anon, authenticated using ((select my_role()) is not null);
-- grant select, insert, update, delete, truncate, references, trigger on public.sermon_import to anon, authenticated;

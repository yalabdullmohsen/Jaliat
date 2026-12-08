-- 9/12/2026 (دردشة Supabase): مطبّقة على الإنتاج ومتحقَّق منها. لا تُعِد تطبيقها.
-- أسماؤها في سجل Supabase: rls_equivalence_snapshot_tool، dept_jl_policy_initplan.
-- السبب: سياسة dept_jl المقيّدة على 50 جدولًا كانت تستدعي dept_ok(dept) لكل صف (دالة بأكثر من استعلام)،
-- فقائمة وثيقة (705 صفوف) تأخذ ~272 مللي ث للطلب.
-- الحل: dept_ok(cur_dept()) مرة واحدة للاستعلام. مكافئ تمامًا: الشرط مقرون بـ dept = cur_dept()،
-- فكل صف مقبول قيمته dept = cur_dept().
do $$ declare r record; e text := '((dept = (select public.cur_dept())) and ((select public.dept_ok((select public.cur_dept()))) or (current_user = ''jl_portal''::name)))';
begin
  for r in select tablename from pg_policies where schemaname='public' and policyname='dept_jl'
    and qual = '((dept = ( SELECT cur_dept() AS cur_dept)) AND (dept_ok(dept) OR (CURRENT_USER = ''jl_portal''::name)))' loop
    execute format('alter policy dept_jl on public.%I using %s with check %s', r.tablename, e, e);
  end loop;
end $$;
-- الأدلة: 312 مقارنة (52 جدولًا × زائر + 5 مستخدمين حقيقيين من الأقسام والأدوار المختلفة): 0 اختلاف في الصفوف المرئية.
-- زمن العدّ الكلي للجداول: 3161 → 435 مللي ث. الكتابة: محرر com_m يعدّل أنشطة قسمه، ونقل نشاط لقسم آخر مرفوض،
-- ومشاهِد daw_w لا يعدّل شيئًا من com_m (اختُبر داخل معاملة ملغاة).
-- التراجع: الصيغة القديمة أعلاه في التعليق (dept_ok(dept) بدل الاستدعاء الواحد).

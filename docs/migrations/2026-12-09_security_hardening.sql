-- 9/12/2026: تقوية أمان من تنبيهات Supabase (بلا تغيير في السلوك)
-- الحالة: مطبّقة على الإنتاج في 9/12/2026 (تحقق: دالتا Trigger مسحوبتان، وsearch_path مثبّت للدوال الأربع).
-- 1) دالتا Trigger كانتا قابلتين للاستدعاء عبر API من أي زائر؛ بقية دوال الـTrigger مسحوبة أصلًا.
revoke execute on function public.jl_dept_from_account() from public, anon, authenticated;
revoke execute on function public.jl_permit_fill_links() from public, anon, authenticated;
-- 2) تثبيت search_path لدوال الجلسات والأقسام (يمنع اختطاف المسار في دوال SECURITY DEFINER).
alter function public.pa_acc(text, boolean) set search_path = public, pg_temp;
alter function public.pa_acc_nr(text) set search_path = public, pg_temp;
alter function public.jl_row_dept(jsonb) set search_path = public, pg_temp;
alter function public.jl_secs() set search_path = public, pg_temp;

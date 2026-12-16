-- مطبّق 2026-12-16 (نبض دردشة Supabase): تحذيرا advisors، بلا تغيير سلوك أو صلاحية قراءة
alter function public.acct_req_dept(text) set search_path to 'public';
revoke execute on function public.wq_classify() from authenticated;   -- دالة trigger لا تُستدعى مباشرة
-- التراجع: alter function public.acct_req_dept(text) reset search_path;
--          grant execute on function public.wq_classify() to authenticated;

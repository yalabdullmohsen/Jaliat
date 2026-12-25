-- v714a (برنامج التطوير، الأمن): جلسات البوابة كانت محفوظة بنصها، فمن يقرأ الجدول يدخل باسم صاحبها. تُحفظ بصمتها (sha256) وحدها.
-- الرمز يبقى عند صاحبه كما هو، والجلسات القائمة تُبصم في المعاملة نفسها فلا يُطلب دخول جديد. دالة الرفع portal-upload تُنشر قبل هذا الملف (تقبل الحالتين).
create or replace function public.portal_session_hash() returns trigger language plpgsql set search_path to 'pg_catalog' as $$
begin new.token := encode(sha256(convert_to(new.token, 'UTF8')), 'hex'); return new; end $$;
revoke all on function public.portal_session_hash() from public, anon, authenticated;
lock table public.portal_sessions in share row exclusive mode;
update public.portal_sessions set token = encode(sha256(convert_to(token, 'UTF8')), 'hex') where length(token) = 48;
drop trigger if exists portal_session_hash on public.portal_sessions;
create trigger portal_session_hash before insert on public.portal_sessions for each row execute function public.portal_session_hash();
select private.fn_patch('public.pa_acc(text,boolean)'::regprocedure, 's.token = p_s', $q$s.token = encode(sha256(convert_to(p_s, 'UTF8')), 'hex')$q$);
select private.fn_patch('public.jl_acc_dept(text)'::regprocedure, 's.token = p_s', $q$s.token = encode(sha256(convert_to(p_s, 'UTF8')), 'hex')$q$);
select private.fn_patch('public.portal_logout(text)'::regprocedure, 'where token = p_s', $q$where token = encode(sha256(convert_to(p_s, 'UTF8')), 'hex')$q$);
do $m$ begin if exists (select 1 from public.portal_sessions where length(token) <> 64) then raise exception 'جلسة غير مبصومة'; end if; end $m$;

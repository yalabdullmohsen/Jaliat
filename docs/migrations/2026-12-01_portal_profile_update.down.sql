-- تراجع JL-PROFILE: حذف طلبات تحديث البيانات ودوالها (لا يمس بيانات الحسابات ولا سجل الآيبان؛ ما اعتُمد قبل التراجع يبقى مطبّقًا).
begin;
drop function if exists public.staff_profile_decide(uuid, boolean, text);
drop function if exists public.staff_profile_requests();
drop function if exists public.portal_me_profile_cancel(text);
drop function if exists public.portal_me_profile_request(text, jsonb);
drop function if exists public.portal_me_profile(text);
drop function if exists public.pa_mask(text);
drop function if exists public.pa_profile_check(jsonb, boolean);
drop function if exists public.pa_is_khatib(text);
drop function if exists public.pa_iban_ok(text);
drop function if exists public.pa_num(text);
drop table if exists public.portal_profile_requests;
commit;

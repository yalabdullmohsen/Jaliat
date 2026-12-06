-- 2026-12-06 (مطبّقة على nybuospfwbbtejvjivhd)
-- 1) JL-ATT: watheqa_docs.att_meta / att_text، مخزن wq-att وسياساته، الدالة wq_set_att_text (انظر HANDOVER «مرفقات كتب وثيقة»)
-- 2) JL-SR-UNAUTO: نسخة احتياطية jl_sr_unauto_bk_20261206 (393 خطبة معبّأة تلقائيًا) ثم حذفها من sermons بطلب يوسف
-- 3) JL-DIGITS: pa_digits تحوّل ٠-٩ و۰-۹ إلى 0-9 قبل حذف غير الأرقام؛ jlp_portal_signin تسجّل الرقم المدني في portal_login_log عند الفشل
create or replace function public.pa_digits(t text)
returns text language sql immutable set search_path to 'public', 'pg_temp'
as $$ select regexp_replace(translate(coalesce(t,''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '\D', '', 'g') $$;
-- 4) JL-COORD-KHATIB: «تحديث بياناتي» (portal_me_profile و portal_me_profile_request) مسموح للشيخ وللمنسق المسجّل خطيبًا:
--    if a.role <> 'شيخ' and not (a.role = 'منسق' and pa_is_khatib(a.civil)) then ...
--    وحساب عبد الرحيم عبد الرسيم (السريلانكية) صار «منسق» (حساب واحد لكل رقم مدني في الجالية: portal_accounts_civil_comm_key)
-- 5) JL-BOOKS (طلب يوسف): لا كتب للمنسق في البوابة، الأنشطة والتصاريح فقط:
--    portal_me_approval تُرجع دائمًا {ok:false,'عرض الكتب غير متاح في البوابة'}؛ حُذف 'book' من portal_me_permits و'subj' من approvals في portal_info

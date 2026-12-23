drop trigger if exists zz_permit_dates_guard on public.permits;
drop function if exists private.permit_dates_guard();
-- نصوص الرسائل: تُعاد بـ private.fn_patch بعكس الترتيب عند الحاجة

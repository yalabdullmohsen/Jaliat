-- رجوع JL-PERMIT-EPOCH: يزيل المشغلات والدوال وسجل منع التكرار ومفتاح permit_epoch (الواجهة تعود لنافذة 45 يومًا). لا يمس التصاريح ولا الإشعارات.
drop trigger if exists acts_permit_miss on public.acts;
drop trigger if exists watheqa_docs_permit_miss on public.watheqa_docs;
drop function if exists public.ev_permit_miss_acts();
drop function if exists public.ev_permit_miss_wq();
drop function if exists public.permit_check_act(text);
drop function if exists public.permit_missing(jsonb);
drop function if exists public.permit_appr_date(text);
drop function if exists public.permit_wq_date(text);
drop function if exists public.permit_doc_key(text);
drop function if exists public.permit_epoch_day();
drop table if exists public.permit_miss_log;
delete from public.settings where key = 'permit_epoch';

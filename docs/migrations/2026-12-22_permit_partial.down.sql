-- رجوع: يعيد القرار على مستوى الكتاب كله. أعد بعده تطبيق permit_auto ثم جزء permit_verdict من permit_pdf، ثم نسخ wq_classify وwqx_process وwqx_outcome وev_wq_doc وwq_docs_merge وwqx_review_settle من التهجيرات السابقة.
-- لا يُحذف سجل: صفوف «مستثنى» تعود «مراجعة» بسببها ودليلها.
drop trigger if exists permit_excluded_guard on public.permits; drop function if exists public.permit_excluded_guard();
drop trigger if exists wq_att_enqueue on public.watheqa_docs; drop function if exists public.wq_att_enqueue();
update public.permit_auto set state = 'review' where state = 'excluded';

-- v780e: كلفة مرشّحات وثيقة الثقيلة مسجلة بقيمتها الأقرب، فتُحسب الفحوص الرخيصة قبلها. permit_auto_run (كل دقيقة) من 251 إلى 88 ملّي ثانية بالنتيجة نفسها. لا تغيير في أي حكم. التراجع: 2026-12-28_v780e_down.sql
alter function public.wq_is_jaliyat(text, text) cost 5000;
alter function public.wq_mixed(text) cost 5000;
alter function private.wq_note_reply(public.watheqa_docs) cost 20000;

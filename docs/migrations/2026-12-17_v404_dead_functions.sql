-- الحالة: لم يُطبَّق بعد، بانتظار تأكيد يوسف للحذف.
-- v404 (17/12/2026): حذف 19 دالة لا يستدعيها شيء. لا جدول ولا بيانات تُمس.
-- الدليل: لا ذكر لها في الواجهة والبوابة والجسر والدوال الخادمية، ولا في أي دالة حية أخرى أو سياسة أو مشغّل أو عرض أو قيد أو مهمة مجدولة، ولا استدعاء في سجل آخر 24 ساعة.
--   التقرير الشهري للمنسقين (أُلغي 16/12/2026)، روابط الخطباء من المنسق (أُزيلت من البوابة 28/10/2026)، استيراد الخطب القديم (تم مرة واحدة، والجدول باقٍ)،
--   tx_links (النسخة الأولى غير المستعملة)، wqx_rel (مرشّح صلة ثانٍ يخالف قاعدة المرشّح الوحيد wq_is_jaliyat)، ودوال قياس وتعبئة لمرة واحدة.
-- الاسترجاع: 2026-12-17_v404_dead_functions.down.sql
drop function if exists public.tx_links(p_no text, p_wid text, p_rq uuid, p_comm text, p_at date);
drop function if exists public.portal_me_report(p_s text, p jsonb);
drop function if exists public.portal_report(p_token text, p jsonb);
drop function if exists public.portal_me_khatib_links(p_s text);
drop function if exists public.jlm_portal_me_khatib_links(p_s text);
drop function if exists public.sermon_import_commit(p_rows jsonb, p_dry boolean);
drop function if exists public.sermon_import_promote(p_dry boolean);
drop function if exists public.sermon_import_promote_other(p_dry boolean);
drop function if exists public.jlm_sermon_import_commit(p_rows jsonb, p_dry boolean);
drop function if exists public.jlm_sermon_import_promote(p_dry boolean);
drop function if exists public.jlm_sermon_import_promote_other(p_dry boolean);
drop function if exists public.sermon_import_guard();
drop function if exists public.acts_no_approval();
drop function if exists public.jlm_acts_no_approval();
drop function if exists public.wqx_rel(t text, p_dept text);
drop function if exists public.wqx_backfill(p_limit integer);
drop function if exists private.wq_dir_fp_take(p_run text, p_phase text);
drop function if exists private.wq_kind_fp_take(p_run text, p_phase text);
drop function if exists public.sla_span(p_key text, p_base date, p_fb integer);

-- فهرس مطابق تمامًا لـ watheqa_no على العمود نفسه
drop index if exists public.watheqa_docs_no_idx;

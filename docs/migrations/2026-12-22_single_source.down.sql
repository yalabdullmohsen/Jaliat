-- تراجع: يزيل المحفّزات والدوال والعرض. العمودان mosque_id وkh_id وسجل المصادر تبقى (لا حذف بيانات).
drop trigger if exists k_kh_mosque on public.khatibs; drop trigger if exists k_rec_kh on public.sermon_recs; drop trigger if exists t_refs_source on public.refs;
drop trigger if exists b_act_gov on public.acts; drop trigger if exists g_act_del on public.acts; drop trigger if exists g_kh_del on public.khatibs;
alter table public.khatibs drop constraint if exists khatibs_mosque_fk; alter table public.sermon_recs drop constraint if exists sermon_recs_kh_fk;
grant insert, update, delete on public.watheqa_docs to authenticated;
do $$ declare s text; a int; b int; begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('injaz-person-sync'); end if;
  s := pg_get_functiondef('public.radar_items()'::regprocedure); a := position('  -- 10) تعارض' in s); b := position(E'q.n > 0;\nend' in s);
  if a > 0 and b > 0 then execute left(s, a - 1) || substr(s, b + 9); end if;
  execute replace(pg_get_functiondef('public.wqx_reconcile()'::regprocedure), E'  perform public.wqx_review_settle();\n', '');
  execute replace(pg_get_functiondef('public.health_check()'::regprocedure), E'  seen := seen || private.health_more();\n', '');
end $$;
drop function if exists public.source_conflicts(); drop function if exists public.wqx_review_pending(); drop function if exists public.wqx_review_settle(); drop function if exists private.health_more();
drop function if exists private.kh_mosque_ref(); drop function if exists private.rec_kh_ref(); drop function if exists private.ref_source_sync(); drop function if exists private.act_mosque_gov(); drop function if exists private.source_delete_guard();
drop function if exists private.rec_kh_find(text, text, text, text); drop function if exists private.mosque_find(text, text, text); drop function if exists private.word_set(text); drop function if exists private.mosque_key(text);

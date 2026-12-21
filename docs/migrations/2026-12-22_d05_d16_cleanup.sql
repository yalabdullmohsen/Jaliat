-- D-05 وD-16 (موافقة يوسف 22/12/2026). بلا CASCADE: أي اعتماد خفي يوقف العملية كاملة.
-- D-05: 25 جدول نسخ قديمة (bk_* وperm_backup_*) حُفظت في private.archive_d05 وطوبق استرجاعها بالبصمة قبل الحذف.
-- D-16: 10 دوال بلا أي مستدعٍ (القاعدة والمستودع والدوال الطرفية وpg_stat_statements منذ 18/10/2026).
do $do$
declare r record; k int := 0; s text;
begin
  for r in select a.tbl, a.sum from private.archive_d05 a order by 1 loop
    execute format('select md5(coalesce(string_agg(to_jsonb(t)::text, chr(10) order by to_jsonb(t)::text), '''')) from private.%I t', r.tbl) into s;
    if s is distinct from r.sum then raise exception 'changed since archive: %', r.tbl; end if;
    execute format('drop table private.%I', r.tbl); k := k + 1;
  end loop;
  if k <> 25 then raise exception 'expected 25, got %', k; end if;
end $do$;
drop function private.name_tok(text);
drop function public.finance_totals(text,text);
drop function public.jl_rec_min();
drop function public.person_lookup(text);
drop function public.radar_sla(text);
drop function public.reward_month_sha(text,text);
drop function public.si_nameok(text,text);
drop function public.wq_kind_review();
drop function public.wqx_drafts();
drop function public.wqx_review_list(text,integer);

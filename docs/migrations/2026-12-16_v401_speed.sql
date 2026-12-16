-- v401 (16/12/2026): تسريع بلا تغيير في النتائج (قورنت المخرجات قبل وبعد).
-- 1) صندوق البوابة كان يحسب تغطية الدروس كلها من جديد لكل رد تجديد (نحو 65 مث للرد). الآن مرة واحدة لكل الردود.
create or replace function public.lesson_due_in(p_dept text, p_docs text[]) returns table(doc text, act text, until date, due boolean, pid text, pno text, pu date, by_act text, by_n text)
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with td as (select (now() at time zone 'Asia/Kuwait')::date d),
  docs as (select x->>'no' no, max(x->>'end')::date e from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when p_dept = 'com_m' then 'docs' else p_dept || ':docs' end and x->>'end' ~ '^\d{4}-\d\d-\d\d$' and (p_docs is null or x->>'no' = any (p_docs)) group by 1),
  a as materialized (select a.id, a.data->>'n' n, d.no, d.e from acts a join docs d on d.no = a.data->>'doc' where a.dept = p_dept and coalesce(a.data->>'status', '') not in ('ملغى', 'مؤجل')),
  c as materialized (select * from lesson_cover(p_dept, (select coalesce(array_agg(id), '{}') from a)))
  select a.no, a.id, greatest(a.e, c.until), greatest(a.e, c.until) <= td.d + 14, coalesce(c.pid, p.id::text), coalesce(c.pno, p.no), case when c.pno is not null then c.until else p.until end, coalesce(c.by_act, a.id), coalesce(c.by_n, a.n)
    from a cross join td left join c on c.act = a.id left join lateral (select id, no, until from permits p where p.act_id = a.id and not coalesce(p.revoked, false) and p.until >= td.d order by p.until desc limit 1) p on c.act is null $f$;
create or replace function public.lesson_due(p_dept text, p_doc text default null) returns table(doc text, act text, until date, due boolean, pid text, pno text, pu date, by_act text, by_n text)
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$ select * from public.lesson_due_in(p_dept, case when p_doc is not null then array[p_doc] end) $f$;
/* الموافقات التي لم يحن تجديدها من قائمة: نفس قاعدة doc_renew_why */
create or replace function public.docs_not_due(p_dept text, p_docs text[]) returns text[] language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select coalesce(array_agg(c.no), '{}') from (select distinct unnest(p_docs) no) c
    left join (select doc, bool_or(due) due from public.lesson_due_in(p_dept, p_docs) group by doc) z on z.doc = c.no
   where case when z.doc is not null then not coalesce(z.due, false)
     else exists (select 1 from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when p_dept = 'com_m' then 'docs' else p_dept || ':docs' end and x->>'no' = c.no and x->>'end' ~ '^\d{4}-\d\d-\d\d$' and (x->>'end')::date > (now() at time zone 'Asia/Kuwait')::date + 14) end $f$;
revoke all on function public.lesson_due_in(text, text[]), public.docs_not_due(text, text[]) from public, anon, authenticated;
grant execute on function public.lesson_due_in(text, text[]), public.docs_not_due(text, text[]) to jl_portal;
select private.fn_patch('public.jlm_staff_portal_inbox()'::regprocedure, $a$declare td date := (now() at time zone 'Asia/Kuwait')::date;$a$, $a$declare td date := (now() at time zone 'Asia/Kuwait')::date; early text[];$a$);
select private.fn_patch('public.jlm_staff_portal_inbox()'::regprocedure, $a$  return (select coalesce(jsonb_agg(x order by x->>'at'), '[]') from ($a$, $a$  early := public.docs_not_due(public.cur_dept(), (select coalesce(array_agg(ra.doc_no), '{}') from renew_answers ra where ra.answer = 'نعم' and pa_renew_req(ra.doc_no) is null));
  return (select coalesce(jsonb_agg(x order by x->>'at'), '[]') from ($a$);
select private.fn_patch('public.jlm_staff_portal_inbox()'::regprocedure, $a$doc_renew_why(public.cur_dept(), ra.doc_no) is null$a$, $a$ra.doc_no <> all (early)$a$);
-- 2) مركز المعاملات ولوحة رئيس القسم: بحث مترابط لكل رابط صار ربطًا واحدًا
select private.fn_patch('public.tx_rows(text)'::regprocedure, $a$join W v on v.id = y.id where v.id is distinct from (select x.wid from X x where x.ref = y.ref)$a$, $a$join W v on v.id = y.id join X xx on xx.ref = y.ref where v.id is distinct from xx.wid$a$);
-- 3) الرابط الواحد بأكثر من سبب كان سببه المعروض يتغير عشوائيًا بين نداء وآخر؛ ثُبّت الترتيب
select private.fn_patch('public.tx_rows(text)'::regprocedure, $a$order by e.ref, e.t, e.id, case e.st when 'مؤكد' then 0 else 1 end) d$a$, $a$order by e.ref, e.t, e.id, case e.st when 'مؤكد' then 0 else 1 end, e.via) d$a$);

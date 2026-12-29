-- v820b (واقعة 2610-0775): الجهة كتبت رقم كتابنا بخطأ مطبعي «0686-2609» والصحيح 2609-6861، فبقيت الموافقة بلا كتاب ولم يصدر تصريحها.
-- الربط يلزمه كل هذا معًا: موضوع مطابق حرفيًا، والشهر نفسه، وثلاثة أرقام متتالية من الرقم، وكتاب واحد لا ثاني له. والربط تقديري (match) يؤكده الموظف قبل أي إصدار، فلا تضيع الموافقة ولا يصدر شيء بالظن
do $do$ declare d text := pg_get_functiondef('public.wq_link_parents(boolean)'::regprocedure); a text := $x$  get diagnostics n = row_count; return n + m;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v820b: wq_link_parents ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$  get diagnostics n = row_count; m := m + n;
  -- رقمنا في الرد بخطأ مطبعي: يُعرف بالموضوع نفسه والشهر وثلاثة أرقام متتالية، ولكتاب واحد فقط
  with c as (select w.id iid, o.id oid, count(*) over (partition by w.id) k from watheqa_docs w join watheqa_docs o on o.dir = 'out' and o.dept = w.dept and o.no ~ '^\d{4}-\d{4}$' and private.pa_cmp(o.subj) = private.pa_cmp(w.subj) and length(private.pa_cmp(o.subj)) > 12
      and permit_wq_date(o.doc_date) between permit_wq_date(w.doc_date) - 60 and permit_wq_date(w.doc_date)
    where w.dir = 'in' and w.parent is null and w.kind in ('موافقة', 'رد', 'رفض') and cardinality(w.refs) = 1
      and split_part(w.refs[1], '-', 2) = split_part(o.no, '-', 1) and (strpos(split_part(w.refs[1], '-', 1), left(split_part(o.no, '-', 2), 3)) > 0 or strpos(split_part(w.refs[1], '-', 1), right(split_part(o.no, '-', 2), 3)) > 0))
  update watheqa_docs w set parent = c.oid, parent_by = 'match' from c where w.id = c.iid and c.k = 1;
  get diagnostics n = row_count; return n + m;$x$); end $do$;

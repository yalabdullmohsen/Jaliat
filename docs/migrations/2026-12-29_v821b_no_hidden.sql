-- v821b: (1) التصريح الساري يظهر للمنسق في البوابة ولو انتهت مدة نشاطه المسجل (JL-20261224-001 كان مخفيًا)، إلا الملغى والموقوف. (2) موافقة وصلت ولم يُعرف كتابنا تظهر في «البيانات الناقصة» فلا تضيع (2610-0775)
do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('public.portal_me_permits', $x$(p.act_id = any(ids) or ($x$, $x$(p.act_id = any(ids) or a.role <> 'شيخ' and ac.dept = a.dept and ac.data->>'comm' in (a.comm, nullif(public.pa_family(a.comm), '')) and coalesce(ac.data->>'status', '') not in ('ملغى', 'موقوف') or ($x$),
    ('public.source_conflicts', $x$  union all select 'act_hall',$x$, $x$  union all select 'wq_orphan', 'موافقة وصلت ولم يُعرف كتابنا', w.dept, w.no, concat_ws('، ', w.subj, 'بتاريخ ' || w.doc_date), 'افتح الرد في صفحة وثيقة واربطه بكتابنا ليصدر تصريحه', 'wq', w.id
    from public.watheqa_docs w where w.dir = 'in' and w.dept = public.cur_dept() and w.kind = 'موافقة' and w.parent is null and public.permit_wq_date(w.doc_date) >= current_date - 180 and w.subj ~ 'درس|دروس|محاضر|دور|حلق' and w.subj !~ 'حجز'
      and not exists (select 1 from public.permits p left join public.acts a on a.id = p.act_id where p.dept = w.dept and w.no in (p.data->'book'->>'no', p.data->'auto'->>'reply', a.data->>'doc'))
  union all select 'act_hall',$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v821b: % ليست كما هو متوقع: %', r.fn, left(r.a, 60); end if;
    execute replace(d, r.a, r.b); end loop; end $do$;

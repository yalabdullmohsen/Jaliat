-- v823b: صفحة «البيانات الناقصة» والرادار: 5.7 ثانية بعد v818c. تأشيرات الكتاب تُقرأ مرة لا لكل تصريح
do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('private.permit_late_replies', $x$  with x as materialized ($x$, $x$  /* تأشيرات كل كتاب تُقرأ مرة واحدة، ولكتاب تحرّك بعد صدور تصريحه وحده (كانت تُقرأ لكل تصريح: 2.7 ثانية) */
  with lt as materialized (select l.id, l.dept, l.no, l.actions, min(p.issued_at) i from public.permits p join public.watheqa_docs l on l.dept = p.dept and l.dir = 'out' and l.no = p.data->'book'->>'no'
      where p.dept = any(p_depts) and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and l.actions ~ '(عتذر|تعذر|عدم|رفض|تعارض|يوجد|عدا|استثن|الغاء|إلغاء)' group by l.id, l.dept, l.no, l.actions),
  nt as materialized (select lt.id lid, y.d, y.note from (select * from lt where (select max(g[1]) from regexp_matches(lt.actions, '(20\d\d/\d\d/\d\d)', 'g') g) >= to_char(lt.i at time zone 'Asia/Kuwait', 'YYYY/MM/DD') offset 0) lt, lateral private.wq_notes(lt.actions) y where not y.own and y.note ~ '(عتذر|تعذر|عدم|رفض|تعارض|يوجد|عدا|استثن|الغاء|إلغاء)'),
  x as materialized ($x$),
    ('private.permit_late_replies', $x$  join lateral (select y.d, y.note from private.wq_notes(l.actions) y where not y.own and y.note ~ '(عتذر|تعذر|عدم|رفض|تعارض|يوجد|عدا|استثن|الغاء|إلغاء)' and y.d >= (p.issued_at at time zone 'Asia/Kuwait')::date) z on true
$x$, $x$  join nt z on z.lid = l.id and z.d >= (p.issued_at at time zone 'Asia/Kuwait')::date
$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v823b: % ليست كما هو متوقع: %', r.fn, left(r.a, 60); end if;
    execute replace(d, r.a, r.b); end loop; end $do$;

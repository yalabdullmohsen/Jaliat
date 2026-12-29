-- v818c: تأشيرة رفض أو استثناء تصل على كتابنا بعد صدور التصريح تظهر في «تصريح ساري ووصل على كتابه رد يخالفه»
do $do$ declare d text := pg_get_functiondef('private.permit_late_replies(text[])'::regprocedure); a text := $x$     or e.d < x.until and coalesce(r.d, 'ok') = 'ok' and x.kind is distinct from 'رفض'
$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v818c: permit_late_replies ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$     or e.d < x.until and coalesce(r.d, 'ok') = 'ok' and x.kind is distinct from 'رفض'
  union all
  -- v818c: صدر التصريح من الموافقة المكتوبة، ثم كتبت الجهة على كتابنا نفسه تأشيرة ترجع عنها أو تستثني درسه: يُنبَّه الموظف، ولا يُلغى شيء تلقائيًا
  select p.dept, p.id, p.no, l.no || ' تأشيرة ' || to_char(z.d, 'DD/MM/YYYY'), coalesce(nullif(q.r->>'why', ''), 'تأشيرة الجهة تستثني هذا الموعد') || ': «' || left(z.note, 120) || '»'
  from public.permits p join public.watheqa_docs l on l.dept = p.dept and l.dir = 'out' and l.no = p.data->'book'->>'no'
  join public.acts a on a.id = p.act_id and a.dept = p.dept left join public.mosques_n m on m.dept = p.dept and m.id = a.data->>'mosque'
  join lateral (select y.d, y.note from private.wq_notes(l.actions) y where not y.own and y.note ~ '(عتذر|تعذر|عدم|رفض|تعارض|يوجد|عدا|استثن|الغاء|إلغاء)' and y.d >= (p.issued_at at time zone 'Asia/Kuwait')::date) z on true
  join lateral (select public.permit_read(z.note, (select coalesce(jsonb_agg(private.pa_row_info(p.dept, array[l.no], w.n, w.seg) order by w.n), '[]') from private.pa_rows(l.body) w))->'rows'->(w0.n::text) r
    from private.pa_rows(l.body) w0 where private.pa_match(w0.seg, a.data->>'lect', m.name, private.pa_int_days(a.data), a.data->>'time') order by w0.n limit 1) q on true
  where p.dept = any(p_depts) and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and q.r->>'d' in ('no', 'time')
    and not coalesce(p.data->'seen_replies' ? (l.no || ' تأشيرة ' || to_char(z.d, 'DD/MM/YYYY')), false)
$x$); end $do$;

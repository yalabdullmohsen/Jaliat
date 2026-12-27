-- v768a: «الرادار» وفحص تعارض السجلات كانا يأخذان أكثر من ثانية عند كل فتح. النتيجة نفسها: قورنت القديمة بالجديدة على كل الأزواج (23 كتابًا وردًا، الفرق صفر).
-- لا يمس صفًا ولا صلاحية ولا قاعدة حكم. التراجع: 2026-12-28_v768a_down.sql
create or replace function private.permit_late_replies(p_depts text[]) returns table(dept text, permit_id uuid, permit_no text, reply_no text, why text)
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $function$
  with x as materialized (
    select p.dept, p.id, p.no, p.until, l.id lid, w.id wid, w.no rno, w.kind, l.body lb, w.body wb, w.actions, w.att_text, l.no lno, a.data ad, m.name mname
    from public.permits p
    join public.watheqa_docs l on l.dept = p.dept and l.dir = 'out' and l.no = p.data->'book'->>'no'
    join public.watheqa_docs w on w.parent = l.id and w.dir = 'in' and w.dept = p.dept and coalesce(w.body, '') <> ''
    join public.acts a on a.id = p.act_id and a.dept = p.dept
    left join public.mosques_n m on m.dept = p.dept and m.id = a.data->>'mosque'
    where p.dept = any(p_depts) and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date
      and w.no is distinct from p.data->'auto'->>'reply' and not coalesce(p.data->'seen_replies' ? w.no, false)),
  /* كل كتاب يُقسم إلى دروسه مرة، وكل رد يُقرأ مرة، مهما كثرت تصاريحه (كان يُقرأ لكل تصريح ولكل درس: ثانية كاملة عند كل فتح) */
  lr as materialized (select z.lid, y.n, y.seg from (select distinct on (x.lid) x.lid, x.lb from x) z, lateral private.pa_rows(z.lb) y),
  rd as materialized (select z.wid, public.permit_read(z.wb, (select coalesce(jsonb_agg(private.pa_row_info(z.dept, array[z.lno], lr.n, lr.seg) order by lr.n), '[]') from lr where lr.lid = z.lid), concat_ws(E'\n', z.actions, z.att_text))->'rows' rows
    from (select distinct on (x.wid) x.* from x) z)
  select x.dept, x.id, x.no, x.rno,
         case when r.d in ('no', 'time', 'retime') then coalesce(nullif(r.why, ''), 'الرد يستثني هذا الموعد') when x.kind = 'رفض' then 'الرد اعتذار عن الكتاب كله'
              else 'الرد يحدد نهاية أقرب: ' || to_char(e.d, 'DD/MM/YYYY') end
  from x
  join rd on rd.wid = x.wid
  left join lateral (select rd.rows->(z.n::text)->>'d' d, rd.rows->(z.n::text)->>'why' why from lr z
    where z.lid = x.lid and private.pa_match(z.seg, x.ad->>'lect', x.mname, private.pa_int_days(x.ad), x.ad->>'time') order by z.n limit 1) r on true
  left join lateral (select private.iso_date(g[3] || '-' || lpad(g[2], 2, '0') || '-' || lpad(g[1], 2, '0')) d
    from regexp_match(public.wqx_norm(x.wb), 'من\s+(?:تاريخ\s*:?\s*)?\d{1,2}/\d{1,2}/20\d\d\s*م?\s*الي\s+(\d{1,2})/(\d{1,2})/(20\d\d)') g) e on true
  where r.d in ('no', 'time', 'retime')
     or x.kind = 'رفض' and (select count(*) from lr where lr.lid = x.lid) <= 1
     or e.d < x.until and coalesce(r.d, 'ok') = 'ok' and x.kind is distinct from 'رفض'
$function$;
select private.fn_patch('public.source_conflicts()'::text,
  $a$(select distinct on (dp, no) * from dc order by dp, no) z where not exists (select 1 from public.watheqa_docs w where w.dept = z.dp and w.no in (z.no, private.wq_no_base(z.no), regexp_replace(z.no, '-\d{1,3}$', '')))$a$::text,
  $b$(select distinct on (dp, no) *, array[no, private.wq_no_base(no), regexp_replace(no, '-\d{1,3}$', '')] ns from dc order by dp, no) z where not exists (select 1 from public.watheqa_docs w where w.dept = z.dp and w.no = any(z.ns))$b$::text);

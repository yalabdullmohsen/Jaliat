-- تراجع v768a: النص السابق حرفيًا
CREATE OR REPLACE FUNCTION private.permit_late_replies(p_depts text[])
 RETURNS TABLE(dept text, permit_id uuid, permit_no text, reply_no text, why text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  with x as materialized (
    select p.dept, p.id, p.no, p.until, w.no rno, w.kind, l.body lb, w.body wb, w.actions, w.att_text, l.no lno, a.data ad, m.name mname
    from public.permits p
    join public.watheqa_docs l on l.dept = p.dept and l.dir = 'out' and l.no = p.data->'book'->>'no'
    join public.watheqa_docs w on w.parent = l.id and w.dir = 'in' and w.dept = p.dept and coalesce(w.body, '') <> ''
    join public.acts a on a.id = p.act_id and a.dept = p.dept
    left join public.mosques_n m on m.dept = p.dept and m.id = a.data->>'mosque'
    where p.dept = any(p_depts) and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date
      and w.no is distinct from p.data->'auto'->>'reply' and not coalesce(p.data->'seen_replies' ? w.no, false))
  select x.dept, x.id, x.no, x.rno,
         case when r.d in ('no', 'time', 'retime') then coalesce(nullif(r.why, ''), 'الرد يستثني هذا الموعد') when x.kind = 'رفض' then 'الرد اعتذار عن الكتاب كله'
              else 'الرد يحدد نهاية أقرب: ' || to_char(e.d, 'DD/MM/YYYY') end
  from x
  left join lateral (select v->>'d' d, v->>'why' why from private.pa_rows(x.lb) z,
      lateral (select public.permit_read(x.wb, (select coalesce(jsonb_agg(private.pa_row_info(x.dept, array[x.lno], y.n, y.seg) order by y.n), '[]') from private.pa_rows(x.lb) y), concat_ws(E'\n', x.actions, x.att_text))->'rows'->(z.n::text) v) q
    where private.pa_match(z.seg, x.ad->>'lect', x.mname, private.pa_int_days(x.ad), x.ad->>'time') limit 1) r on true
  left join lateral (select private.iso_date(g[3] || '-' || lpad(g[2], 2, '0') || '-' || lpad(g[1], 2, '0')) d
    from regexp_match(public.wqx_norm(x.wb), 'من\s+(?:تاريخ\s*:?\s*)?\d{1,2}/\d{1,2}/20\d\d\s*م?\s*الي\s+(\d{1,2})/(\d{1,2})/(20\d\d)') g) e on true
  where r.d in ('no', 'time', 'retime')
     or x.kind = 'رفض' and (select count(*) from private.pa_rows(x.lb)) <= 1
     or e.d < x.until and coalesce(r.d, 'ok') = 'ok' and x.kind is distinct from 'رفض'
$function$;
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure);
  a text := $a$(select distinct on (dp, no) *, array[no, private.wq_no_base(no), regexp_replace(no, '-\d{1,3}$', '')] ns from dc order by dp, no) z where not exists (select 1 from public.watheqa_docs w where w.dept = z.dp and w.no = any(z.ns))$a$;
  b text := $b$(select distinct on (dp, no) * from dc order by dp, no) z where not exists (select 1 from public.watheqa_docs w where w.dept = z.dp and w.no in (z.no, private.wq_no_base(z.no), regexp_replace(z.no, '-\d{1,3}$', '')))$b$;
begin if strpos(d, a) = 0 then raise exception 'v768a down: النص المتوقع غير موجود'; end if; execute replace(d, a, b); end $do$;

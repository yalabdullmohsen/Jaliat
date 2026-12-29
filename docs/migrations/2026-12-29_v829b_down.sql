-- تراجع v829b: نصوص الدوال كما كانت قبله
CREATE OR REPLACE FUNCTION private.act_coord_diff(p_depts text[])
 RETURNS TABLE(dept text, act_id text, n text, lect text, doc text, comm text, book_comm text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  with co as materialized (select f.dept dp, e->>'comm' cm, right(regexp_replace(coalesce(e->>'phone', ''), '\D', '', 'g'), 8) ph
      from public.refs f, jsonb_array_elements(case when jsonb_typeof(f.data->'list') = 'array' then f.data->'list' else '[]' end) e
      where f.dept = any(p_depts) and regexp_replace(f.id, '^.*:', '') = 'coords' and coalesce(e->>'status', '') <> 'سابق' and coalesce(e->>'comm', '') <> ''),
    la as materialized (select a.dept dp, a.id, a.data d, substring(a.data->>'doc' from '^\d{4}-\d+') no from public.acts a
      where a.dept = any(p_depts) and a.data->>'status' = 'مجدول' and a.data->>'doc' ~ '^\d{4}-\d+' and coalesce(a.data->>'comm', '') <> ''),
    bk as materialized (select w.dept dp, w.no, array(select distinct right(m[1], 8) from regexp_matches(translate(concat_ws(' ', w.body, w.actions::text, w.att_text), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '(?:^|\D)((?:965)?[4-9]\d{7})(?!\d)', 'g') m) phs
      from public.watheqa_docs w where w.dir = 'out' and (w.dept, w.no) in (select la.dp, la.no from la)),
    hit as (select la.dp, la.id, la.d, array_agg(distinct co.cm) cms from la join bk on bk.dp = la.dp and bk.no = la.no join co on co.dp = la.dp and co.ph = any(bk.phs) where co.ph <> '' group by la.dp, la.id, la.d)
  select h.dp, h.id, h.d->>'n', h.d->>'lect', h.d->>'doc', h.d->>'comm', array_to_string(h.cms, '، ') from hit h where not (h.d->>'comm' = any(h.cms))
    and h.d->'coord_ok' is distinct from jsonb_build_object('comm', h.d->>'comm', 'doc', h.d->>'doc') $function$;
CREATE OR REPLACE FUNCTION private.pa_match(p_seg text, p_lect text, p_mosque text, p_days integer[], p_time text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare s text := p_seg; w text; m text := private.pa_cmp(regexp_replace(btrim(coalesce(p_mosque, '')), '^(مسجد|جامع)\s+', '')); t text := private.pa_cmp(p_time); any_l boolean := false;
begin
  if coalesce(m, '') = '' or t = '' or cardinality(p_days) = 0 then return false; end if;
  for w in select private.pa_cmp(x) from regexp_split_to_table(coalesce(p_lect, ''), '\s*[/،]\s*|\s+و\s+') x loop
    continue when w = ''; any_l := true; if strpos(s, w) = 0 then return false; end if; s := replace(s, w, '|'); end loop;
  if not any_l or strpos(s, m) = 0 then return false; end if; s := replace(s, m, '|');
  if strpos(s, t) = 0 then return false; end if;
  return private.pa_days(replace(s, t, '|')) = p_days;
end $function$;
CREATE OR REPLACE FUNCTION private.permit_late_replies(p_depts text[])
 RETURNS TABLE(dept text, permit_id uuid, permit_no text, reply_no text, why text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  /* تأشيرات كل كتاب تُقرأ مرة واحدة، ولكتاب تحرّك بعد صدور تصريحه وحده (كانت تُقرأ لكل تصريح: 2.7 ثانية) */
  with lt as materialized (select l.id, l.dept, l.no, l.actions, min(p.issued_at) i from public.permits p join public.watheqa_docs l on l.dept = p.dept and l.dir = 'out' and l.no = p.data->'book'->>'no'
      where p.dept = any(p_depts) and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and l.actions ~ '(عتذر|تعذر|عدم|رفض|تعارض|يوجد|عدا|استثن|الغاء|إلغاء)' group by l.id, l.dept, l.no, l.actions),
  nt as materialized (select lt.id lid, y.d, y.note from (select * from lt where (select max(g[1]) from regexp_matches(lt.actions, '(20\d\d/\d\d/\d\d)', 'g') g) >= to_char(lt.i at time zone 'Asia/Kuwait', 'YYYY/MM/DD') offset 0) lt, lateral private.wq_notes(lt.actions) y where not y.own and y.note ~ '(عتذر|تعذر|عدم|رفض|تعارض|يوجد|عدا|استثن|الغاء|إلغاء)'),
  x as materialized (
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
  union all
  -- v818c: صدر التصريح من الموافقة المكتوبة، ثم كتبت الجهة على كتابنا نفسه تأشيرة ترجع عنها أو تستثني درسه: يُنبَّه الموظف، ولا يُلغى شيء تلقائيًا
  select p.dept, p.id, p.no, l.no || ' تأشيرة ' || to_char(z.d, 'DD/MM/YYYY'), coalesce(nullif(q.r->>'why', ''), 'تأشيرة الجهة تستثني هذا الموعد') || ': «' || left(z.note, 120) || '»'
  from public.permits p join public.watheqa_docs l on l.dept = p.dept and l.dir = 'out' and l.no = p.data->'book'->>'no'
  join public.acts a on a.id = p.act_id and a.dept = p.dept left join public.mosques_n m on m.dept = p.dept and m.id = a.data->>'mosque'
  join nt z on z.lid = l.id and z.d >= (p.issued_at at time zone 'Asia/Kuwait')::date
  join lateral (select public.permit_read(z.note, (select coalesce(jsonb_agg(private.pa_row_info(p.dept, array[l.no], w.n, w.seg) order by w.n), '[]') from private.pa_rows(l.body) w))->'rows'->(w0.n::text) r
    from private.pa_rows(l.body) w0 where private.pa_match(w0.seg, a.data->>'lect', m.name, private.pa_int_days(a.data), a.data->>'time') order by w0.n limit 1) q on true
  where p.dept = any(p_depts) and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and q.r->>'d' in ('no', 'time')
    and not coalesce(p.data->'seen_replies' ? (l.no || ' تأشيرة ' || to_char(z.d, 'DD/MM/YYYY')), false)
$function$;
CREATE OR REPLACE FUNCTION public.portal_me_permits(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); me jsonb := jlp_portal_me(p_s); ids text[]; td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;
  return jsonb_build_object('ok', true, 'pending', public.pa_permit_pending(case when a.role = 'شيخ' then null else a.comm end, ids, a.dept), 'permits', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'no', p.no, 'code', p.code, 'act', p.act_id,
      'kind', coalesce(nullif(p.data->>'kind', ''), ac.data->>'type', 'درس ديني'),
      'place', p.data->>'mosque', 'topic', coalesce(nullif(p.data->>'topic', ''), ac.data->>'title'), 'sheikh', p.data->>'sheikh', 'lang', p.data->>'lang',
      'date', p.data->>'date', 'own', case when (coalesce(p.data->>'prayer', '') <> '' and coalesce(ac.data->>'time', '') <> '' and strpos(replace(p.data->>'time', ' ', ''), replace(ac.data->>'time', ' ', '')) = 0 or jsonb_typeof(p.data->'days') = 'array' and p.data->'days' <> '[]' and jsonb_typeof(ac.data->'days') = 'array' and not coalesce((ac.data->>'daily')::boolean, false) and not (p.data->'days' @> (ac.data->'days') and ac.data->'days' @> (p.data->'days'))) then true end, 'days', case when (coalesce(p.data->>'prayer', '') <> '' and coalesce(ac.data->>'time', '') <> '' and strpos(replace(p.data->>'time', ' ', ''), replace(ac.data->>'time', ' ', '')) = 0 or jsonb_typeof(p.data->'days') = 'array' and p.data->'days' <> '[]' and jsonb_typeof(ac.data->'days') = 'array' and not coalesce((ac.data->>'daily')::boolean, false) and not (p.data->'days' @> (ac.data->'days') and ac.data->'days' @> (p.data->'days'))) then p.data->'days' else coalesce(ac.data->'days', p.data->'days') end, 'daily', ac.data->'daily', 'time', case when (coalesce(p.data->>'prayer', '') <> '' and coalesce(ac.data->>'time', '') <> '' and strpos(replace(p.data->>'time', ' ', ''), replace(ac.data->>'time', ' ', '')) = 0 or jsonb_typeof(p.data->'days') = 'array' and p.data->'days' <> '[]' and jsonb_typeof(ac.data->'days') = 'array' and not coalesce((ac.data->>'daily')::boolean, false) and not (p.data->'days' @> (ac.data->'days') and ac.data->'days' @> (p.data->'days'))) then coalesce(nullif(p.data->>'prayer', ''), p.data->>'time') else coalesce(nullif(ac.data->>'time', ''), p.data->>'time') end, 'dur', p.data->>'dur',
      'ext', nullif(p.data->>'ext_path', '') is not null, 'url', case when coalesce(p.revoked, false) then null else p.data->>'ext_url' end,
      'issued', (p.issued_at at time zone 'Asia/Kuwait')::date, 'until', p.until,
      'status', case when coalesce(p.revoked, false) then 'ملغى' when p.until < td then 'منتهٍ' else 'ساري' end) order by p.until desc, p.no, p.id), '[]')
    from permits p left join acts ac on ac.id = p.act_id where p.until >= td and not coalesce(p.revoked, false)
      and (p.act_id = any(ids) or a.role <> 'شيخ' and ac.dept = a.dept and ac.data->>'comm' in (a.comm, nullif(public.pa_family(a.comm), '')) and coalesce(ac.data->>'status', '') not in ('ملغى', 'موقوف') or (a.role = 'شيخ' and coalesce(p.act_id, '') = '' and pa_lect_match(p.data->>'sheikh', a.name)))));
end $function$;
create or replace function private.pa_cmp(p text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as $f$ select regexp_replace(public.wqx_norm(p), '[^ء-ي0-9]', '', 'g') $f$;
do $down$ declare d text := pg_get_functiondef('private.pa_cell(text,text)'::regprocedure); a text := $a$from (select distinct m.area from public.mosques_n m where m.dept = p_dept) q) z where case when length(a) > 2 and strpos(c, a) > 0 then c ~ (a || '(ق[0-9]+|قطعه[0-9]+)?$') else false end$a$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'تراجع v829b: pa_cell ليس كما هو متوقع'; end if;
  execute replace(d, a, $b$from public.mosques_n q where q.dept = p_dept) z where length(a) > 2 and c ~ (a || '(ق[0-9]+|قطعه[0-9]+)?$')$b$);
end $down$;

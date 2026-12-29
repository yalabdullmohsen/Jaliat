-- v829a (المراجعة الهندسية 29/12/2026): تخفيف الدوال التي أغرقت الخادم الساعة 11 صباحًا. هذا الملف قارن وأنشأ الحارس، والاستبدال الفعلي في v829b. التراجع في 2026-12-29_v829a_down.sql
CREATE OR REPLACE FUNCTION pg_temp.pa_match_n(p_seg text, p_lect text, p_mosque text, p_days integer[], p_time text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare s text := p_seg; w text; m text := private.pa_cmp(regexp_replace(btrim(coalesce(p_mosque, '')), '^(مسجد|جامع)\s+', '')); t text := private.pa_cmp(p_time); any_l boolean := false;
begin
  if coalesce(m, '') = '' or t = '' or cardinality(p_days) = 0 then return false; end if;
  if strpos(s, m) = 0 or strpos(s, t) = 0 then return false; end if;   -- v829a: الفحص الرخيص أولًا. ما يُستبدل أدناه يصير «|» فلا يُنشئ اسمًا ولا وقتًا لم يكن
  for w in select private.pa_cmp(x) from regexp_split_to_table(coalesce(p_lect, ''), '\s*[/،]\s*|\s+و\s+') x loop
    continue when w = ''; any_l := true; if strpos(s, w) = 0 then return false; end if; s := replace(s, w, '|'); end loop;
  if not any_l or strpos(s, m) = 0 then return false; end if; s := replace(s, m, '|');
  if strpos(s, t) = 0 then return false; end if;
  return private.pa_days(replace(s, t, '|')) = p_days;
end $function$;
CREATE OR REPLACE FUNCTION pg_temp.act_coord_diff_n(p_depts text[])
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
    /* v829a: لا يُقرأ الكتاب بالتعابير النمطية إلا إن ورد فيه هاتف منسق آخر أصلًا (كانت كل الكتب تُقرأ: ثلث ثانية عند كل فتح) */
    tx as materialized (select w.dept dp, w.no, translate(concat_ws(' ', w.body, w.actions::text, w.att_text), '٠١٢٣٤٥٦٧٨٩', '0123456789') t
      from public.watheqa_docs w where w.dir = 'out' and (w.dept, w.no) in (select la.dp, la.no from la)),
    bk as materialized (select w.dp, w.no, array(select distinct right(m[1], 8) from regexp_matches(w.t, '(?:^|\D)((?:965)?[4-9]\d{7})(?!\d)', 'g') m) phs
      from tx w where exists (select 1 from la join co on co.dp = la.dp where la.dp = w.dp and la.no = w.no and co.ph <> '' and co.cm is distinct from la.d->>'comm' and strpos(w.t, co.ph) > 0)),
    hit as (select la.dp, la.id, la.d, array_agg(distinct co.cm) cms from la join bk on bk.dp = la.dp and bk.no = la.no join co on co.dp = la.dp and co.ph = any(bk.phs) where co.ph <> '' group by la.dp, la.id, la.d)
  select h.dp, h.id, h.d->>'n', h.d->>'lect', h.d->>'doc', h.d->>'comm', array_to_string(h.cms, '، ') from hit h where not (h.d->>'comm' = any(h.cms))
    and h.d->'coord_ok' is distinct from jsonb_build_object('comm', h.d->>'comm', 'doc', h.d->>'doc') $function$;
CREATE OR REPLACE FUNCTION pg_temp.permit_late_replies_n(p_depts text[])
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
    from (select distinct on (x.wid) x.* from x) z),
  /* v829a: كتاب التأشيرة يُقسم مرة، والتأشيرة تُقرأ مرة، مهما كثرت تصاريحه */
  nl as materialized (select l.id lid, l.dept, l.no, y.n, y.seg from public.watheqa_docs l, lateral private.pa_rows(l.body) y where l.id in (select nt.lid from nt join lt on lt.id = nt.lid where nt.d >= (lt.i at time zone 'Asia/Kuwait')::date)),
  nr as materialized (select nt.lid, nt.d, nt.note, public.permit_read(nt.note, k.rows)->'rows' rows from nt
    join (select nl.lid, jsonb_agg(private.pa_row_info(nl.dept, array[nl.no], nl.n, nl.seg) order by nl.n) rows from nl group by nl.lid) k on k.lid = nt.lid join lt on lt.id = nt.lid where nt.d >= (lt.i at time zone 'Asia/Kuwait')::date)
  select x.dept, x.id, x.no, x.rno,
         case when r.d in ('no', 'time', 'retime') then coalesce(nullif(r.why, ''), 'الرد يستثني هذا الموعد') when x.kind = 'رفض' then 'الرد اعتذار عن الكتاب كله'
              else 'الرد يحدد نهاية أقرب: ' || to_char(e.d, 'DD/MM/YYYY') end
  from x
  join rd on rd.wid = x.wid
  left join lateral (select rd.rows->(z.n::text)->>'d' d, rd.rows->(z.n::text)->>'why' why from lr z
    where z.lid = x.lid and pg_temp.pa_match_n(z.seg, x.ad->>'lect', x.mname, private.pa_int_days(x.ad), x.ad->>'time') order by z.n limit 1) r on true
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
  join nr z on z.lid = l.id and z.d >= (p.issued_at at time zone 'Asia/Kuwait')::date
  join lateral (select z.rows->(w0.n::text) r from nl w0 where w0.lid = l.id and pg_temp.pa_match_n(w0.seg, a.data->>'lect', m.name, private.pa_int_days(a.data), a.data->>'time') order by w0.n limit 1) q on true
  where p.dept = any(p_depts) and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and q.r->>'d' in ('no', 'time')
    and not coalesce(p.data->'seen_replies' ? (l.no || ' تأشيرة ' || to_char(z.d, 'DD/MM/YYYY')), false)
$function$;
CREATE OR REPLACE FUNCTION pg_temp.portal_me_permits_n(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); ids text[]; td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  -- v829a: أرقام الأنشطة وحدها بشرط portal_info نفسه، لا الصفحة الرئيسية كاملة (كانت تُبنى مرتين عند كل فتح)
  select coalesce(array_agg(x.id), '{}') into ids from acts x where exists (select 1 from coord_links k where k.comm = a.comm and k.active)
     and x.data->>'comm' in (a.comm, pa_family(a.comm)) and coalesce(x.data->>'status', '') not in ('ملغى') and (a.role <> 'شيخ' or pa_lect_match(x.data->>'lect', a.name));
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

/* المقارنة قبل الاستبدال على البيانات الفعلية: نسخة مؤقتة للتصاريح والأنشطة تُرخى شروطها لتظهر صفوف أكثر. أي فرق يوقف الترحيل كله */
do $T$
declare src jsonb := '{}'; o text := ''; t timestamptz; n int; m int; k int; z int; f text; v text; d text; a public.portal_accounts; i1 text[]; i2 text[]; bad int := 0; c int := 0;
begin
  create temp table v829_p on commit drop as select * from public.permits; create temp table v829_a on commit drop as select * from public.acts;
  update v829_p set data = data - 'seen_replies' - 'auto', issued_at = issued_at - interval '120 days', until = greatest(until, current_date + 60);
  foreach f in array array['act_coord_diff', 'permit_late_replies'] loop foreach v in array array['', '_n'] loop
    select replace(replace(replace(regexp_replace(pg_get_functiondef(p.oid), '(private|pg_temp_\d+)\.' || f || v || '\(', 'pg_temp.' || f || case v when '' then '_o' else '_n' end || '('), 'public.permits', 'pg_temp.v829_p'), 'public.acts', 'pg_temp.v829_a'), 'SECURITY DEFINER', '') into d
      from pg_proc p where p.proname = f || v and p.pronamespace = case v when '' then 'private'::regnamespace else pg_my_temp_schema() end;
    if v = '_n' then src := src || jsonb_build_object(f, (select pg_get_functiondef(p.oid) from pg_proc p where p.proname = f || v and p.pronamespace = pg_my_temp_schema())); end if;   -- النص الأصلي يُحفظ للاستبدال
    /* اليوم لا رد يخالف تصريحًا، فتُقارن كل القراءات: ما قُرئ لكل تصريح لا المرفوض وحده */
    d := replace(replace(replace(d, $a$ and q.r->>'d' in ('no', 'time')$a$, ''), $a$  where r.d in ('no', 'time', 'retime')$a$, $a$  where true or r.d in ('no', 'time', 'retime')$a$), $a$left(z.note, 120)$a$, $a$z.note || coalesce(q.r::text, '-')$a$);
    execute d; end loop; end loop;
  create temp table v829_s on commit drop as select row_number() over () i, y.seg from (select * from public.watheqa_docs w where w.dir = 'out' order by w.synced_at desc nulls last limit 60) w, lateral private.pa_rows(w.body) y limit 150;
  create temp table v829_q on commit drop as select x.id, x.data->>'lect' l, q.name mo, private.pa_int_days(x.data) dd, x.data->>'time' ti from public.acts x left join public.mosques_n q on q.dept = x.dept and q.id = x.data->>'mosque';
  select count(*) filter (where e.x is distinct from e.y), count(*) filter (where e.x), count(*) into n, m, k from (select private.pa_match(seg, l, mo, dd, ti) x, pg_temp.pa_match_n(seg, l, mo, dd, ti) y from v829_s, v829_q) e;
  o := o || 'pa_match diff=' || n || ' true=' || m || ' of=' || k; bad := bad + n;
  for z in 0..1 loop
    if z = 1 then update v829_a t1 set data = data - 'coord_ok' || jsonb_build_object('comm', (select x.data->>'comm' from public.acts x where x.data->>'comm' is distinct from t1.data->>'comm' and coalesce(x.data->>'comm', '') <> '' order by md5(x.id || t1.id) limit 1)) where data->>'status' = 'مجدول'; end if;
    select count(*) into m from pg_temp.act_coord_diff_o(array['com_m']); 
    select count(*) into n from ((select * from pg_temp.act_coord_diff_o(array['com_m']) except all select * from pg_temp.act_coord_diff_n(array['com_m'])) union all (select * from pg_temp.act_coord_diff_n(array['com_m']) except all select * from pg_temp.act_coord_diff_o(array['com_m']))) e;
    o := o || ' | coord' || z || ' rows=' || m || ' diff=' || n; bad := bad + n; end loop;
  if m = 0 then raise exception 'v829a: لم تُختبر مقارنة المنسق: %', o; end if;
  truncate v829_a; insert into v829_a select * from public.acts;
  t := clock_timestamp(); create temp table v829_o on commit drop as select to_jsonb(r) j from pg_temp.permit_late_replies_o(array['com_m']) r; o := o || ' | late old=' || round(extract(epoch from clock_timestamp() - t) * 1000);
  t := clock_timestamp(); create temp table v829_w on commit drop as select to_jsonb(r) j from pg_temp.permit_late_replies_n(array['com_m']) r; o := o || ' new=' || round(extract(epoch from clock_timestamp() - t) * 1000);
  select count(*) into n from ((table v829_o except all table v829_w) union all (table v829_w except all table v829_o)) e; o := o || ' rows=' || (select count(*) from v829_o) || ' notes=' || (select count(*) from v829_o where j::text like '%تأشيرة%') || ' diff=' || n; bad := bad + n;
  for a in select x.* from public.portal_accounts x where x.active and x.role in ('منسق', 'نائب', 'شيخ') loop
    c := c + 1; perform set_config('app.dept', a.dept, true);
    select coalesce(array_agg(x->>'id' order by x->>'id'), '{}') into i1 from jsonb_array_elements(coalesce(public.portal_info(public.pa_link(a))->'acts', '[]')) x where a.role <> 'شيخ' or public.pa_lect_match(x->>'lect', a.name);
    select coalesce(array_agg(x.id order by x.id), '{}') into i2 from public.acts x where exists (select 1 from public.coord_links k where k.comm = a.comm and k.active)
       and x.data->>'comm' in (a.comm, public.pa_family(a.comm)) and coalesce(x.data->>'status', '') not in ('ملغى') and (a.role <> 'شيخ' or public.pa_lect_match(x.data->>'lect', a.name));
    if i1 is distinct from i2 then bad := bad + 1; end if; end loop;
  perform set_config('app.dept', '', true); o := o || ' | portal n=' || c || ' bad=' || bad;
  if bad > 0 then raise exception 'v829a: اختلاف في النتائج، لم يُطبَّق شيء: %', o; end if;
  if not exists (select 1 from v829_o where j::text like '%تأشيرة%') then raise exception 'v829a: لم تُختبر التأشيرات: %', o; end if;
  foreach f in array array['private.pa_match', 'private.act_coord_diff', 'private.permit_late_replies', 'public.portal_me_permits'] loop
    select coalesce(src->>split_part(f, '.', 2), (select pg_get_functiondef(p.oid) from pg_proc p where p.proname = split_part(f, '.', 2) || '_n' and p.pronamespace = pg_my_temp_schema())) into d;
    execute replace(regexp_replace(d, 'FUNCTION pg_temp_\d+\.\w+\(', 'FUNCTION ' || f || '('), 'pg_temp.pa_match_n(', 'private.pa_match('); end loop;
  execute format('comment on function private.pa_match(text, text, text, int[], text) is %L', 'v829a: ' || o);   -- دليل المقارنة
end $T$;

/* حارس الأداء: ثلاث مرات عادت هذه الدوال بطيئة مع إضافة جديدة (v768 وv823 واليوم). تُقاس كل صباح، وما تجاوز حدّه مرتين متتاليتين يفتح تنبيهًا في صحة النظام */
create or replace function private.perf_watch() returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r record; t timestamptz; ms int; best int; o jsonb := '{}'; i int; c text := (select k.comm from public.coord_links k join public.acts a on a.data->>'comm' = k.comm where k.active group by k.comm order by count(*) desc limit 1);
begin
  for r in select * from (values ('source_conflicts', 1000, 'select count(*) from public.source_conflicts()'), ('lesson_cover', 400, 'select count(*) from public.lesson_cover(''com_m'')'),
      ('portal_info', 400, format('select length(public.portal_info((select token from public.coord_links where comm = %L and active limit 1))::text)', c))) v(k, lim, q) loop
    best := null;
    for i in 1..2 loop t := clock_timestamp(); begin execute r.q; exception when others then best := 0; o := o || jsonb_build_object(r.k || '_err', left(sqlerrm, 80)); exit; end; ms := round(extract(epoch from clock_timestamp() - t) * 1000); best := least(best, ms); end loop;   -- الأسرع من قياسين: زحمة عابرة ليست بطئًا
    o := o || jsonb_build_object(r.k, best);
    if best > r.lim then
      insert into public.health_events(key, source, severity, message, action) values ('perf:' || r.k, 'الأداء', 'تحذير', r.k || ' تستغرق ' || best || ' مللي ثانية، وحدّها ' || r.lim, 'قِس فروع الدالة وأصلح الأثقل')
        on conflict (key) do update set last_seen = now(), hits = public.health_events.hits + 1, message = excluded.message, status = 'مفتوح', closed_at = null;
    else update public.health_events set status = 'مغلق', closed_at = now() where key = 'perf:' || r.k and status = 'مفتوح'; end if;
  end loop;
  return o;
end $f$;
revoke all on function private.perf_watch() from public, anon, authenticated;
select private.fn_patch('public.health_check()', $a$key not like 'tick:%' or$a$, $b$key not like 'tick:%' and key not like 'perf:%' or$b$);   -- يُغلقه قياسه لا فحص الساعة
select cron.schedule('injaz-perf-watch', '12 5 * * *', 'select private.perf_watch()');

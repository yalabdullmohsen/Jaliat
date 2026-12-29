-- v829b (المراجعة الهندسية 29/12/2026): تطبيق ما قارنه v829a. ذاك قارن ولم يستبدل: الخادم يكتب المخطط المؤقت «pg_temp» لا «pg_temp_12»، فلم تُطابق عبارة الاستبدال.
-- النتائج نفسها حرفيًا، والتراجع في 2026-12-29_v829b_down.sql
/* pa_cmp تُستدعى آلاف المرات. ضبط search_path داخلها يمنع دمجها في الاستعلام (30 ميكروثانية بدل 3). نصها بصيغة RETURN يُثبَّت عند الإنشاء بأسماء pg_catalog الصريحة، فلا يؤثر فيه أي search_path */
create or replace function private.pa_cmp(p text) returns text language sql immutable parallel safe
  return pg_catalog.regexp_replace(pg_catalog.regexp_replace(pg_catalog.translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹أإآٱىة', '01234567890123456789اااايه'), '[ًٌٍَُِّْٰـ]', '', 'g'), '[^ء-ي0-9]', '', 'g');
alter function private.pa_cmp(text) reset all;
/* المنطقة تُبحث حرفيًا أولًا، ولا يُركَّب تعبير نمطي إلا لمنطقة موجودة في النص، وكل منطقة مرة لا مرة لكل مسجد */
select private.fn_patch('private.pa_cell(text,text)'::regprocedure, $a$from public.mosques_n q where q.dept = p_dept) z where length(a) > 2 and c ~ (a || '(ق[0-9]+|قطعه[0-9]+)?$')$a$, $b$from (select distinct m.area from public.mosques_n m where m.dept = p_dept) q) z where case when length(a) > 2 and strpos(c, a) > 0 then c ~ (a || '(ق[0-9]+|قطعه[0-9]+)?$') else false end$b$);
select private.fn_patch('private.pa_match(text,text,text,integer[],text)'::regprocedure, $a$  if coalesce(m, '') = '' or t = '' or cardinality(p_days) = 0 then return false; end if;$a$, $b$  if coalesce(m, '') = '' or t = '' or cardinality(p_days) = 0 then return false; end if;
  if strpos(s, m) = 0 or strpos(s, t) = 0 then return false; end if;   -- v829a: الفحص الرخيص أولًا. ما يُستبدل أدناه يصير «|» فلا يُنشئ اسمًا ولا وقتًا لم يكن$b$);
select private.fn_patch('private.act_coord_diff(text[])'::regprocedure, $a$      where a.dept = any(p_depts) and a.data->>'status' = 'مجدول' and a.data->>'doc' ~ '^\d{4}-\d+' and coalesce(a.data->>'comm', '') <> ''),
    bk as materialized (select w.dept dp, w.no, array(select distinct right(m[1], 8) from regexp_matches(translate(concat_ws(' ', w.body, w.actions::text, w.att_text), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '(?:^|\D)((?:965)?[4-9]\d{7})(?!\d)', 'g') m) phs
      from public.watheqa_docs w where w.dir = 'out' and (w.dept, w.no) in (select la.dp, la.no from la)),$a$, $b$      where a.dept = any(p_depts) and a.data->>'status' = 'مجدول' and a.data->>'doc' ~ '^\d{4}-\d+' and coalesce(a.data->>'comm', '') <> ''),
    /* v829a: لا يُقرأ الكتاب بالتعابير النمطية إلا إن ورد فيه هاتف منسق آخر أصلًا (كانت كل الكتب تُقرأ: ثلث ثانية عند كل فتح) */
    tx as materialized (select w.dept dp, w.no, translate(concat_ws(' ', w.body, w.actions::text, w.att_text), '٠١٢٣٤٥٦٧٨٩', '0123456789') t
      from public.watheqa_docs w where w.dir = 'out' and (w.dept, w.no) in (select la.dp, la.no from la)),
    bk as materialized (select w.dp, w.no, array(select distinct right(m[1], 8) from regexp_matches(w.t, '(?:^|\D)((?:965)?[4-9]\d{7})(?!\d)', 'g') m) phs
      from tx w where exists (select 1 from la join co on co.dp = la.dp where la.dp = w.dp and la.no = w.no and co.ph <> '' and co.cm is distinct from la.d->>'comm' and strpos(w.t, co.ph) > 0)),$b$);
select private.fn_patch('private.permit_late_replies(text[])'::regprocedure, $a$    from (select distinct on (x.wid) x.* from x) z)
  select x.dept, x.id, x.no, x.rn$a$, $b$    from (select distinct on (x.wid) x.* from x) z),
  /* v829a: كتاب التأشيرة يُقسم مرة، والتأشيرة تُقرأ مرة، مهما كثرت تصاريحه */
  nl as materialized (select l.id lid, l.dept, l.no, y.n, y.seg from public.watheqa_docs l, lateral private.pa_rows(l.body) y where l.id in (select nt.lid from nt join lt on lt.id = nt.lid where nt.d >= (lt.i at time zone 'Asia/Kuwait')::date)),
  nr as materialized (select nt.lid, nt.d, nt.note, public.permit_read(nt.note, k.rows)->'rows' rows from nt
    join (select nl.lid, jsonb_agg(private.pa_row_info(nl.dept, array[nl.no], nl.n, nl.seg) order by nl.n) rows from nl group by nl.lid) k on k.lid = nt.lid join lt on lt.id = nt.lid where nt.d >= (lt.i at time zone 'Asia/Kuwait')::date)
  select x.dept, x.id, x.no, x.rn$b$);
select private.fn_patch('private.permit_late_replies(text[])'::regprocedure, $a$  join public.acts a on a.id = p.act_id and a.dept = p.dept left join public.mosques_n m on m.dept = p.dept and m.id = a.data->>'mosque'
  join nt z on z.lid = l.id and z.d >= (p.issued_at at time zone 'Asia/Kuwait')::date
  join lateral (select public.permit_read(z.note, (select coalesce(jsonb_agg(private.pa_row_info(p.dept, array[l.no], w.n, w.seg) order by w.n), '[]') from private.pa_rows(l.body) w))->'rows'->(w0.n::text) r
    from private.pa_rows(l.body) w0 where private.pa_match(w0.seg, a.data->>'lect', m.name, private.pa_int_days(a.data), a.data->>'time') order by w0.n limit 1) q on true$a$, $b$  join public.acts a on a.id = p.act_id and a.dept = p.dept left join public.mosques_n m on m.dept = p.dept and m.id = a.data->>'mosque'
  join nr z on z.lid = l.id and z.d >= (p.issued_at at time zone 'Asia/Kuwait')::date
  join lateral (select z.rows->(w0.n::text) r from nl w0 where w0.lid = l.id and private.pa_match(w0.seg, a.data->>'lect', m.name, private.pa_int_days(a.data), a.data->>'time') order by w0.n limit 1) q on true$b$);
select private.fn_patch('public.portal_me_permits(text)'::regprocedure, $a$AS $function$
declare a portal_accounts := pa_acc_nr(p_s); me jsonb := jlp_portal_me(p_s); ids text[]; td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;$a$, $b$AS $function$
declare a portal_accounts := pa_acc_nr(p_s); ids text[]; td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  -- v829a: أرقام الأنشطة وحدها بشرط portal_info نفسه، لا الصفحة الرئيسية كاملة (كانت تُبنى مرتين عند كل فتح)
  select coalesce(array_agg(x.id), '{}') into ids from acts x where exists (select 1 from coord_links k where k.comm = a.comm and k.active)
     and x.data->>'comm' in (a.comm, pa_family(a.comm)) and coalesce(x.data->>'status', '') not in ('ملغى') and (a.role <> 'شيخ' or pa_lect_match(x.data->>'lect', a.name));$b$);

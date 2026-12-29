-- v827a (29/12/2026): منسق النشاط يُقارن بالمنسق المكتوب هاتفه في كتابه ومرفقه، والمختلف يظهر في «تعارض بين السجلات». عرض فقط ولا يُغيَّر شيء
create or replace function private.act_coord_diff(p_depts text[]) returns table(dept text, act_id text, n text, lect text, doc text, comm text, book_comm text)
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with co as materialized (select f.dept dp, e->>'comm' cm, right(regexp_replace(coalesce(e->>'phone', ''), '\D', '', 'g'), 8) ph
      from public.refs f, jsonb_array_elements(case when jsonb_typeof(f.data->'list') = 'array' then f.data->'list' else '[]' end) e
      where f.dept = any(p_depts) and regexp_replace(f.id, '^.*:', '') = 'coords' and coalesce(e->>'status', '') <> 'سابق' and coalesce(e->>'comm', '') <> ''),
    la as materialized (select a.dept dp, a.id, a.data d, substring(a.data->>'doc' from '^\d{4}-\d+') no from public.acts a
      where a.dept = any(p_depts) and a.data->>'status' = 'مجدول' and a.data->>'doc' ~ '^\d{4}-\d+' and coalesce(a.data->>'comm', '') <> ''),
    bk as materialized (select w.dept dp, w.no, array(select distinct right(m[1], 8) from regexp_matches(translate(concat_ws(' ', w.body, w.actions::text, w.att_text), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '(?:^|\D)((?:965)?[4-9]\d{7})(?!\d)', 'g') m) phs
      from public.watheqa_docs w where w.dir = 'out' and (w.dept, w.no) in (select la.dp, la.no from la)),
    hit as (select la.dp, la.id, la.d, array_agg(distinct co.cm) cms from la join bk on bk.dp = la.dp and bk.no = la.no join co on co.dp = la.dp and co.ph = any(bk.phs) where co.ph <> '' group by la.dp, la.id, la.d)
  select h.dp, h.id, h.d->>'n', h.d->>'lect', h.d->>'doc', h.d->>'comm', array_to_string(h.cms, '، ') from hit h where not (h.d->>'comm' = any(h.cms))
    and h.d->'coord_ok' is distinct from jsonb_build_object('comm', h.d->>'comm', 'doc', h.d->>'doc') $f$;
revoke all on function private.act_coord_diff(text[]) from public, anon, authenticated;
-- «النقل مقصود»: يُغلق التنبيه ما دام المنسق والكتاب كما هما، ويعود إن تغيّر أحدهما
create or replace function public.act_coord_ok(p_act text) returns integer language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare a public.acts;
begin
  if public.my_role() is null or public.my_role() not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into a from public.acts where id = p_act for update;
  if a.id is null or not coalesce(public.dept_ok(a.dept), false) then raise exception 'النشاط غير موجود' using errcode = '42501'; end if;
  if not exists (select 1 from private.act_coord_diff(array[a.dept]) v where v.act_id = a.id) then return 0; end if;
  update public.acts set data = data || jsonb_build_object('coord_ok', jsonb_build_object('comm', data->>'comm', 'doc', data->>'doc')) where id = a.id;
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (auth.uid(), public.my_role(), 'acts', a.id, 'coord_reviewed', jsonb_build_object('n', a.data->>'n', 'comm', a.data->>'comm', 'doc', a.data->>'doc'));
  return 1;
end $f$;
revoke all on function public.act_coord_ok(text) from public, anon; grant execute on function public.act_coord_ok(text) to authenticated;
do $do$ declare d text; a text := $x$  union all select 'permit_reply', $x$; begin
  d := pg_get_functiondef('public.source_conflicts()'::regprocedure);
  if d like '%act_coord_diff%' then return; end if;
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v827a: source_conflicts ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$  union all select 'act_coord', 'منسق النشاط يختلف عن منسق كتابه', v.dept, coalesce(v.lect, v.act_id), 'النشاط ' || coalesce(v.n, '') || ': ' || v.comm || '، والكتاب ' || v.doc || ': ' || v.book_comm, 'افتح النشاط واختر المنسق المكتوب في الكتاب، وإن كان النقل مقصودًا فاضغط «النقل مقصود»', 'acts', v.act_id
    from private.act_coord_diff(d) v
$x$ || a); end $do$;

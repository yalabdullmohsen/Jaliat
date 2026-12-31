-- تراجع v839a: يعيد فحص الهاتف وحده (v829a)، ويزيل المنع عند الإصدار وأخذ الصفة من الكشف. التصاريح المصححة لا تتغير
drop trigger if exists permit_coord_guard on public.permits; drop trigger if exists c_act_comm on public.acts;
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
    /* v829a: لا يُقرأ الكتاب بالتعابير النمطية إلا إن ورد فيه هاتف منسق آخر أصلًا (كانت كل الكتب تُقرأ: ثلث ثانية عند كل فتح) */
    tx as materialized (select w.dept dp, w.no, translate(concat_ws(' ', w.body, w.actions::text, w.att_text), '٠١٢٣٤٥٦٧٨٩', '0123456789') t
      from public.watheqa_docs w where w.dir = 'out' and (w.dept, w.no) in (select la.dp, la.no from la)),
    bk as materialized (select w.dp, w.no, array(select distinct right(m[1], 8) from regexp_matches(w.t, '(?:^|\D)((?:965)?[4-9]\d{7})(?!\d)', 'g') m) phs
      from tx w where exists (select 1 from la join co on co.dp = la.dp where la.dp = w.dp and la.no = w.no and co.ph <> '' and co.cm is distinct from la.d->>'comm' and strpos(w.t, co.ph) > 0)),
    hit as (select la.dp, la.id, la.d, array_agg(distinct co.cm) cms from la join bk on bk.dp = la.dp and bk.no = la.no join co on co.dp = la.dp and co.ph = any(bk.phs) where co.ph <> '' group by la.dp, la.id, la.d)
  select h.dp, h.id, h.d->>'n', h.d->>'lect', h.d->>'doc', h.d->>'comm', array_to_string(h.cms, '، ') from hit h where not (h.d->>'comm' = any(h.cms))
    and h.d->'coord_ok' is distinct from jsonb_build_object('comm', h.d->>'comm', 'doc', h.d->>'doc') $function$;
do $do$ declare d text; begin
  d := pg_get_functiondef('public.jlm_staff_portal_decide(uuid,boolean,text,text)'::regprocedure);
  d := replace(d, $b$
    if private.coord_elsewhere('com_m', cm, g.phone) is not null then raise exception 'صاحب الطلب مسجّل في كشف المنسقين لجالية «%». اخترها ثم وافق', private.coord_elsewhere('com_m', cm, g.phone); end if;
    rl := coalesce(private.coord_role('com_m', cm, g.phone), 'شيخ');$b$, '');
  d := replace(replace(d, $b$g.phone, rl, g.pin_hash, (select id$b$, $b$g.phone, 'شيخ', g.pin_hash, (select id$b$), $b$role = excluded.role, pin_hash$b$, $b$role = 'شيخ', pin_hash$b$); execute d;
  d := pg_get_functiondef('public.portal_auto_decide(uuid)'::regprocedure);
  d := replace(d, $b$    if private.coord_elsewhere('com_m', cm, g.phone) is not null or private.coord_role('com_m', cm, g.phone) is not null then return 'مسجّل في كشف المنسقين، يحتاج قرار الموظف'; end if;
    rl := 'شيخ'; nm := k.nm;$b$, $b$    rl := 'شيخ'; nm := k.nm;$b$); execute d;
end $do$;
drop function if exists private.permit_coord_guard(); drop function if exists private.act_comm_fill(); drop function if exists private.letter_one_comm(text, text); drop function if exists private.letter_coords(text, text[]);
drop function if exists private.coord_elsewhere(text, text, text); drop function if exists private.coord_role(text, text, text); drop table if exists private.coord_marks;

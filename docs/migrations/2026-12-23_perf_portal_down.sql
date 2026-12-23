-- تراجع: التعريفات السابقة كما كانت على الإنتاج
CREATE OR REPLACE FUNCTION public.act_effective_core(p_data jsonb, p_doc jsonb, p_today date)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  with v as (
    select coalesce(nullif(p_data->>'start', ''), nullif(p_doc->>'start', ''), '') collate "C" s,
           coalesce(greatest(least(nullif(p_data->>'end', '') collate "C", nullif(p_doc->>'end', '') collate "C"), nullif(p_data#>>'{ext,until}', '') collate "C"), '') collate "C" e,
           to_char(p_today, 'YYYY-MM-DD') collate "C" t,
           coalesce(p_data->>'status', '') st0)
  select jsonb_build_object('start', s, 'end', e,
    'status', case when st0 in ('ملغى', 'مؤجل', 'مكتمل') then st0
                   when s = '' or e = '' then 'بلا تاريخ'
                   when s > t then 'قادم'
                   when e < t then 'منتهٍ'
                   when e ~ '^\d{4}-\d{1,2}-\d{1,2}$' and to_date(e, 'YYYY-MM-DD') - p_today <= 14 then 'ينتهي قريباً'
                   else 'جارٍ' end,
    'live', st0 not in ('ملغى', 'مؤجل') and s <> '' and e <> '' and e >= s)
  from v $function$
;

CREATE OR REPLACE FUNCTION public.act_effective(p_data jsonb, p_dept text DEFAULT 'com_m'::text, p_today date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select public.act_effective_core(p_data,
    (select x from refs r, jsonb_array_elements(r.data->'list') x
      where r.id = case when coalesce(p_dept, 'com_m') = 'com_m' then 'docs' else p_dept || ':docs' end
        and x->>'no' = p_data->>'doc' limit 1),
    coalesce(p_today, (now() at time zone 'Asia/Kuwait')::date)) $function$
;

CREATE OR REPLACE FUNCTION public.act_effective_status(p_data jsonb, p_dept text DEFAULT 'com_m'::text, p_today date DEFAULT NULL::date)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select public.act_effective(p_data, p_dept, p_today)->>'status' $function$
;

CREATE OR REPLACE FUNCTION public.pa_lect_match(lect text, nm text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from regexp_split_to_table(coalesce(lect,''), '\s*[/،,]\s*') p, lateral (select pa_norm(p) x, pa_norm(nm) y) z
    where z.x <> '' and z.y <> '' and (z.x = z.y or (least(array_length(string_to_array(z.x,' '),1), array_length(string_to_array(z.y,' '),1)) >= 2 and (z.x like z.y || ' %' or z.y like z.x || ' %')) or private.name_close(p, nm))) $function$
;

CREATE OR REPLACE FUNCTION public.lesson_cover(p_dept text, p_ids text[] DEFAULT NULL::text[])
 RETURNS TABLE(act text, base_end date, until date, kind text, pid text, pno text, code text, by_act text, by_n text, by_doc text, lect text, same_lect boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  with td as (select (now() at time zone 'Asia/Kuwait')::date d),
  docs as materialized (select x->>'no' no, max(x->>'end')::date e, min(nullif(coalesce(x->>'start', x->>'date'), ''))::date s from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when p_dept = 'com_m' then 'docs' else p_dept || ':docs' end and x->>'end' ~ '^\d{4}-\d\d-\d\d$' group by 1),
  mos as materialized (select x->>'id' id, x->>'name' nm, x->>'area' ar from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when p_dept = 'com_m' then 'mosques' else p_dept || ':mosques' end),
  a as materialized (select a.id, a.data->>'n' n, a.data->>'doc' doc, a.data->>'lect' lect,
      coalesce(nullif(pa_family(a.data->>'comm'), ''), split_part(regexp_replace(coalesce(a.data->>'comm', ''), '\s+[-–—]\s+', ' - ', 'g'), ' - ', 1)) fam0, a.data->>'comm' comm, nullif(a.data->>'mosque', '') mid,
      lsn_tok(coalesce(m.nm, a.data->>'mosRaw')) mt, lsn_tok(coalesce(m.ar, a.data->>'area')) ar, substring(concat_ws(' ', m.nm, m.ar, a.data->>'mosRaw') from 'ق\s?(\d+)') q,
      case when coalesce((a.data->>'daily')::boolean, false) then '[0,1,2,3,4,5,6]'::jsonb when jsonb_typeof(a.data->'days') = 'array' then a.data->'days' else '[]' end dd, lsn_slot(a.data->>'time') sl,
      coalesce(d.e, case when a.data->>'end' ~ '^\d{4}-\d\d-\d\d$' then (a.data->>'end')::date end) e, d.s, p.id::text pid, p.no pno, p.code, p.until pu
    from acts a left join docs d on d.no = nullif(a.data->>'doc', '') left join mos m on m.id = a.data->>'mosque' cross join td
      left join lateral (select * from permits p where p.act_id = a.id and not coalesce(p.revoked, false) and p.until >= td.d order by p.until desc limit 1) p on true
    where a.dept = p_dept and coalesce(a.data->>'status', '') not in ('ملغى', 'مؤجل')),
  b as materialized (select a.*, case when comm like 'الهندية –%' or comm like 'الهندية -%' then regexp_replace(comm, '\s+[-–—]\s+', ' – ', 'g') else fam0 end fam from a),
  c as (
    select o.id act, o.e base_end, o.pu until, 'permit' kind, o.pid, o.pno, o.code, o.id by_act, o.n by_n, o.doc by_doc, o.lect, true same_lect, 0 rk from b o where o.pu > o.e and (p_ids is null or o.id = any(p_ids))
    union all
    select o.id, o.e, coalesce(x.pu, x.e), case when x.pu is not null then 'permit' else 'approval' end, x.pid, x.pno, x.code, x.id, x.n, x.doc, x.lect, l.same, 1
      from b o cross join lateral (select * from b x where x.id <> o.id and x.fam = o.fam and x.sl && o.sl and coalesce(x.pu, x.e) > o.e and (x.mid = o.mid or x.mt <@ o.mt or o.mt <@ x.mt) offset 0) x cross join td
        cross join lateral (select exists (select 1 from regexp_split_to_table(coalesce(o.lect, ''), '\s*/\s*') ol, regexp_split_to_table(coalesce(x.lect, ''), '\s*/\s*') xl
          where lsn_tok(ol) <> '{}' and (cardinality(array(select unnest(lsn_tok(ol)) intersect select unnest(lsn_tok(xl)))) >= 2 or lsn_tok(ol) = lsn_tok(xl))) same) l
     where (p_ids is null or o.id = any(p_ids)) and coalesce(x.pu, x.e) > o.e and coalesce(x.pu, x.e) >= td.d and x.doc is distinct from o.doc
       and exists (select 1 from jsonb_array_elements(x.dd) w where o.dd @> jsonb_build_array(w))
       and (x.mid = o.mid and (l.same or x.comm = o.comm and x.s >= o.s + 90) or x.mid is distinct from o.mid and l.same and x.mt <> '{}' and o.mt <> '{}' and (x.mt <@ o.mt or o.mt <@ x.mt) and x.ar <> '{}' and (x.ar <@ o.ar or o.ar <@ x.ar) and (x.q is null or o.q is null or x.q = o.q)))
  select distinct on (c.act) c.act, c.base_end, c.until, c.kind, c.pid, c.pno, c.code, c.by_act, c.by_n, c.by_doc, c.lect, c.same_lect from c order by c.act, (c.kind = 'permit') desc, c.until desc, c.rk $function$
;

CREATE OR REPLACE FUNCTION public.portal_me(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb := public.jlp_portal_me(p_s); ids text[]; ex jsonb; c text; rl text; nm text; ld jsonb;
begin
  if jsonb_typeof(r) = 'object' then
    r := r || jsonb_build_object('dept', public.jl_acc_dept(p_s));
    if jsonb_typeof(r->'acts') = 'array' then
      select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(r->'acts') x;
      c := r->>'comm'; rl := r#>>'{me,role}'; nm := r#>>'{me,name}';
      if not coalesce((r->>'rec_only')::boolean, false) and c is not null then
        r := r || jsonb_build_object('acts_off', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'type', a.data->>'type', 'title', a.data->>'title',
            'mosque', coalesce((select m->>'name' from refs rr, jsonb_array_elements(rr.data->'list') m where rr.id = public.jl_ref('mosques') and m->>'id' = a.data->>'mosque' limit 1), a.data->>'mosRaw', ''),
            'days', a.data->'days', 'daily', a.data->'daily', 'time', a.data->>'time', 'lect', a.data->>'lect', 'doc', a.data->>'doc',
            'end', nullif(public.act_effective(a.data, a.dept)->>'end', ''), 'status', 'ملغى', 'grp', 'off') order by a.o), '[]')
          from (select x.*, row_number() over (order by x.data->>'end' desc nulls last, x.id) o from acts x
                where x.data->>'status' = 'ملغى' and x.data->>'comm' in (c, public.pa_family(c))
                  and (rl is distinct from 'شيخ' or public.pa_lect_match(x.data->>'lect', nm))) a where a.o <= 100));
        /* التصاريح مرتبطة بالدروس والتجديد: لكل درس نهايته الفعلية وتصريحه الساري، أو الدرس الذي جُدِّد به */
        select coalesce(jsonb_object_agg(d.act, jsonb_strip_nulls(jsonb_build_object('until', d.until, 'due', d.due, 'pno', d.pno, 'pu', d.pu, 'by', nullif(d.by_act, d.act)))), '{}') into ld from public.lesson_due(r->>'dept') d;
        if jsonb_typeof(r->'approvals') = 'array' then
          r := jsonb_set(r, '{approvals}', (select coalesce(jsonb_agg(z.ap || case when z.n = 0 then '{}'::jsonb else jsonb_build_object('due', z.due, 'rend', z.rend) end order by z.o), '[]') from (
            select t.o, jsonb_set(t.ap, '{acts}', coalesce(k.acts, '[]')) ap, coalesce(k.n, 0) n, coalesce(k.due, false) due, coalesce(k.r1, k.r2) rend
              from jsonb_array_elements(r->'approvals') with ordinality t(ap, o)
              left join lateral (select jsonb_agg(x || coalesce(ld->(x->>'id'), '{}') || jsonb_strip_nulls(jsonb_build_object('area', coalesce(m.m->>'area', ac.data->>'area'), 'gov', coalesce(m.m->>'gov', ac.data->>'gov'))) order by q) acts, count(ld->(x->>'id')) n,
                  bool_or((ld->(x->>'id')->>'due')::boolean) due, min(ld->(x->>'id')->>'until') filter (where (ld->(x->>'id')->>'due')::boolean) r1, min(ld->(x->>'id')->>'until') r2
                from jsonb_array_elements(t.ap->'acts') with ordinality w(x, q) left join acts ac on ac.id = x->>'id'
                  left join lateral (select m from refs rr, jsonb_array_elements(rr.data->'list') m where rr.id = public.jl_ref('mosques') and m->>'id' = ac.data->>'mosque' limit 1) m on true) k on true) z));
        end if;
      end if;
      ex := public.act_exec(ids);
      r := jsonb_set(r, '{acts}', (select coalesce(jsonb_agg(x || case when ld->(x->>'id') ? 'by' then jsonb_build_object('ren', ld->(x->>'id')) else '{}'::jsonb end || jsonb_build_object('grp', public.act_group(x->>'status'), 'exec', ex->(x->>'id'), 'shared', exists (select 1 from acts sa where sa.id = x->>'id' and sa.data->>'comm' is distinct from r->>'comm')) order by o), '[]')
                                   from jsonb_array_elements(r->'acts') with ordinality t(x, o)));
    end if;
  end if;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.portal_me_permits(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); me jsonb := portal_me(p_s); ids text[]; td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;
  return jsonb_build_object('ok', true, 'pending', public.pa_permit_pending(case when a.role = 'شيخ' then null else a.comm end, ids, a.dept), 'permits', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'no', p.no, 'code', p.code, 'act', p.act_id,
      'kind', coalesce(nullif(p.data->>'kind', ''), ac.data->>'type', 'درس ديني'),
      'place', p.data->>'mosque', 'topic', coalesce(nullif(p.data->>'topic', ''), ac.data->>'title'), 'sheikh', p.data->>'sheikh', 'lang', p.data->>'lang',
      'date', p.data->>'date', 'days', coalesce(ac.data->'days', p.data->'days'), 'daily', ac.data->'daily', 'time', coalesce(nullif(ac.data->>'time', ''), p.data->>'time'), 'dur', p.data->>'dur',
      'ext', nullif(p.data->>'ext_path', '') is not null, 'url', case when coalesce(p.revoked, false) then null else p.data->>'ext_url' end,
      'issued', (p.issued_at at time zone 'Asia/Kuwait')::date, 'until', p.until,
      'status', case when coalesce(p.revoked, false) then 'ملغى' when p.until < td then 'منتهٍ' else 'ساري' end) order by p.until desc), '[]')
    from permits p left join acts ac on ac.id = p.act_id where p.until >= td and not coalesce(p.revoked, false)
      and (p.act_id = any(ids) or (a.role = 'شيخ' and coalesce(p.act_id, '') = '' and pa_lect_match(p.data->>'sheikh', a.name)))));
end $function$
;

alter policy "members read watheqa" on public.watheqa_docs using (((select my_role()) is not null) and (is_kw or wq_is_jaliyat(subj, body)));

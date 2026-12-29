-- v826b (سؤال منسق ليوسف 29/12/2026: «على أي نشاط هذه؟ التفصيل ما وضح اسم المسجد»): موافقة بلا نشاط مسجل (2607-0314) كانت تظهر فارغة وتطلب التجديد.
-- دروسها تُقرأ من كتابنا نفسه، وما جُدِّد منها بتصريح لاحق يُكتب «جُدِّد» ولا يُطلب.
-- «جُدِّد»: المسجد نفسه ومنطقته، وأيام الصف كلها، والجالية نفسها، والوقت نفسه؛ أو تغيّر الوقت وليس للجالية في الكتاب غير هذا الصف في المسجد واليوم. وعند الشك يبقى مطلوبًا.
create or replace function private.approval_rows(p_dept text, p_no text, p_comm text) returns jsonb
language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $x$
begin return (
 with dc as (select private.iso_date(d->>'end') e, d->>'subj' subj from public.refs r, jsonb_array_elements(r.data->'list') d where r.id = private.ref_id(p_dept, 'docs') and d->>'no' = p_no and coalesce(d->>'subj', '') !~ '(حجز|محاضر|دور[ةه]|قاع[ةه])' limit 1),
 l as (select w.body from public.watheqa_docs w where w.dept = p_dept and w.no = p_no and w.dir = 'out' and coalesce(w.subj, '') !~ '(حجز|محاضر|دور[ةه]|قاع[ةه])' and exists (select 1 from dc) limit 1),
 rw as materialized (select z.n::int n, replace(regexp_replace(z.seg, 'وو', 'و', 'g'), 'الفحاحيل', 'الفحيحيل') seg, private.pa_row_raw(l.body, z.n, z.seg) raw, private.pa_days(z.seg) ds, regexp_replace((regexp_match(private.pa_row_raw(l.body, z.n, z.seg), '(بعد (?:صلاة )?(?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعة))\s*$'))[1], '^بعد (?!صلاة)', 'بعد صلاة ') tm from l, private.pa_rows(l.body) z),
 mm as materialized (select m->>'id' id, m->>'area' area, m->>'gov' gov, btrim(regexp_replace(m->>'name', '\s*\(?ق ?[0-9]+\)?$', '')) nm,
   regexp_replace(private.pa_cmp(regexp_replace(m->>'name', '\s*\(?ق ?[0-9]+\)?$', '')), 'وو', 'و', 'g') k from public.refs r, jsonb_array_elements(r.data->'list') m where r.id = private.ref_id(p_dept, 'mosques')),
 h as (select rw.*, q.* from rw left join lateral (select mm.k mk, mm.nm, mm.area, mm.gov, exists (select 1 from mm o where o.k = mm.k and private.pa_cmp(regexp_replace(o.area, '\s*\(?ق ?[0-9]+\)?$', '')) <> private.pa_cmp(regexp_replace(mm.area, '\s*\(?ق ?[0-9]+\)?$', ''))) twin from mm where length(mm.k) > 6 and strpos(rw.seg, mm.k) > 0 order by length(mm.k) desc, mm.id limit 1) q on true),
 g as (select h.*, c.* from h left join lateral (select a.id by_act, p.no pno, p.until pu from public.acts a join mm on mm.id = a.data->>'mosque' and (mm.k = h.mk or length(mm.k) > 9 and strpos(h.mk, mm.k) > 0) join public.permits p on p.act_id = a.id and not coalesce(p.revoked, false), dc
   where a.dept = p_dept and a.data->>'comm' = p_comm and coalesce(a.data->>'status', '') not in ('ملغى', 'موقوف') and private.pa_int_days(a.data) @> h.ds and p.until > dc.e
     and (not h.twin or strpos(h.seg, private.pa_cmp(regexp_replace(mm.area, '\s*\(?ق ?[0-9]+\)?$', ''))) > 0)
     and (h.tm is not null and private.time_meets(regexp_replace(a.data->>'time', '^.*،', ''), h.tm) or (select count(*) from h o where o.mk = h.mk and o.ds && h.ds) = 1) order by p.until desc limit 1) c on true)
 select jsonb_build_object('letter', true, 'subj', (select replace(subj, ' — ', '، ') from dc), 'acts', jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', 'L' || n, 'type', 'درس ديني', 'mosque', nm, 'area', area, 'gov', gov, 'days', to_jsonb(ds),
     'time', tm, 'due', by_act is null, 'by', by_act, 'pno', pno, 'pu', pu, 'until', coalesce(pu, (select e from dc)))) order by n),
   'due', bool_or(by_act is null) and (select e from dc) <= (now() at time zone 'Asia/Kuwait')::date + 14, 'rend', coalesce(min((select e from dc)) filter (where by_act is null), min(pu)))
  from g having count(*) > 0 and bool_and(nm is not null and cardinality(ds) > 0));
exception when others then return null; end $x$;   /* كتاب غير مقروء لا يُسقط صفحة المنسق */
revoke all on function private.approval_rows(text, text, text) from public, anon, authenticated;
do $do$ declare d text; a text := $x$        end if;
      end if;
      ex := public.act_exec(ids);$x$; b text := $x$          r := jsonb_set(r, '{approvals}', (select coalesce(jsonb_agg(case when jsonb_array_length(coalesce(t.ap->'acts', '[]')) = 0 then t.ap || coalesce(private.approval_rows(r->>'dept', t.ap->>'no', c), '{}') else t.ap end order by t.o), '[]') from jsonb_array_elements(r->'approvals') with ordinality t(ap, o)));   -- v826b
        end if;
      end if;
      ex := public.act_exec(ids);$x$;
begin
  d := pg_get_functiondef('public.portal_me(text)'::regprocedure); if d like '%-- v826b%' then return; end if;
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v826b: portal_me ليست كما هو متوقع'; end if; execute replace(d, a, b); end $do$;

-- v391 (16/12/2026، طلب يوسف): التجديد مرتبط بالتصاريح والدروس. طُبّق على الإنتاج بثلاث خطوات: lesson_cover ثم renewal_permit_link ثم renewal_permit_link_2.
-- القاعدة: الدرس «مغطّى» إن كان تصريحه نفسه يتجاوز نهاية موافقته، أو جُدِّد بدرس أحدث للجالية نفسها (المسجد واليوم والوقت) بكتاب آخر.
-- لا حذف ولا تعديل لبيانات: ردود المنسقين القائمة باقية، ولا تظهر في الصندوق ما دام الدرس مغطّى.

-- 1) lesson_cover
create or replace function public.lsn_tok(t text) returns text[] language sql immutable set search_path to 'pg_catalog' as $f$
  select coalesce(array_agg(distinct w), '{}') from (select regexp_replace(x, '^ال(?=..)', '') w from regexp_split_to_table(regexp_replace(translate(regexp_replace(regexp_replace(coalesce(t, ''), '\([^)]*\)', ' ', 'g'), '[ً-ْـ]', '', 'g'), 'أإآٱىةؤئ', 'اااايهوي'), '[^ء-ي0-9]+', ' ', 'g'), ' ') x) q
   where w <> '' and w not in ('مسجد', 'بن', 'ابن', 'حافظ', 'شيخ', 'د', 'دكتور') $f$;
create or replace function public.lsn_slot(t text) returns text[] language sql immutable set search_path to 'pg_catalog' as $f$
  select case when cardinality(p) > 0 then p else (select coalesce(array_agg(d[1]), '{}') from regexp_matches(coalesce(t, ''), '\d+(?::\d+)?', 'g') d) end
    from (select array(select k from unnest(array['فجر', 'ظهر', 'عصر', 'مغرب', 'عشاء', 'جمعة']) k where case k when 'جمعة' then t ~ '(صلاة|خطبة) الجمعة|والجمعة' when 'ظهر' then t ~ 'صلاة الظهر|بعد الظهر' else t like '%' || k || '%' end) p) z $f$;
create or replace function public.lesson_cover(p_dept text, p_ids text[] default null) returns table(act text, base_end date, until date, kind text, pid text, pno text, code text, by_act text, by_n text, by_doc text, lect text, same_lect boolean)
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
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
      from b o join b x on x.id <> o.id and x.fam = o.fam and x.sl && o.sl cross join td
        cross join lateral (select exists (select 1 from regexp_split_to_table(coalesce(o.lect, ''), '\s*/\s*') ol, regexp_split_to_table(coalesce(x.lect, ''), '\s*/\s*') xl
          where lsn_tok(ol) <> '{}' and (cardinality(array(select unnest(lsn_tok(ol)) intersect select unnest(lsn_tok(xl)))) >= 2 or lsn_tok(ol) = lsn_tok(xl))) same) l
     where (p_ids is null or o.id = any(p_ids)) and coalesce(x.pu, x.e) > o.e and coalesce(x.pu, x.e) >= td.d and x.doc is distinct from o.doc
       and exists (select 1 from jsonb_array_elements(x.dd) w where o.dd @> jsonb_build_array(w))
       and (x.mid = o.mid and (l.same or x.s >= o.s + 90) or x.mid is distinct from o.mid and l.same and x.mt <> '{}' and o.mt <> '{}' and (x.mt <@ o.mt or o.mt <@ x.mt) and x.ar <> '{}' and (x.ar <@ o.ar or o.ar <@ x.ar) and (x.q is null or o.q is null or x.q = o.q)))
  select distinct on (c.act) c.act, c.base_end, c.until, c.kind, c.pid, c.pno, c.code, c.by_act, c.by_n, c.by_doc, c.lect, c.same_lect from c order by c.act, (c.kind = 'permit') desc, c.until desc, c.rk $f$;
revoke all on function public.lsn_tok(text), public.lsn_slot(text), public.lesson_cover(text, text[]) from public, anon, authenticated;
grant execute on function public.lesson_cover(text, text[]) to jl_portal;

-- 2) renewal_permit_link
create or replace function private.fn_patch(p_fn regprocedure, p_from text, p_to text) returns void language plpgsql set search_path to 'pg_catalog' as $f$
declare s text := pg_get_functiondef(p_fn); begin if (length(s) - length(replace(s, p_from, ''))) <> length(p_from) then raise exception 'patch %: not exactly once: %', p_fn, left(p_from, 60); end if; execute replace(s, p_from, p_to); end $f$;
revoke all on function private.fn_patch(regprocedure, text, text) from public;
select private.fn_patch('public.lesson_cover(text,text[])', '(l.same or x.s >= o.s + 90)', '(l.same or x.comm = o.comm and x.s >= o.s + 90)');

create or replace function public.lesson_due(p_dept text, p_doc text default null) returns table(doc text, act text, until date, due boolean, pid text, pno text, pu date, by_act text, by_n text)
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with td as (select (now() at time zone 'Asia/Kuwait')::date d),
  docs as (select x->>'no' no, max(x->>'end')::date e from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when p_dept = 'com_m' then 'docs' else p_dept || ':docs' end and x->>'end' ~ '^\d{4}-\d\d-\d\d$' and (p_doc is null or x->>'no' = p_doc) group by 1),
  a as materialized (select a.id, a.data->>'n' n, d.no, d.e from acts a join docs d on d.no = a.data->>'doc' where a.dept = p_dept and coalesce(a.data->>'status', '') not in ('ملغى', 'مؤجل')),
  c as materialized (select * from lesson_cover(p_dept, (select array_agg(id) from a)))
  select a.no, a.id, greatest(a.e, c.until), greatest(a.e, c.until) <= td.d + 45, coalesce(c.pid, p.id::text), coalesce(c.pno, p.no), case when c.pno is not null then c.until else p.until end, coalesce(c.by_act, a.id), coalesce(c.by_n, a.n)
    from a cross join td left join c on c.act = a.id left join lateral (select id, no, until from permits p where p.act_id = a.id and not coalesce(p.revoked, false) and p.until >= td.d order by p.until desc limit 1) p on c.act is null $f$;

create or replace function public.doc_renew_why(p_dept text, p_doc text) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select case when count(*) = 0 or bool_or(x.due) then null else
    'لا حاجة للتجديد الآن: ' || (array_agg(case when x.pno is not null then 'التصريح ' || x.pno || ' ساري حتى ' || to_char(x.pu, 'DD/MM/YYYY') else 'الموافقة سارية حتى ' || to_char(x.until, 'DD/MM/YYYY') end order by x.pno is null, x.until))[1] || '. يُفتح طلب التجديد قبل النهاية بـ45 يومًا.' end
    from lesson_due(p_dept, p_doc) x $f$;

create or replace function public.req_live_lessons(p_dept text, p_comm text, p_acts jsonb) returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with r as (select i, x, case when jsonb_typeof(x->'days') = 'array' then x->'days' else '[]' end dd from jsonb_array_elements(case when jsonb_typeof(p_acts) = 'array' then p_acts else '[]' end) with ordinality t(x, i)),
  mos as (select m->>'id' id, m->>'name' nm, m->>'area' ar from refs, jsonb_array_elements(data->'list') m where refs.id = case when p_dept = 'com_m' then 'mosques' else p_dept || ':mosques' end),
  a as materialized (select a.id, a.data d, case when jsonb_typeof(a.data->'days') = 'array' then a.data->'days' else '[]' end dd, coalesce(m.nm, a.data->>'mosRaw') nm, m.ar, p.no pno, p.until
     from acts a join lateral (select no, until from permits p where p.act_id = a.id and not coalesce(p.revoked, false) order by until desc limit 1) p on p.until > (now() at time zone 'Asia/Kuwait')::date + 45
     left join mos m on m.id = a.data->>'mosque' where a.dept = p_dept and coalesce(a.data->>'status', '') not in ('ملغى', 'مؤجل') and a.data->>'comm' in (p_comm, nullif(pa_family(p_comm), '')))
  select coalesce(jsonb_agg(z.j order by z.i), '[]') from (select distinct on (r.i) r.i, jsonb_build_object('i', r.i, 'act', a.id, 'n', a.d->>'n', 'mosque', a.nm, 'pno', a.pno, 'until', a.until) j from r join a
      on lsn_tok(a.nm) <> '{}' and lsn_tok(r.x->>'mosRaw') <> '{}' and (lsn_tok(a.nm) <@ lsn_tok(r.x->>'mosRaw') or lsn_tok(r.x->>'mosRaw') <@ lsn_tok(a.nm))
     and (coalesce(r.x->>'area', '') = '' or a.ar is null or lsn_tok(a.ar) <@ lsn_tok(r.x->>'area') or lsn_tok(r.x->>'area') <@ lsn_tok(a.ar))
     and lsn_slot(a.d->>'time') && lsn_slot(r.x->>'time')
     and (coalesce((a.d->>'daily')::boolean, false) or exists (select 1 from jsonb_array_elements(a.dd) w where r.dd @> jsonb_build_array(w)))
     and (lsn_tok(a.d->>'lect') = lsn_tok(r.x->>'lect') or cardinality(array(select unnest(lsn_tok(a.d->>'lect')) intersect select unnest(lsn_tok(r.x->>'lect')))) >= 2)
     order by r.i, a.until desc) z $f$;

create or replace function public.staff_lesson_cover() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
begin if my_role() is null or not dept_ok(cur_dept()) then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('act', c.act, 'until', c.until, 'pid', c.pid, 'pno', c.pno, 'by', nullif(c.by_act, c.act), 'n', c.by_n, 'doc', c.by_doc)), '[]') from lesson_cover(cur_dept()) c); end $f$;
revoke all on function public.lesson_due(text, text), public.doc_renew_why(text, text), public.req_live_lessons(text, text, jsonb), public.staff_lesson_cover() from public, anon, authenticated;
grant execute on function public.staff_lesson_cover() to authenticated;
grant execute on function public.lesson_due(text, text), public.doc_renew_why(text, text) to jl_portal;

select private.fn_patch('public.portal_renew(text,text,text,text)', 'declare l coord_links; ok boolean;', 'declare l coord_links; ok boolean; why text;');
select private.fn_patch('public.portal_renew(text,text,text,text)', $a$  select string_agg('• '$a$, $a$  /* التصريح ساري: لا يُطلب تجديده قبل وقته */
  if p_answer = 'نعم' then why := doc_renew_why(public.cur_dept(), p_doc); if why is not null then raise exception '%', why; end if; end if;
  select string_agg('• '$a$);
select private.fn_patch('public.portal_submit(text,jsonb)', 'k text := left', 'cv jsonb; why text; k text := left');
select private.fn_patch('public.portal_submit(text,jsonb)', '  insert into requests(status', $a$  if k = 'تجديد' and coalesce(p->>'renew_of', '') <> '' then why := doc_renew_why(public.cur_dept(), p->>'renew_of'); if why is not null then raise exception '%', why; end if; end if;
  if k in ('جديد','تجديد','نشاط غير مسجل') then cv := nullif(req_live_lessons(public.cur_dept(), l.comm, p->'acts'), '[]'); end if;
  if k = 'تجديد' and cv is not null then raise exception 'درس % تصريحه % ساري حتى %، فلا يحتاج تجديدًا الآن. احذفه من الطلب ثم أرسل الباقي.', cv->0->>'mosque', cv->0->>'pno', to_char((cv->0->>'until')::date, 'DD/MM/YYYY'); end if;
  insert into requests(status$a$);
select private.fn_patch('public.portal_submit(text,jsonb)', $a$'acts', coalesce(p->'acts','[]')))$a$, $a$'acts', coalesce(p->'acts','[]')) || case when cv is null then '{}'::jsonb else jsonb_build_object('cover', cv) end)$a$);
select private.fn_patch('public.jln_portal_expiry_push()', 'in (14, 3, 0) loop', $a$in (14, 3, 0)
    and doc_renew_why(public.cur_dept(), x->>'no') is null loop$a$);
select private.fn_patch('public.jlm_staff_portal_inbox()', 'and pa_renew_req(ra.doc_no) is null', 'and pa_renew_req(ra.doc_no) is null and doc_renew_why(public.cur_dept(), ra.doc_no) is null');
select private.fn_patch('public.portal_me(text)', 'rl text; nm text;', 'rl text; nm text; ld jsonb;');
select private.fn_patch('public.portal_me(text)', 'x.data->>''lect'', nm))) a where a.o <= 100));', $a$x.data->>'lect', nm))) a where a.o <= 100));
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
        end if;$a$);
select private.fn_patch('public.portal_me(text)', 'jsonb_agg(x || jsonb_build_object(''grp''', $a$jsonb_agg(x || case when ld->(x->>'id') ? 'by' then jsonb_build_object('ren', ld->(x->>'id')) else '{}'::jsonb end || jsonb_build_object('grp'$a$);

do $t$ declare o text := ''; w text; d text; begin
  foreach d in array array['2605-4218'] loop if doc_renew_why('com_m', d) is null then raise exception 'self-test %: should be covered', d; end if; end loop;
  foreach d in array array['2605-2296', '2606-4750', '2605-3371'] loop if doc_renew_why('com_m', d) is not null then raise exception 'self-test %: should be due', d; end if; end loop;
end $t$;;

-- 3) renewal_permit_link_2
select private.fn_patch('public.lesson_cover(text,text[])', 'from b o join b x on x.id <> o.id and x.fam = o.fam and x.sl && o.sl cross join td', 'from b o cross join lateral (select * from b x where x.id <> o.id and x.fam = o.fam and x.sl && o.sl and coalesce(x.pu, x.e) > o.e and (x.mid = o.mid or x.mt <@ o.mt or o.mt <@ x.mt) offset 0) x cross join td');
select private.fn_patch('public.tx_rows(text)', $a$a.data->>'end' >= td::text) live from acts a),$a$, $a$a.data->>'end' >= td::text)
                              and a.id not in (select c->>'act' from jsonb_array_elements(public.staff_lesson_cover()) c where c->>'by' is not null) live from acts a), /* درس جُدِّد بنشاط أحدث وتصريح ساري: لا متابعة تجديد ولا تصريح له */$a$);
do $t$ declare t timestamptz := clock_timestamp(); n int; m int; begin
  select count(*) into n from lesson_cover('com_m'); if n <> 33 then raise exception 'cover count %', n; end if;
  perform set_config('request.jwt.claims', '{"sub":"522438db-f174-434e-8397-1fea4316b459","role":"authenticated"}', true);
  select count(*) into m from tx_rows(null); if m = 0 then raise exception 'tx_rows empty'; end if;
  if clock_timestamp() - t > interval '4 seconds' then raise exception 'slow %', clock_timestamp() - t; end if; end $t$;;

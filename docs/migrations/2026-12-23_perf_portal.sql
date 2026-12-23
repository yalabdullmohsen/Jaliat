-- مطبّق على الإنتاج 23/12/2026 (perf_portal_20261223).
-- يعتمد على العمود is_kw من الترحيل v672_speed_security (نافذة أخرى).
-- 23/12/2026 (أمر يوسف: تسريع). النتائج نفسها حرفيًا: قورنت على 75 حسابًا في البوابة و280 نشاطًا و2148 مطابقة اسم و509 كتب قبل التطبيق.
-- portal_me من 136 إلى 26 م.ث، وportal_me_permits من 145 إلى 28، وقائمة وثيقة من 46 إلى 20.
-- السبب: دوال SQL صغيرة غير مضمّنة تُخطَّط من جديد مع كل صف؛ plpgsql تحفظ الخطة. وlesson_cover كانت تحلل كل الأنشطة لطلب جالية واحدة.
create or replace function public.act_effective_core(p_data jsonb, p_doc jsonb, p_today date) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare s text; e text; t text := to_char(p_today, 'YYYY-MM-DD'); st0 text := coalesce(p_data->>'status', ''); st text;
begin
  s := coalesce(nullif(p_data->>'start', ''), nullif(p_doc->>'start', ''), '');
  e := coalesce(greatest(least(nullif(p_data->>'end', '') collate "C", nullif(p_doc->>'end', '') collate "C"), nullif(p_data#>>'{ext,until}', '') collate "C"), '');
  st := case when st0 in ('ملغى', 'مؤجل', 'مكتمل') then st0
             when s = '' or e = '' then 'بلا تاريخ'
             when s collate "C" > t collate "C" then 'قادم'
             when e collate "C" < t collate "C" then 'منتهٍ'
             when e ~ '^\d{4}-\d{1,2}-\d{1,2}$' and to_date(e, 'YYYY-MM-DD') - p_today <= 14 then 'ينتهي قريباً'
             else 'جارٍ' end;
  return jsonb_build_object('start', s, 'end', e, 'status', st, 'live', st0 not in ('ملغى', 'مؤجل') and s <> '' and e <> '' and e collate "C" >= s collate "C");
end $f$;

create or replace function public.act_effective(p_data jsonb, p_dept text DEFAULT 'com_m'::text, p_today date DEFAULT NULL::date) returns jsonb language plpgsql stable set search_path to 'public' as $f$
declare d jsonb; k text := p_data->>'doc';
begin
  if k is not null then
    select jsonb_path_query_first(r.data, '$.list[*] ? (@.no == $n)', jsonb_build_object('n', k)) into d
      from public.refs r where r.id = case when coalesce(p_dept, 'com_m') = 'com_m' then 'docs' else p_dept || ':docs' end;
  end if;
  return public.act_effective_core(p_data, d, coalesce(p_today, (now() at time zone 'Asia/Kuwait')::date));
end $f$;

create or replace function public.act_effective_status(p_data jsonb, p_dept text DEFAULT 'com_m'::text, p_today date DEFAULT NULL::date) returns text language plpgsql stable set search_path to 'public' as $f$
begin return public.act_effective(p_data, p_dept, p_today)->>'status'; end $f$;

create or replace function public.pa_lect_match(lect text, nm text) returns boolean language plpgsql immutable security definer set search_path to 'public' as $f$
declare y text := public.pa_norm(nm); kb text[]; ka text[]; p text; x text;
begin
  if y = '' then return false; end if;
  foreach p in array regexp_split_to_array(coalesce(lect, ''), '\s*[/،,]\s*') loop
    x := public.pa_norm(p); continue when x = '';
    if x = y then return true; end if;
    if least(array_length(string_to_array(x, ' '), 1), array_length(string_to_array(y, ' '), 1)) >= 2 and (x like y || ' %' or y like x || ' %') then return true; end if;
    if kb is null then kb := private.name_key(nm); end if;
    ka := private.name_key(p);
    if ka[1] = kb[1] or (select count(distinct w) from unnest(ka) w where w = any (kb)) >= 2 then return true; end if;
  end loop;
  return false;
end $f$;

-- طلب محدد بأنشطة: تُحلَّل أنشطة عائلة الجالية نفسها وحدها (الدرس البديل لا يكون إلا منها)
select private.fn_patch('public.lesson_cover(text,text[])'::regprocedure, $q$  a as materialized (select a.id,$q$, $q$  af as materialized (select z.id, case when z.data->>'comm' like 'الهندية –%' or z.data->>'comm' like 'الهندية -%' then regexp_replace(z.data->>'comm', '\s+[-–—]\s+', ' – ', 'g') else coalesce(nullif(pa_family(z.data->>'comm'), ''), split_part(regexp_replace(coalesce(z.data->>'comm', ''), '\s+[-–—]\s+', ' - ', 'g'), ' - ', 1)) end fam from acts z where p_ids is not null and z.dept = p_dept),
  a as materialized (select a.id,$q$);
select private.fn_patch('public.lesson_cover(text,text[])'::regprocedure, $q$not in ('ملغى', 'مؤجل')),$q$, $q$not in ('ملغى', 'مؤجل')
      and (p_ids is null or a.id in (select z.id from af z where z.fam in (select f.fam from af f where f.id = any(p_ids))))),$q$);
select private.fn_patch('public.portal_me(text)'::regprocedure, $q$from public.lesson_due(r->>'dept') d;$q$, $q$from public.lesson_due_in(r->>'dept', (select coalesce(array_agg(q.no), '{}') from (select x->>'doc' no from jsonb_array_elements(r->'acts') x union select y->>'no' from jsonb_array_elements(case when jsonb_typeof(r->'approvals') = 'array' then r->'approvals' else '[]' end) y) q where q.no is not null)) d;$q$);
-- تصاريح تنتهي في اليوم نفسه كان ترتيبها يتبدل بين فتحة وأخرى
select private.fn_patch('public.portal_me_permits(text)'::regprocedure, $q$'ساري' end) order by p.until desc)$q$, $q$'ساري' end) order by p.until desc, p.no, p.id)$q$);

-- is_kw عمود محسوب محفوظ من الشرط نفسه؛ لا حاجة لإعادة حسابه لما ليس فيه
alter policy "members read watheqa" on public.watheqa_docs using (((select my_role()) is not null) and (is_kw or wq_refs_known(coalesce(subj, '') || ' ' || coalesce(body, ''))));

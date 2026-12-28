-- v759a: مسجد مسجل باسمين لا يخفي التعارض عن الإصدار الآلي: «احمد الرويشد» و«أحمد محمد الرويشد» في الفروانية (واقعة 27/12/2026: تصريحان لجاليتين في وقت واحد). يعود للموظف ولا يُلغى شيء.
-- احتمال لا يقين: المنطقة نفسها، وأول الاسم وآخره واحد والزيادة في الوسط (الزيادة في أوله قد تكون الابن لا الأب). مثله في الواجهة mosKin (add76)
create or replace function private.mosque_kin(p_dept text, p_a text, p_b text) returns boolean language sql stable set search_path to 'pg_catalog', 'public' as $f$
  with m as (select q.id, regexp_split_to_array(btrim(regexp_replace(coalesce(private.mosque_key(regexp_replace(q.name, '\(.*?\)', ' ', 'g')), ''), '^جامع ', '')), '\s+') w, btrim(regexp_replace(replace(coalesce(public.norm_ar(q.area), ''), 'جليب الشيوخ', 'الجليب'), '\s*\(?(ق|قطعه)\s*\d+.*$', '')) ar from public.mosques_n q where q.dept = p_dept and q.id in (p_a, p_b))
  select p_a = p_b or exists (select 1 from m x, m y where x.id = p_a and y.id = p_b and x.ar <> '' and x.ar = y.ar and least(cardinality(x.w), cardinality(y.w)) >= 2 and x.w[1] = y.w[1] and x.w[cardinality(x.w)] = y.w[cardinality(y.w)] and (x.w <@ y.w or y.w <@ x.w)) $f$;
revoke all on function private.mosque_kin(text, text, text) from public, anon, authenticated;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$x.id <> a.id and x.data->>'mosque' = a.data->>'mosque' and coalesce(x.data->>'status', '') = 'مجدول'
           and$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v759a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$x.id <> a.id and (x.data->>'mosque' = a.data->>'mosque' or x.data->>'comm' is distinct from a.data->>'comm' and x.data->>'doc' is distinct from a.data->>'doc' and private.mosque_kin(dp, x.data->>'mosque', a.data->>'mosque')) and coalesce(x.data->>'status', '') = 'مجدول'
           and$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$if found then why := 'تعارض مع التصريح ' || other || ' في المسجد والوقت نفسيهما'; end if; end if;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v759a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$if found then why := 'تعارض مع التصريح ' || other || (select case when y.data->>'mosque' = a.data->>'mosque' then ' في المسجد والوقت نفسيهما' else ' بالوقت نفسه، وقد يكون المسجد نفسه باسم: ' || coalesce((select q.name from public.mosques_n q where q.dept = dp and q.id = y.data->>'mosque'), '') end from public.permits p3 join public.acts y on y.id = p3.act_id where p3.no = other limit 1); end if; end if;$x$); end $do$;

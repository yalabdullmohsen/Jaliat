-- v808b (أمر يوسف 29/12/2026 «سرّع البوابة للجميع»): بيانات البوابة تقرأ سجل الموافقات والمساجد مرة واحدة لا مرة لكل نشاط، و«التصاريح» لا تعيد حساب البوابة كلها. الناتج نفسه.
do $do$ declare d text := pg_get_functiondef('public.portal_info(text)'::regprocedure); a text := $x$docs as (select distinct on (d->>'no') d from refs r, jsonb_array_elements(r.data->'list') d where r.id = public.jl_ref('docs') order by d->>'no'),$x$; begin
  if length(d) - length(replace(d, a, '')) <> 1 * length(a) then raise exception 'v808b: public.portal_info(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$docs as materialized (select distinct on (d->>'no') d from refs r, jsonb_array_elements(r.data->'list') with ordinality z(d, o) where r.id = public.jl_ref('docs') order by d->>'no', o),$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.portal_info(text)'::regprocedure); a text := $x$mos as (select m from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques'))$x$; begin
  if length(d) - length(replace(d, a, '')) <> 1 * length(a) then raise exception 'v808b: public.portal_info(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$mos as materialized (select m from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques')),
  -- الموافقات والمساجد بمفاتيحها: كان السجل كله يُقرأ مرة لكل نشاط
  dm as materialized (select coalesce(jsonb_object_agg(d->>'no', d), '{}') j, public.cur_dept() dp, (now() at time zone 'Asia/Kuwait')::date t from docs where d->>'no' is not null),
  mm as materialized (select coalesce(jsonb_object_agg(m->>'id', m), '{}') j from mos where m->>'id' is not null)$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.portal_info(text)'::regprocedure); a text := $x$(select m->>'name' from mos where m->>'id' = a.data->>'mosque')$x$; begin
  if length(d) - length(replace(d, a, '')) <> 2 * length(a) then raise exception 'v808b: public.portal_info(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$(select j->(a.data->>'mosque')->>'name' from mm)$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.portal_info(text)'::regprocedure); a text := $x$(select m->>'area' from mos where m->>'id' = a.data->>'mosque')$x$; begin
  if length(d) - length(replace(d, a, '')) <> 1 * length(a) then raise exception 'v808b: public.portal_info(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$(select j->(a.data->>'mosque')->>'area' from mm)$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.portal_info(text)'::regprocedure); a text := $x$(select d->>'end' from docs where d->>'no' = a.data->>'doc' limit 1)$x$; begin
  if length(d) - length(replace(d, a, '')) <> 1 * length(a) then raise exception 'v808b: public.portal_info(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$(select j->(a.data->>'doc')->>'end' from dm)$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.portal_info(text)'::regprocedure); a text := $x$public.act_effective_status(a.data, a.dept)$x$; begin
  if length(d) - length(replace(d, a, '')) <> 1 * length(a) then raise exception 'v808b: public.portal_info(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$(select case when coalesce(a.dept, 'com_m') = dp then public.act_effective_core(a.data, j->(a.data->>'doc'), t)->>'status' else public.act_effective_status(a.data, a.dept) end from dm)$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('public.portal_me_permits(text)'::regprocedure); a text := $x$me jsonb := portal_me(p_s)$x$; begin
  if length(d) - length(replace(d, a, '')) <> 1 * length(a) then raise exception 'v808b: public.portal_me_permits(text) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$me jsonb := jlp_portal_me(p_s)$x$); end $do$;

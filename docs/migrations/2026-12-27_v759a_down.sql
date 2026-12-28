-- تراجع v759a
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$if found then why := 'تعارض مع التصريح ' || other || (select case when y.data->>'mosque' = a.data->>'mosque' then ' في المسجد والوقت نفسيهما' else ' بالوقت نفسه، وقد يكون المسجد نفسه باسم: ' || coalesce((select q.name from public.mosques_n q where q.dept = dp and q.id = y.data->>'mosque'), '') end from public.permits p3 join public.acts y on y.id = p3.act_id where p3.no = other limit 1); end if; end if;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v759a_down: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$if found then why := 'تعارض مع التصريح ' || other || ' في المسجد والوقت نفسيهما'; end if; end if;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$x.id <> a.id and (x.data->>'mosque' = a.data->>'mosque' or x.data->>'comm' is distinct from a.data->>'comm' and x.data->>'doc' is distinct from a.data->>'doc' and private.mosque_kin(dp, x.data->>'mosque', a.data->>'mosque')) and coalesce(x.data->>'status', '') = 'مجدول'
           and$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v759a_down: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$x.id <> a.id and x.data->>'mosque' = a.data->>'mosque' and coalesce(x.data->>'status', '') = 'مجدول'
           and$x$); end $do$;
drop function private.mosque_kin(text, text, text);

do $do$ declare r record; d text; begin
  for r in select * from (values
    (1, 'public.permits_portal_push_trg()', $x$private.permit_push_body(new.data->>'mosque', new.data->>'sheikh', new.until)$x$, $x$'التصريح ' || coalesce(new.no, '') || '، ' || coalesce(new.data->>'mosque', '') || '، ساري حتى ' || to_char(new.until, 'DD/MM/YYYY')$x$),
    (2, 'private.permit_auto_reply(text,text,uuid)', $x$private.permit_push_body(r.mos, r.sh, r.u) else private.permit_push_body(null, r.sh, null, r.n) end$x$, $x$'التصريح ' || r.no || '، ' || coalesce(r.mos, '') || '، ساري حتى ' || to_char(r.u, 'DD/MM/YYYY') else left('عددها ' || r.n || ': ' || r.sh, 160) end$x$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v753a_down: % ليست كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;
drop function if exists private.permit_push_body(text, text, date, bigint);
drop function if exists public.portal_me_permit_seen(text, uuid[]);
-- الجدول سجل اطلاع فقط ويبقى: لا حذف بيانات في التراجع

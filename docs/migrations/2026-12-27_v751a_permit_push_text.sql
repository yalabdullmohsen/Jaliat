-- v751a (طلب يوسف 27/12/2026): إشعار المنسق ونائبه يقول إن الموافقة تمت وصدر التصريح
do $do$ declare r record; d text; begin
  for r in select * from (values
    (1, 'public.permits_portal_push_trg()', $x$'صدر تصريح نشاطكم'$x$, $x$'تمت الموافقة وصدر تصريح نشاطكم'$x$),
    (2, 'private.permit_auto_reply(text,text,uuid)', $x$'صدر تصريح نشاطكم' else 'صدرت تصاريح أنشطتكم' end$x$, $x$'تمت الموافقة وصدر تصريح نشاطكم' else 'تمت الموافقة وصدرت تصاريح أنشطتكم' end$x$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v751a: % ليست كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;

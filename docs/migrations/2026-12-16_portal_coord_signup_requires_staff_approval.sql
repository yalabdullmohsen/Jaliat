-- قرار يوسف 16/12/2026 («نعم»): حساب المنسق الجديد يعتمده موظف، لأن المطابقة كانت بالهاتف وحده. الخطباء بلا تغيير. (طبّقه المنسّق المركزي 20261216200345)
do $m$
declare d text; a constant text := $q$elsif g.kind = 'coord' then$q$;
begin
  d := pg_get_functiondef('public.portal_auto_decide(uuid)'::regprocedure);
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'anchor not found exactly once'; end if;
  if d like '%' || a || '%return ''يحتاج قرار الموظف'';%cm := g.comm%' then return; end if;
  execute replace(d, a, a || $q$
    return 'يحتاج قرار الموظف';$q$);
end $m$;

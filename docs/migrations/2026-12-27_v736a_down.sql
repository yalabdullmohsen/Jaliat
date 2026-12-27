-- تراجع v736a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا.
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.req_portal_push_trg()', $a$  elsif pg_trigger_depth() > 1 and auth.uid() is not null and new.data->>'reply' like 'أُلغي التصريح رقم %' and exists (
      select 1 from permits p join acts a on a.id = p.act_id where new.data->'permits' ? p.id::text and p.revoked and new.data->>'reply' ~ ('^أُلغي التصريح رقم ' || regexp_replace(p.no, '([^[:alnum:]])', '\\\1', 'g') || '(\.|،)') and a.data->>'comm' in (c, nullif(pa_family(c), '')) and p.until >= (now() at time zone 'Asia/Kuwait')::date) then
    null;   /* إشعار «أُلغي تصريح نشاطكم» يصل من التصريح نفسه */
  elsif coalesce(new.data->>'reply','') <> '' and new.data->>'reply' is distinct from old.data->>'reply' then$a$, $b$  elsif coalesce(new.data->>'reply','') <> '' and new.data->>'reply' is distinct from old.data->>'reply' then$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v736a: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;

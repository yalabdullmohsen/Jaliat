-- v736a: إلغاء تصريح صدر من طلب في البوابة كان يرسل للمنسق إشعارين بالخبر نفسه (رد الطلب، ثم إلغاء التصريح). يصل الآن إشعار الإلغاء وحده.
-- نص رد الطلب يتصحّح كما هو، ولا يتغير إشعار أي رد آخر.
set local lock_timeout = '10s';
select private.fn_patch('public.req_portal_push_trg()', $a$  elsif coalesce(new.data->>'reply','') <> '' and new.data->>'reply' is distinct from old.data->>'reply' then$a$, $b$  elsif pg_trigger_depth() > 1 and auth.uid() is not null and new.data->>'reply' like 'أُلغي التصريح رقم %' and exists (
      select 1 from permits p join acts a on a.id = p.act_id where new.data->'permits' ? p.id::text and p.revoked and new.data->>'reply' ~ ('^أُلغي التصريح رقم ' || regexp_replace(p.no, '([^[:alnum:]])', '\\\1', 'g') || '(\.|،)') and a.data->>'comm' in (c, nullif(pa_family(c), '')) and p.until >= (now() at time zone 'Asia/Kuwait')::date) then
    null;   /* إشعار «أُلغي تصريح نشاطكم» يصل من التصريح نفسه */
  elsif coalesce(new.data->>'reply','') <> '' and new.data->>'reply' is distinct from old.data->>'reply' then$b$);
do $chk$ begin if position('يصل من التصريح نفسه' in pg_get_functiondef('public.req_portal_push_trg()'::regprocedure)) = 0 then raise exception 'v736a: لم يصل الترقيع'; end if; end $chk$;

-- Restore the original wrapper without touching requests or files.
begin;
select private.fn_patch('public.portal_me_submit(text,jsonb)',
$new$  if (r->>'ok') is distinct from 'true' then return r; end if;
  return r || jsonb_build_object('file_count',injaz_portal_write.finalize_request(p_s,(r->>'no')::bigint,p->'files'));$new$,
$old$  select coalesce(jsonb_agg(x), '[]') into f from (select x from jsonb_array_elements_text(coalesce(p->'files','[]')) x where x like 'portal/' || a.id || '/%' and x ~ '^[a-z0-9/._-]+$' limit 10) t;
  update requests set files = f, data = data || jsonb_build_object('by', jsonb_build_object('id', a.id, 'name', a.name, 'role', a.role)) where no = (r->>'no')::bigint;
  return r;$old$);
drop function injaz_portal_write.finalize_request(text,bigint,jsonb);
drop schema injaz_portal_write;
commit;

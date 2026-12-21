-- Portal sessions are not staff JWTs. Keep staff RLS unchanged.
-- Only the authenticated portal wrapper can finalize a request inserted in this transaction.
begin;
create schema injaz_portal_write;
revoke all on schema injaz_portal_write from public, anon, authenticated;
grant usage on schema injaz_portal_write to jl_portal;

create function injaz_portal_write.finalize_request(
  p_s text, p_no bigint, p_files jsonb
) returns integer
language plpgsql security definer
set search_path = pg_catalog
as $fn$
declare
  a public.portal_accounts := public.pa_acc(p_s);
  v_files jsonb := coalesce(nullif(p_files,'null'::jsonb),'[]'::jsonb);
  v_path text;
  v_seen text[] := '{}'::text[];
  v_count integer;
begin
  if jsonb_typeof(v_files) <> 'array' then
    raise exception 'صيغة المرفقات غير صحيحة. أعد اختيارها.';
  end if;
  if jsonb_array_length(v_files) > 10 then
    raise exception 'الحد الأقصى عشرة مرفقات للطلب.';
  end if;
  for v_path in select value #>> '{}' from jsonb_array_elements(v_files) as f(value) loop
    if v_path is null or length(v_path)>512
      or left(v_path,length('portal/' || a.id || '/')) <> 'portal/' || a.id || '/'
      or v_path !~ '^[a-z0-9/._-]+$' or v_path ~ '(^|/)\.{1,2}(/|$)|//|/$'
      or v_path = any(v_seen)
      or not exists (select 1 from storage.objects o where o.bucket_id='requests' and o.name=v_path)
      or exists (select 1 from public.requests r where r.files ? v_path)
    then raise exception 'تعذّر ربط أحد المرفقات. أعد رفعه قبل إرسال الطلب.'; end if;
    v_seen := array_append(v_seen,v_path);
  end loop;
  update public.requests q
  set files=v_files, data=q.data || jsonb_build_object('by',jsonb_build_object('id',a.id,'name',a.name,'role',a.role))
  where q.no=p_no and q.xmin=pg_current_xact_id()::xid
    and q.dept=a.dept and q.data->>'comm'=a.comm and q.data->>'src'='portal'
    and q.data->>'coord'=left(btrim(a.name),80)
    and not q.data ? 'by' and q.files='[]'::jsonb;
  get diagnostics v_count = row_count;
  if v_count <> 1 then raise exception 'لم يكتمل حفظ الطلب ومرفقاته. لم يُرسل الطلب؛ حاول مرة أخرى.'; end if;
  return jsonb_array_length(v_files);
end
$fn$;
revoke all on function injaz_portal_write.finalize_request(text,bigint,jsonb) from public, anon, authenticated;
grant execute on function injaz_portal_write.finalize_request(text,bigint,jsonb) to jl_portal;

-- Preserve the existing endpoint, owner, ACL and request validations.
select private.fn_patch('public.portal_me_submit(text,jsonb)',
$old$  select coalesce(jsonb_agg(x), '[]') into f from (select x from jsonb_array_elements_text(coalesce(p->'files','[]')) x where x like 'portal/' || a.id || '/%' and x ~ '^[a-z0-9/._-]+$' limit 10) t;
  update requests set files = f, data = data || jsonb_build_object('by', jsonb_build_object('id', a.id, 'name', a.name, 'role', a.role)) where no = (r->>'no')::bigint;
  return r;$old$,
$new$  if (r->>'ok') is distinct from 'true' then return r; end if;
  return r || jsonb_build_object('file_count',injaz_portal_write.finalize_request(p_s,(r->>'no')::bigint,p->'files'));$new$);
commit;

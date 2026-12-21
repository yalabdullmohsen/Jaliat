CREATE OR REPLACE FUNCTION public.req_file_ok(p_name text, p_owner text DEFAULT NULL::text, p_write boolean DEFAULT false)
 RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog', 'public'
AS $function$
declare me uuid := auth.uid(); r text; s1 text; s2 text; linked boolean := false; ok boolean := false; d text;
begin
  if me is null or p_name is null then return false; end if;
  r := public.my_role();
  if r is null then return false; end if;
  s1 := split_part(p_name, '/', 1); s2 := split_part(p_name, '/', 2);
  for d in select q.dept from public.requests q where q.id::text = s1 loop
    linked := true; ok := ok or public.dept_ok(d); end loop;
  if p_write then
    if linked then return r in ('admin', 'editor') and ok; end if;
    if s1 = 'visits' then return p_name ~ '^visits/[A-Za-z0-9_.-]{1,120}(/[A-Za-z0-9_.-]{1,120}){0,2}$' and p_name !~ '\.\.'; end if;
    return r in ('admin', 'editor') and p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9]{1,3}\.[a-z0-9]{1,8}$';
  end if;
  for d in select q.dept from public.requests q where jsonb_typeof(q.files) = 'array' and q.files ? p_name
           union all select x.dept from public.sermon_recs x where x.path = p_name
           union all select v.dept from public.visits v where v.photo = p_name
           union all select m.dept from public.wa_messages m where jsonb_typeof(m.media) = 'array' and m.media @> jsonb_build_array(jsonb_build_object('path', p_name))
           union all select pm.dept from public.permits pm where s1 = 'permits' and pm.data->>'ext_path' = p_name
           union all select a.dept from public.portal_accounts a where s1 = 'portal' and a.id::text = s2 loop
    linked := true; ok := ok or public.dept_ok(d); end loop;
  if linked then return ok; end if;
  return (p_owner is not null and p_owner = me::text) or (r = 'admin' and public.my_dept() = 'all');
end $function$;
-- الوضع الحالي في الإنتاج: التنفيذ مفتوح للجميع (الافتراضي في Postgres) ثم صلاحيات صريحة
grant usage on schema public, storage, auth to anon, authenticated;
grant select, insert on storage.objects to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- السياسات الثلاث كما في الإنتاج (roles = public)
create policy "members upload visit photos" on storage.objects for insert to public with check (bucket_id='requests' and name like 'visits/%' and (select my_role()) is not null and req_file_ok(name,null,true));
create policy "members read request files" on storage.objects for select to public using (bucket_id='requests' and req_file_ok(name, coalesce(owner_id, owner::text), false));
create policy "editors upload request files" on storage.objects for insert to public with check (bucket_id='requests' and my_role() = any(array['admin','editor']) and req_file_ok(name,null,true));
-- سياسة افتراضية لمجلد عام (مثال: bucket عام يقرأه الزائر) لاختبار تقييم السياسات المتعددة
create policy "public bucket read" on storage.objects for select to anon, authenticated using (bucket_id='pub');
insert into public.profiles values ('11111111-1111-1111-1111-111111111111','editor','com_m'),('22222222-2222-2222-2222-222222222222','viewer','com_m');
insert into public.requests values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','com_m','["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/1.pdf"]');
insert into storage.objects(bucket_id,name,owner,owner_id) values ('requests','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/1.pdf',null,null),('pub','logo.png',null,null),('requests','visits/x.jpg','11111111-1111-1111-1111-111111111111','11111111-1111-1111-1111-111111111111');

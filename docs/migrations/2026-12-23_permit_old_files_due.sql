-- مطبّق 23/12/2026 (الاسم المسجل permit_old_files_due_20261223). موافقة يوسف: حُذفت 274 نسخة مستبدلة (89 م.ب) وبقي الملف الحالي لكل تصريح.
-- الحد الزمني يقصر الاختيار على تلك الدفعة؛ أي دفعة لاحقة تحتاج موافقة وحدًّا جديدًا.
create or replace function public.permit_old_due(p_limit integer default 100)
 returns table(path text)
 language sql stable security definer
 set search_path to 'pg_catalog', 'public'
as $f$
  select o.name from storage.objects o
   where o.bucket_id = 'permits' and o.created_at <= '2026-12-22 13:05:05+00'
     and not exists (select 1 from public.permit_files x where x.path = o.name)
     and exists (select 1 from public.permit_files f join storage.objects c on c.bucket_id = 'permits' and c.name = f.path
                  where f.permit_id::text = split_part(o.name, '/', 2) and f.path <> o.name
                    and f.history @> jsonb_build_array(jsonb_build_object('path', o.name)))
   order by o.name limit least(greatest(coalesce(p_limit, 100), 1), 100) $f$;
revoke all on function public.permit_old_due(integer) from public, anon, authenticated;
grant execute on function public.permit_old_due(integer) to service_role;

-- v722a (26/12/2026): هدوء الخادم والتخزين
-- 1) ثلاث مهام كانت تبدأ معًا كل دقيقة (4300 اتصال يوميًا) تصير واحدة: سبب «job startup timeout» ومهلات الموظفين المتفرقة
-- 2) تنبيه حين يقترب التخزين من حده قبل أن يتوقف رفع التسجيلات
-- 3) تنظيف مرفقات وثيقة المؤقتة التي طُوبقت بأصلها حرفيًا (قرار 15/12/2026): جاهز ومطفأ، ولا يعمل إلا بـ settings.wq_att_store.clean_verified
create or replace function private.minute_tick() returns void language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare s text; e text;
begin
  foreach s in array array['select public.wqx_process(300)', 'select public.permit_auto_run()', 'select private.permit_pdf_tick()'] loop
    e := null;
    begin execute s; exception when query_canceled or others then e := left(sqlerrm, 160); end;
    if e is not null then
      /* تعثر عابر = تحذير، وثلاث مرات متتابعة = حرج يصل المدير */
      insert into public.health_events(key, source, severity, message, action) values ('tick:' || substring(s from '\.(\w+)\('), 'المهام المجدولة', 'تحذير', 'تعثرت ' || substring(s from '\.(\w+)\(') || ': ' || e, 'راجع private.minute_tick')
        on conflict (key) do update set last_seen = now(), message = excluded.message, closed_at = null, status = 'مفتوح',
          hits = case when health_events.status = 'مفتوح' then health_events.hits + 1 else 1 end,
          severity = case when health_events.status = 'مفتوح' and health_events.hits >= 2 then 'حرج' else 'تحذير' end;
    end if;
  end loop; end $function$;
revoke all on function private.minute_tick() from public, anon, authenticated;

select private.fn_patch('public.health_check()',
  $a$and (key not in ('permit_auto','permit_pdf','dept_sep','policy_fn') or (key = 'permit_auto' and last_seen < now() - interval '2 hours'));$a$,
  $b$and (key not in ('permit_auto','permit_pdf','dept_sep','policy_fn') and key not like 'tick:%' or ((key = 'permit_auto' or key like 'tick:%') and last_seen < now() - interval '2 hours'));$b$);

create or replace function private.storage_mb() returns integer language sql stable security definer set search_path to 'pg_catalog' as $function$
  select (coalesce(sum((metadata ->> 'size')::bigint), 0) / 1048576)::int from storage.objects $function$;
revoke all on function private.storage_mb() from public, anon, authenticated;
select private.fn_patch('private.health_more()',
  $a$      ('sources:untracked', 'مصادر البيانات',$a$,
  $b$      ('storage:near', 'التخزين', case when private.storage_mb() >= 940 then 'حرج' else 'تحذير' end, 'التخزين ' || private.storage_mb() || ' من 1024 م.ب، وعند امتلائه يتوقف رفع التسجيلات والملفات', 'نظّف المرفقات المؤقتة أو قلّل مدة حفظ الصوت', private.storage_mb() >= 820),
      ('sources:untracked', 'مصادر البيانات',$b$);

create or replace function private.wq_att_clean_on() returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $function$
  select coalesce((select (value->>'clean_verified')::boolean from public.settings where key = 'wq_att_store'), false) $function$;
revoke all on function private.wq_att_clean_on() from public, anon, authenticated;
select private.fn_patch('public.wq_att_purge_next(integer)',
  $a$   order by l.size desc limit least(greatest(coalesce(p_limit, 100), 1), 200)$a$,
  $b$  union all
  select l.path, 'origin' from private.wq_att_files l join storage.objects o on o.bucket_id = 'wq-att' and o.name = l.path join public.watheqa_docs d on d.id = l.doc_id
   where private.wq_att_clean_on() and l.purged_at is null and not l.keep and l.dup_of is null and l.origin_verified_at is not null and l.first_seen < now() - interval '24 hours'
     and length(coalesce(d.att_text, '')) > 20 and btrim(o.metadata ->> 'eTag', '"') = l.md5 and (o.metadata ->> 'size')::bigint = l.size
     and not exists (select 1 from private.wq_att_files k where k.dup_of = l.path and k.purged_at is null)
   order by 1 limit least(greatest(coalesce(p_limit, 100), 1), 200)$b$);
select private.fn_patch('public.wq_att_purge_done(text[])',
  $a$purge_reason = 'dup'
   where f.path = any(p_paths) and f.purged_at is null and f.dup_of is not null and$a$,
  $b$purge_reason = case when f.dup_of is null then 'origin' else 'dup' end
   where f.path = any(p_paths) and f.purged_at is null and (f.dup_of is not null or f.origin_verified_at is not null) and$b$);

-- الجدولة: المهام القديمة تبقى موقوفة للرجوع إليها
do $do$ begin
  if to_regprocedure('cron.schedule(text,text,text)') is null then return; end if;  -- النسخة المحلية بلا جدولة
  perform cron.schedule('injaz-minute', '* * * * *', 'select private.minute_tick()');
  perform cron.alter_job(jobid, active := false) from cron.job where jobname in ('wqx-process', 'injaz-permit-auto', 'injaz-permit-pdf');
end $do$;

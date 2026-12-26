-- تراجع v722a: تعود المهام الثلاث منفصلة أولًا، ثم النصوص السابقة. لا يمس صفًا واحدًا.
do $do$ begin
  if to_regprocedure('cron.schedule(text,text,text)') is null then return; end if;
  perform cron.alter_job(jobid, active := true) from cron.job where jobname in ('wqx-process', 'injaz-permit-auto', 'injaz-permit-pdf');
  perform cron.unschedule(jobid) from cron.job where jobname = 'injaz-minute';
end $do$;
-- تراجع v722a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا.
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.wq_att_purge_done(text[])', $a$purge_reason = case when f.dup_of is null then 'origin' else 'dup' end
   where f.path = any(p_paths) and f.purged_at is null and (f.dup_of is not null or f.origin_verified_at is not null) and$a$, $b$purge_reason = 'dup'
   where f.path = any(p_paths) and f.purged_at is null and f.dup_of is not null and$b$),
    (1, 'public.wq_att_purge_next(integer)', $a$  union all
  select l.path, 'origin' from private.wq_att_files l join storage.objects o on o.bucket_id = 'wq-att' and o.name = l.path join public.watheqa_docs d on d.id = l.doc_id
   where private.wq_att_clean_on() and l.purged_at is null and not l.keep and l.dup_of is null and l.origin_verified_at is not null and l.first_seen < now() - interval '24 hours'
     and length(coalesce(d.att_text, '')) > 20 and btrim(o.metadata ->> 'eTag', '"') = l.md5 and (o.metadata ->> 'size')::bigint = l.size
     and not exists (select 1 from private.wq_att_files k where k.dup_of = l.path and k.purged_at is null)
   order by 1 limit least(greatest(coalesce(p_limit, 100), 1), 200)$a$, $b$   order by l.size desc limit least(greatest(coalesce(p_limit, 100), 1), 200)$b$),
    (2, 'private.health_more()', $a$      ('storage:near', 'التخزين', case when private.storage_mb() >= 940 then 'حرج' else 'تحذير' end, 'التخزين ' || private.storage_mb() || ' من 1024 م.ب، وعند امتلائه يتوقف رفع التسجيلات والملفات', 'نظّف المرفقات المؤقتة أو قلّل مدة حفظ الصوت', private.storage_mb() >= 820),
      ('sources:untracked', 'مصادر البيانات',$a$, $b$      ('sources:untracked', 'مصادر البيانات',$b$),
    (3, 'public.health_check()', $a$and (key not in ('permit_auto','permit_pdf','dept_sep','policy_fn') and key not like 'tick:%' or ((key = 'permit_auto' or key like 'tick:%') and last_seen < now() - interval '2 hours'));$a$, $b$and (key not in ('permit_auto','permit_pdf','dept_sep','policy_fn') or (key = 'permit_auto' and last_seen < now() - interval '2 hours'));$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v722a: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;
drop function if exists private.minute_tick();
drop function if exists private.storage_mb();
drop function if exists private.wq_att_clean_on();

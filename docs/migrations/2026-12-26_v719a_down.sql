-- تراجع v719a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا، ويُبقي الفهرس requests_rid_key لأنه بلا أثر على ما سواه.
-- استبدال صريح يشترط وجود النص مرة واحدة، لأن private.fn_patch تتخطى الإزالة (النص السابق جزء من الحالي).
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.portal_renew(text,text,text,text)', $a$  select * into prev from renew_answers where doc_no = p_doc for update;
  if found and prev.comm is distinct from l.comm then
    if prev.answer = p_answer then return jsonb_build_object('ok', true, 'no', prev.no); end if;
    raise exception 'سبق أن أجاب منسق % عن هذه الموافقة بـ«%». راسل القسم ليُحسم الجواب.', prev.comm, prev.answer; end if;
  /* التصريح ساري: لا يُطلب تجديده قبل وقته */$a$, $b$  /* التصريح ساري: لا يُطلب تجديده قبل وقته */$b$),
    (1, 'public.portal_renew(text,text,text,text)', $a$declare l coord_links; prev renew_answers; ok boolean;$a$, $b$declare l coord_links; ok boolean;$b$),
    (2, 'public.portal_submit(text,jsonb)', $a$|| case when cv is null then '{}'::jsonb else jsonb_build_object('cover', cv) end || case when p->>'rid' ~ '^[0-9a-f-]{36}$' then jsonb_build_object('rid', p->>'rid') else '{}'::jsonb end)$a$, $b$|| case when cv is null then '{}'::jsonb else jsonb_build_object('cover', cv) end)$b$),
    (3, 'public.health_check()', $a$where d.status = 'failed' and d.start_time > now() - interval '2 hours' and not exists (select 1 from cron.job_run_details o where o.jobid = d.jobid and o.status = 'succeeded' and o.start_time > d.start_time) group by j.jobname$a$, $b$where d.status = 'failed' and d.start_time > now() - interval '2 hours' group by j.jobname$b$),
    (4, 'public.health_check()', $a$update health_events set status = 'مغلق', closed_at = now() where status = 'مفتوح' and not (key = any(seen))
    and (key not in ('permit_auto','permit_pdf','dept_sep','policy_fn') or (key = 'permit_auto' and last_seen < now() - interval '2 hours'));
  update health_events set notified = false where status = 'مغلق' and notified;$a$, $b$update health_events set status = 'مغلق', closed_at = now() where status = 'مفتوح' and not (key = any(seen));$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v719a: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;
create or replace function public.portal_me_submit(p_s text, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare a portal_accounts := pa_acc(p_s); r jsonb; f jsonb;
begin r := portal_submit(pa_link(a), (p - 'files') || jsonb_build_object('coord', a.name, 'phone', coalesce(a.phone,'-')));
  if (r->>'ok') is distinct from 'true' then return r; end if;
  return r || jsonb_build_object('file_count',injaz_portal_write.finalize_request(p_s,(r->>'no')::bigint,p->'files')); end $function$;
drop trigger if exists permit_revoked_push on public.permits;
drop function if exists private.permit_revoked_push();

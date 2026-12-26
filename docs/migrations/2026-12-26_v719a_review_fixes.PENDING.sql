-- v719a (أمر يوسف 26/12/2026، المراجعة الاستباقية): أربعة إصلاحات بلا توسيع صلاحية ولا حذف
-- 1) فحص الصحة كان يغلق تنبيهات غيره (التصاريح التلقائية، فصل الأقسام، صلاحيات القراءة، ملفات التصاريح) قبل أن يُشعَر بها أحد،
--    ولا يُشعِر ثانية بخلل عاد بعد إغلاقه. الآن يغلق ما يملكه وحده، و«التصاريح التلقائية» بعد ساعتين بلا تكرار، ويُصفّر الإشعار عند الإغلاق.
select private.fn_patch('public.health_check()',
  $a$update health_events set status = 'مغلق', closed_at = now() where status = 'مفتوح' and not (key = any(seen));$a$,
  $b$update health_events set status = 'مغلق', closed_at = now() where status = 'مفتوح' and not (key = any(seen))
    and (key not in ('permit_auto','permit_pdf','dept_sep','policy_fn') or (key = 'permit_auto' and last_seen < now() - interval '2 hours'));
  update health_events set notified = false where status = 'مغلق' and notified;$b$);

--    وتعثّر عابر لمهمة نجحت بعده مباشرة (مثل job startup timeout لثانية) ليس خللًا يُشعَر به.
select private.fn_patch('public.health_check()',
  $a$where d.status = 'failed' and d.start_time > now() - interval '2 hours' group by j.jobname$a$,
  $b$where d.status = 'failed' and d.start_time > now() - interval '2 hours' and not exists (select 1 from cron.job_run_details o where o.jobid = d.jobid and o.status = 'succeeded' and o.start_time > d.start_time) group by j.jobname$b$);

-- 2) إعادة إرسال المنسق بعد انقطاع الشبكة لا تنشئ طلبًا ثانيًا: معرّف إرسال من المتصفح، والطلب الأول يُعاد رقمه
select private.fn_patch('public.portal_submit(text,jsonb)',
  $a$|| case when cv is null then '{}'::jsonb else jsonb_build_object('cover', cv) end)$a$,
  $b$|| case when cv is null then '{}'::jsonb else jsonb_build_object('cover', cv) end || case when p->>'rid' ~ '^[0-9a-f-]{36}$' then jsonb_build_object('rid', p->>'rid') else '{}'::jsonb end)$b$);
create unique index if not exists requests_rid_key on public.requests ((data->>'rid')) where data ? 'rid';
create or replace function public.portal_me_submit(p_s text, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare a portal_accounts := pa_acc(p_s); r jsonb; k text := p->>'rid'; o bigint;
begin
  if k ~ '^[0-9a-f-]{36}$' then
    perform pg_advisory_xact_lock(hashtext('portal_rid:' || k));
    select q.no into o from requests q where q.data ? 'rid' and q.data->>'rid' = k and q.data->>'comm' = a.comm;
    if found then return jsonb_build_object('ok', true, 'no', o, 'again', true); end if;
  end if;
  r := portal_submit(pa_link(a), (p - 'files') || jsonb_build_object('coord', a.name, 'phone', coalesce(a.phone,'-')));
  if (r->>'ok') is distinct from 'true' then return r; end if;
  return r || jsonb_build_object('file_count', injaz_portal_write.finalize_request(p_s, (r->>'no')::bigint, p->'files')); end $function$;

-- 3) موافقة مشتركة بين جاليتين: جواب التجديد من إحداهما لا يمحو جواب الأخرى بصمت
select private.fn_patch('public.portal_renew(text,text,text,text)',
  $a$declare l coord_links; ok boolean;$a$, $b$declare l coord_links; prev renew_answers; ok boolean;$b$);
select private.fn_patch('public.portal_renew(text,text,text,text)',
  $a$  /* التصريح ساري: لا يُطلب تجديده قبل وقته */$a$,
  $b$  select * into prev from renew_answers where doc_no = p_doc for update;
  if found and prev.comm is distinct from l.comm then
    if prev.answer = p_answer then return jsonb_build_object('ok', true, 'no', prev.no); end if;
    raise exception 'سبق أن أجاب منسق % عن هذه الموافقة بـ«%». راسل القسم ليُحسم الجواب.', prev.comm, prev.answer; end if;
  /* التصريح ساري: لا يُطلب تجديده قبل وقته */$b$);

-- 4) إلغاء الموظف تصريحًا يصل المنسق، كما يصله صدوره
create or replace function private.permit_revoked_push() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare c text;
begin
  if auth.uid() is null or coalesce(new.act_id, '') = '' or new.until < (now() at time zone 'Asia/Kuwait')::date then return null; end if;
  select a.data->>'comm' into c from public.acts a where a.id = new.act_id;
  if coalesce(c, '') <> '' then perform private.portal_permit_push(c, 'أُلغي تصريح نشاطكم', 'التصريح ' || coalesce(new.no, '') || '، ' || coalesce(new.data->>'mosque', '') || '، لم يعد ساريًا.'); end if;
  return null; end $function$;
revoke all on function private.permit_revoked_push() from public, anon, authenticated;
drop trigger if exists permit_revoked_push on public.permits;
create trigger permit_revoked_push after update of revoked on public.permits for each row when (new.revoked and not coalesce(old.revoked, false)) execute function private.permit_revoked_push();

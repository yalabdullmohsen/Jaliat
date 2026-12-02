-- تراجع JL-WOMEN-2: يعيد الدوال والسياسات إلى حال المرحلة الأولى. لا يحذف بيانات ولا أعمدة (عمود dept في portal_pin_requests يبقى).
create or replace function pg_temp.jl_sub(p_fn regprocedure, p_from text, p_to text, p_regex boolean default false) returns void language plpgsql as $f$
declare d text := pg_get_functiondef(p_fn); n text;
begin n := case when p_regex then regexp_replace(d, p_from, p_to, 'g') else replace(d, p_from, p_to) end; if n <> d then execute n; end if; end $f$;

-- نصوص الدوال
do $$ declare f record; begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%public.jl_ref(%' and p.proname not like 'jl\_%' loop
    perform pg_temp.jl_sub(f.oid::regprocedure, 'public\.jl_ref\(''(mosques|docs|comms|coords)''\)', '''\1''', true);
  end loop;
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%jl_row_dept(%' loop
    perform pg_temp.jl_sub(f.oid::regprocedure, 'begin perform public.jl_row_dept(to_jsonb(new));', 'begin');
  end loop;
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%jl_rcpt(%' and p.proname not like 'jl\_%' loop
    perform pg_temp.jl_sub(f.oid::regprocedure, ' and public.jl_rcpt\((p\.)?dept\)', '', true);
  end loop;
end $$;
select pg_temp.jl_sub('public.jln_monthly_report_notify()'::regprocedure, '''تقرير أنشطة '' || public.jl_name() || '' للشهر الماضي', '''تقرير أنشطة الجاليات للشهر الماضي');
select pg_temp.jl_sub('public.jln_weekly_digest()'::regprocedure, '''الملخص الأسبوعي لقسم '' || public.jl_name()', '''الملخص الأسبوعي لقسم الجاليات''');
select pg_temp.jl_sub('public.jln_section_daily_alert()'::regprocedure, ' and public.jl_is_men() then', ' then');
select pg_temp.jl_sub('public.jln_section_daily_alert()'::regprocedure, 'if public.jl_is_men() and not wq_sync_auto_paused()', 'if not wq_sync_auto_paused()');
select pg_temp.jl_sub('public.take_backup()'::regprocedure, ',''dept'',dept)', ')');

-- الأغلفة: حذف الغلاف ثم إعادة الاسم الأصلي (الأغلفة دوال أنشأتها المرحلة الثانية وحدها)
do $$ declare f record; orig text; begin
  for f in select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) ia from pg_proc p
           where p.pronamespace = 'public'::regnamespace and (p.proname like 'jln\_%' or p.proname like 'jlp\_%'
             or p.proname in ('jlm_staff_sermon_compare','jlm_staff_sreport_review')
             or p.proname = any (array['jlm_portal_me_sermon','jlm_portal_me_sermons','jlm_portal_me_khatib_links','jlm_portal_me_topic','jlm_portal_me_sreport',
               'jlm_portal_me_sreport_ctx','jlm_portal_me_sreport_media','jlm_portal_me_sreports_mine','jlm_portal_me_rec_ctx','jlm_portal_me_reclink',
               'jlm_portal_me_reclink_off','jlm_portal_me_reclinks','jlm_portal_me_recreqs','jlm_portal_lesson_start','jlm_portal_sermon_start','jlm_portal_sermon_window'])) loop
    orig := substr(f.proname, 5);
    execute format('drop function if exists public.%I(%s)', orig, case when orig = 'portal_comms' then 'text' else f.ia end);
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ia, orig);
    execute format('alter function public.%I(%s) owner to postgres', orig, f.ia);
    execute format('grant execute on function public.%I(%s) to anon, authenticated, service_role', orig, f.ia);
  end loop;
end $$;
-- الصلاحيات كما كانت قبل المرحلة الثانية: دوال الموظفين للموظفين فقط، والمجدولة للخادم
do $$ declare s text; begin
  foreach s in array array['staff_sermon_compare','staff_sreport_review','daily_notify','tasks_daily','weekly_digest','monthly_report_notify',
                           'portal_expiry_push','section_daily_alert','portal_topic_push','portal_sermon_window_push','portal_sreport_remind'] loop
    execute (select string_agg(format('revoke execute on function %s from anon', p.oid::regprocedure), '; ') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = s);
  end loop;
end $$;
-- المالك postgres من جديد، وحارس «لقسم الجاليات فقط» كما في المرحلة الأولى
do $$ declare f record; begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and pg_get_userbyid(p.proowner) = 'jl_portal' loop
    execute format('alter function %s owner to postgres', f.oid::regprocedure);
  end loop;
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ '^ begin (if not public.jl_is_men\(\) then return null; end if; )?return public\.jlm_' loop
    execute regexp_replace(pg_get_functiondef(f.oid), ' begin (if not public.jl_is_men\(\) then return null; end if; )?return public\.jlm_', ' begin perform public.jl_men_only(); return public.jlm_');
  end loop;
end $$;

-- pa_acc كما كانت
create or replace function public.pa_acc(p_s text, p_sheikh boolean default false) returns portal_accounts language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts;
begin select x.* into a from portal_sessions s join portal_accounts x on x.id = s.account_id where s.token = p_s and s.expires > now() and x.active;
  if not found then raise exception 'انتهت الجلسة، سجّل الدخول من جديد'; end if;
  if a.role = 'شيخ' and not p_sheikh then raise exception 'هذه الخدمة لمنسقي الجاليات'; end if;
  if a.role = 'مسجّل' and not p_sheikh then raise exception 'رابط التسجيل للتسجيل فقط'; end if;
  return a; end $f$;
create or replace function public.pa_acc_nr(p_s text) returns portal_accounts language plpgsql security definer set search_path to 'public' as $f$
 declare a portal_accounts := pa_acc(p_s, true);
begin if a.role = 'مسجّل' then raise exception 'رابط التسجيل للتسجيل فقط'; end if; return a; end $f$;

-- السياسات والمحفّزات
do $$ declare t text; begin
  for t in select tablename from pg_policies where schemaname = 'public' and policyname = 'jl_portal_all' loop execute format('drop policy jl_portal_all on public.%I', t); end loop;
  for t in select tablename from pg_policies where schemaname = 'public' and policyname = 'jl_friday_men' loop execute format('drop policy jl_friday_men on public.%I', t); end loop;
  for t in select tablename from pg_policies where schemaname = 'public' and policyname = 'dept_jl' loop
    execute format('alter policy dept_jl on public.%I using (dept = (select public.cur_dept()) and public.dept_ok(dept)) with check (dept = (select public.cur_dept()) and public.dept_ok(dept))', t);
  end loop;
  foreach t in array array['portal_sessions','portal_push','portal_profile_requests','portal_pin_requests','sermon_recs','portal_login_log'] loop
    execute format('drop trigger if exists jl_dept_acc on public.%I', t);
  end loop;
end $$;
drop policy if exists dept_jl on public.portal_pin_requests;
drop policy if exists dept_jl on public.portal_profile_requests;
create or replace function public.cur_dept() returns text
language sql stable security definer set search_path to 'public' as $f$
  select case when p.dept = any(public.jl_secs()) then p.dept
              when p.view_dept = any(public.jl_secs()) and public.dept_ok(p.view_dept) then p.view_dept
              else 'com_m' end
  from (select 1) z left join public.profiles p on p.id = auth.uid() and p.active
$f$;
-- الدور jl_portal يبقى بلا دوال (يُحذف يدويًا إن لزم بعد التأكد)

-- JL-WOMEN-2: المرحلة الثانية للقسم النسائي daw_w («التعريف بالإسلام للنساء»): بوابة المنسقين، ووثيقة،
-- والإشعارات المجدولة، والنسخة الاحتياطية لكل قسم ببياناته؛ وخطب الجمعة لقسم الرجال وحده (قرار يوسف: «النساء ما عندهم خطب الجمعة»).
-- آمنة: لا حذف لأي صف ولا جدول ولا عمود ولا سياسة ولا دالة. التراجع في 2026-12-02_women_section_2.down.sql.
--
-- الفكرة: دوال البوابة والموظفين والإشعارات المجدولة (security definer) كانت تتجاوز RLS لأن مالكها postgres.
-- تُنقل ملكيتها إلى دور jl_portal (بلا BYPASSRLS) فتخضع للسياسة dept_jl نفسها، والقسم الحالي cur_dept():
--   المنسق: قسم حسابه (يضبطه pa_acc في app.dept للمعاملة وحدها)، والموظف: قسمه أو مبدّله، والإشعارات: دورة لكل قسم.

-- 1) الدور
do $$ begin if not exists (select 1 from pg_roles where rolname = 'jl_portal') then create role jl_portal nologin inherit nobypassrls; end if; end $$;
grant authenticated to jl_portal;
grant jl_portal to postgres;
grant usage, create on schema public to jl_portal;
grant all on all tables in schema public to jl_portal;
grant all on all sequences in schema public to jl_portal;
grant execute on all functions in schema public to jl_portal;
alter default privileges in schema public grant all on tables to jl_portal;
alter default privileges in schema public grant all on sequences to jl_portal;
alter default privileges in schema public grant execute on functions to jl_portal;

-- jl_portal يرى ما كان يراه postgres (سياسة مسموحة)، ثم تقيّده السياسات المقيِّدة بالقسم
do $$ declare t text; begin
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and c.relrowsecurity loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'jl_portal_all') then
      execute format('create policy jl_portal_all on public.%I as permissive for all to jl_portal using (true) with check (true)', t);
    end if;
  end loop;
end $$;

-- 2) القسم الحالي: app.dept (قسم حساب المنسق أو دورة الإشعارات) ثم قسم الموظف أو مبدّله
create or replace function public.cur_dept() returns text
language sql stable security definer set search_path to 'public' as $f$
  select coalesce(
    (select g from (select nullif(current_setting('app.dept', true), '') g) x where g = any(public.jl_secs())),
    (select case when p.dept = any(public.jl_secs()) then p.dept
                 when p.view_dept = any(public.jl_secs()) and public.dept_ok(p.view_dept) then p.view_dept
                 else 'com_m' end
       from (select 1) z left join public.profiles p on p.id = auth.uid() and p.active))
$f$;
create or replace function public.jl_ref(r text) returns text language sql stable set search_path to 'public' as $f$
  select case when public.cur_dept() = 'com_m' then r else public.cur_dept() || ':' || r end $f$;
create or replace function public.jl_name() returns text language sql stable set search_path to 'public' as $f$
  select case public.cur_dept() when 'daw_w' then 'التعريف بالإسلام للنساء' else 'الجاليات' end $f$;
create or replace function public.jl_is_men() returns boolean language sql stable set search_path to 'public' as $f$
  select public.cur_dept() = 'com_m' $f$;
-- مستلم الإشعار: لا يُشعَر موظف قسم جاليات بقسم الآخر (المدير العام ومن خارج القسمين كما كانوا)
create or replace function public.jl_rcpt(d text) returns boolean language sql stable set search_path to 'public' as $f$
  select not (coalesce(d, '') = any(public.jl_secs()) and d <> public.cur_dept()) $f$;
create or replace function public.jl_acc_dept(p_s text) returns text
language sql stable security definer set search_path to 'public' as $f$
  select coalesce((select a.dept from portal_sessions s join portal_accounts a on a.id = s.account_id where s.token = p_s), 'com_m') $f$;
revoke all on function public.jl_acc_dept(text) from public, anon, authenticated;

-- 3) RLS: القسم الحالي، وضمن صلاحية الموظف أو داخل دوال jl_portal
do $$ declare t text; begin
  for t in select tablename from pg_policies where schemaname = 'public' and policyname = 'dept_jl' loop
    execute format('alter policy dept_jl on public.%I using (dept = (select public.cur_dept()) and (public.dept_ok(dept) or current_user = ''jl_portal'')) with check (dept = (select public.cur_dept()) and (public.dept_ok(dept) or current_user = ''jl_portal''))', t);
  end loop;
end $$;
alter table public.portal_pin_requests add column if not exists dept text not null default 'com_m';
alter table public.portal_pin_requests alter column dept set default public.cur_dept();
create policy dept_jl on public.portal_pin_requests as restrictive for all
  using (dept = (select public.cur_dept()) and (public.dept_ok(dept) or current_user = 'jl_portal'))
  with check (dept = (select public.cur_dept()) and (public.dept_ok(dept) or current_user = 'jl_portal'));
create policy dept_jl on public.portal_profile_requests as restrictive for all
  using (dept = (select public.cur_dept()) and (public.dept_ok(dept) or current_user = 'jl_portal'))
  with check (dept = (select public.cur_dept()) and (public.dept_ok(dept) or current_user = 'jl_portal'));

-- 4) خطب الجمعة لقسم الرجال وحده: لا قراءة ولا كتابة لصف خطب في القسم النسائي
do $$ declare t text; begin
  foreach t in array array['khatibs','sermons','khatib_links','khatib_bank','reward_history','khatib_swaps','khatib_reserve',
                           'friday_topics','portal_sermon_push_log','iban_import','sermon_tickets','sermon_recs','rec_requests'] loop
    execute format('create policy jl_friday_men on public.%I as restrictive for all using (dept = ''com_m'') with check (dept = ''com_m'')', t);
  end loop;
end $$;

-- 5) صفوف البوابة المرتبطة بحساب تأخذ قسم الحساب
create or replace function public.jl_dept_from_account() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
begin
  if tg_table_name = 'portal_login_log' then
    new.dept := coalesce((select a.dept from portal_accounts a where a.civil = new.civil order by a.active desc limit 1), new.dept);
  elsif new.account_id is not null then
    new.dept := coalesce((select a.dept from portal_accounts a where a.id = new.account_id), new.dept);
  end if;
  return new;
end $f$;
do $$ declare t text; begin
  foreach t in array array['portal_sessions','portal_push','portal_profile_requests','portal_pin_requests','sermon_recs','portal_login_log'] loop
    execute format('create trigger jl_dept_acc before insert on public.%I for each row execute function public.jl_dept_from_account()', t);
  end loop;
end $$;

-- 6) pa_acc يضبط قسم المعاملة من حساب المنسق. بلا SET في تعريفه حتى يبقى app.dept حتى نهاية الدالة المستدعية،
--    والأسماء كلها مؤهّلة بـpublic بدل search_path.
do $do$ begin
  execute format($x$create or replace function public.pa_acc(%s) returns public.portal_accounts language plpgsql security definer as $b$
declare a public.portal_accounts;
begin select x.* into a from public.portal_sessions s join public.portal_accounts x on x.id = s.account_id where s.token = p_s and s.expires > now() and x.active;
  if not found then raise exception 'انتهت الجلسة، سجّل الدخول من جديد'; end if;
  if a.role = 'شيخ' and not p_sheikh then raise exception 'هذه الخدمة لمنسقي الجاليات'; end if;
  if a.role = 'مسجّل' and not p_sheikh then raise exception 'رابط التسجيل للتسجيل فقط'; end if;
  perform pg_catalog.set_config('app.dept', a.dept, true);
  return a; end $b$ $x$, pg_get_function_arguments('public.pa_acc(text,boolean)'::regprocedure));
end $do$;
create or replace function public.pa_acc_nr(p_s text) returns public.portal_accounts language plpgsql security definer as $f$
declare a public.portal_accounts := public.pa_acc(p_s, true);
begin if a.role = 'مسجّل' then raise exception 'رابط التسجيل للتسجيل فقط'; end if; return a; end $f$;

-- 7) نقل الملكية إلى jl_portal: دوال المنسق (غير الخطب) ودوال الموظفين للبوابة ووثيقة
do $$ declare f record; begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (array[
      'portal_me_approval','portal_me_awards','portal_me_calendar','portal_me_deputy','portal_me_deputy_off','portal_me_email',
      'portal_me_journey','portal_me_permits','portal_me_pin','portal_me_profile','portal_me_profile_cancel','portal_me_profile_request',
      'portal_me_renew','portal_me_renew_cancel','portal_me_report','portal_me_request_cancel','portal_me_requests','portal_me_submit',
      'portal_push_sub','portal_info',
      'jlm_staff_portal_open','jlm_staff_portal_accounts','jlm_staff_portal_signups','jlm_staff_profile_requests','jlm_portal_coord_names',
      'jlm_staff_portal_decide','jlm_staff_comm_rename','jlm_staff_portal_reset','jlm_staff_portal_activation_code','jlm_staff_profile_decide',
      'jlm_staff_portal_set_pin','jlm_staff_portal_inbox','jlm_req_journey','jlm_assign_comm','jlm_acts_no_approval','jlm_staff_activity',
      'wq_hall_candidates','wq_hall_request_of','wq_hall_review_set']) loop
    execute format('alter function %s owner to jl_portal', f.oid::regprocedure);
  end loop;
end $$;
-- خدمات البوابة للموظفين تعمل لكل قسم الآن (RLS)، فيُرفع حارس «لقسم الجاليات فقط» عنها
do $$ declare f record; begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (array[
      'staff_portal_open','staff_portal_accounts','staff_portal_signups','staff_profile_requests','portal_coord_names','staff_portal_decide',
      'staff_comm_rename','staff_portal_reset','staff_portal_activation_code','staff_profile_decide','staff_portal_set_pin','staff_portal_inbox',
      'req_journey','assign_comm','acts_no_approval','staff_activity']) loop
    execute replace(pg_get_functiondef(f.oid), 'perform public.jl_men_only(); ', '');
  end loop;
end $$;
-- دوال الخطب للموظفين: فارغة للقسم النسائي بلا رسالة خطأ
do $$ declare f record; nm text; begin
  for f in select p.oid, p.proname, pg_get_function_arguments(p.oid) a, pg_get_function_identity_arguments(p.oid) ia, pg_get_function_result(p.oid) r, p.pronargs k
           from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (array['staff_sermon_compare','staff_sreport_review']) loop
    nm := 'jlm_' || f.proname;
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ia, nm);
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated', nm, f.ia);
    execute format('create function public.%I(%s) returns %s language plpgsql security definer set search_path to ''public'' as $b$ begin perform public.jl_men_only(); return public.%I(%s); end $b$',
                   f.proname, f.a, f.r, nm, coalesce((select string_agg('$' || i, ', ') from generate_series(1, f.k) i), ''));
    execute format('revoke all on function public.%I(%s) from public, anon', f.proname, f.ia);
    execute format('grant execute on function public.%I(%s) to authenticated, service_role', f.proname, f.ia);
  end loop;
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (array[
      'staff_sermon_retry','staff_topic_save','sermon_import_commit','sermon_import_promote','sermon_import_promote_other','staff_sreports',
      'staff_sermon_compare','staff_sreport_review']) loop
    execute replace(pg_get_functiondef(f.oid), 'perform public.jl_men_only(); return', 'if not public.jl_is_men() then return null; end if; return');
  end loop;
end $$;

-- 8) دوال الخطب والتسجيل في البوابة: لحسابات قسم الرجال، وفارغة لحساب القسم النسائي
do $$ declare f record; nm text; em text; begin
  for f in select p.oid, p.proname, pg_get_function_arguments(p.oid) a, pg_get_function_identity_arguments(p.oid) ia, p.pronargs k,
                  has_function_privilege('anon', p.oid, 'execute') an
           from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (array[
             'portal_me_sermon','portal_me_sermons','portal_me_khatib_links','portal_me_topic','portal_me_sreport','portal_me_sreport_ctx',
             'portal_me_sreport_media','portal_me_sreports_mine','portal_me_rec_ctx','portal_me_reclink','portal_me_reclink_off',
             'portal_me_reclinks','portal_me_recreqs','portal_lesson_start','portal_sermon_start','portal_sermon_window']) loop
    nm := 'jlm_' || f.proname;
    em := case when f.proname in ('portal_me_sermons','portal_me_reclinks','portal_me_recreqs','portal_me_khatib_links','portal_me_sreports_mine') then '''[]''::jsonb'
               when f.proname = 'portal_me_topic' then 'null' else 'jsonb_build_object(''ok'', false)' end;
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ia, nm);
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated', nm, f.ia);
    execute format('create function public.%I(%s) returns jsonb language plpgsql security definer set search_path to ''public'' as $b$ begin if public.jl_acc_dept($1) <> ''com_m'' then return %s; end if; return public.%I(%s); end $b$',
                   f.proname, f.a, em, nm, (select string_agg('$' || i, ', ') from generate_series(1, f.k) i));
    execute format('revoke all on function public.%I(%s) from public', f.proname, f.ia);
    execute format('grant execute on function public.%I(%s) to authenticated, service_role%s', f.proname, f.ia, case when f.an then ', anon' else '' end);
  end loop;
end $$;

-- 9) قبل الدخول: طلب الحساب وقائمة الجاليات بقسم الرابط (?sec=daw_w)، ومعلومات الحساب تحمل قسمه
do $$ declare f record; nm text; begin
  for f in select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) ia from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname = any (array['portal_self_signup','portal_coord_signup','portal_register','portal_comms','portal_me']) loop
    nm := 'jlp_' || f.proname;
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ia, nm);
    execute format('alter function public.%I(%s) owner to jl_portal', nm, f.ia);
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated', nm, f.ia);
  end loop;
end $$;
create or replace function public.jl_sec_of(p jsonb) returns text language sql immutable set search_path to 'public' as $f$
  select case when coalesce(p->>'sec', '') = any(public.jl_secs()) then p->>'sec' else 'com_m' end $f$;
create function public.portal_self_signup(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin
  if public.jl_sec_of(p) <> 'com_m' and coalesce(p->>'kind', '') = 'sheikh' then return jsonb_build_object('ok', false); end if;
  perform set_config('app.dept', public.jl_sec_of(p), true);
  return public.jlp_portal_self_signup(p);
end $f$;
create function public.portal_coord_signup(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform set_config('app.dept', public.jl_sec_of(p), true); return public.jlp_portal_coord_signup(p); end $f$;
create function public.portal_register(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform set_config('app.dept', public.jl_sec_of(p), true); return public.jlp_portal_register(p); end $f$;
create function public.portal_comms(p_sec text default 'com_m') returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform set_config('app.dept', public.jl_sec_of(jsonb_build_object('sec', p_sec)), true); return public.jlp_portal_comms(); end $f$;
create function public.portal_me(p_s text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r jsonb := public.jlp_portal_me(p_s);
begin if jsonb_typeof(r) = 'object' then r := r || jsonb_build_object('dept', public.jl_acc_dept(p_s)); end if; return r; end $f$;
do $$ declare s text; begin
  foreach s in array array['portal_self_signup(jsonb)','portal_coord_signup(jsonb)','portal_register(jsonb)','portal_comms(text)','portal_me(text)'] loop
    execute format('revoke all on function public.%s from public', s);
    execute format('grant execute on function public.%s to anon, authenticated, service_role', s);
  end loop;
end $$;

-- الدخول وتفعيل الحساب ونسيان الرمز: البحث عن الحساب يبقى عابرًا للقسمين (مالكها postgres)،
-- لكن قسم المعاملة يُضبط من حساب الرقم المدني، فيذهب السجل والإشعار للقسم الصحيح
create or replace function public.jl_civil_dept(c text) returns text
language sql stable security definer set search_path to 'public' as $f$
  select coalesce((select a.dept from portal_accounts a where a.civil = public.pa_digits(c) order by a.active desc, a.last_login desc nulls last limit 1), 'com_m') $f$;
revoke all on function public.jl_civil_dept(text) from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.proname, pg_get_function_identity_arguments(p.oid) ia from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname = any (array['portal_signin','portal_pin_forgot','portal_activate']) loop
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ia, 'jlp_' || f.proname);
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated', 'jlp_' || f.proname, f.ia);
  end loop;
end $$;
create function public.portal_signin(p_civil text, p_pin text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform set_config('app.dept', public.jl_civil_dept(p_civil), true); return public.jlp_portal_signin(p_civil, p_pin); end $f$;
create function public.portal_pin_forgot(p_civil text, p_phone text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform set_config('app.dept', public.jl_civil_dept(p_civil), true); return public.jlp_portal_pin_forgot(p_civil, p_phone); end $f$;
create function public.portal_activate(p_civil text, p_phone text, p_pin text, p_code text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform set_config('app.dept', public.jl_civil_dept(p_civil), true); return public.jlp_portal_activate(p_civil, p_phone, p_pin, p_code); end $f$;
do $$ declare s text; begin
  foreach s in array array['portal_signin(text,text)','portal_pin_forgot(text,text)','portal_activate(text,text,text,text)'] loop
    execute format('revoke all on function public.%s from public', s);
    execute format('grant execute on function public.%s to anon, authenticated, service_role', s);
  end loop;
end $$;

-- 10) الإشعارات المجدولة: دورة لكل قسم بمحتواه ومستلميه، وما يخص الخطب لقسم الرجال وحده
do $$ declare f record; nm text; begin
  for f in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.pronargs = 0 and p.proname = any (array[
      'daily_notify','tasks_daily','weekly_digest','monthly_report_notify','portal_expiry_push','section_daily_alert',
      'portal_topic_push','portal_sermon_window_push','portal_sreport_remind']) loop
    nm := 'jln_' || f.proname;
    execute format('alter function public.%I() rename to %I', f.proname, nm);
    execute format('alter function public.%I() owner to jl_portal', nm);
    execute format('revoke all on function public.%I() from public, anon, authenticated', nm);
    execute format('create function public.%I() returns void language plpgsql security definer set search_path to ''public'' as $b$ declare d text; begin foreach d in array %s loop perform set_config(''app.dept'', d, true); perform public.%I(); end loop; perform set_config(''app.dept'', '''', true); end $b$',
                   f.proname, case when f.proname in ('portal_topic_push','portal_sermon_window_push','portal_sreport_remind') then 'array[''com_m'']' else 'public.jl_secs()' end, nm);
    execute format('revoke all on function public.%I() from public, anon, authenticated', f.proname);
    execute format('grant execute on function public.%I() to service_role', f.proname);
  end loop;
end $$;

-- 11) تعديلات نصية دقيقة في أجسام الدوال (كل استبدال يُتحقق من وقوعه)
create or replace function pg_temp.jl_sub(p_fn regprocedure, p_from text, p_to text, p_regex boolean default false) returns void language plpgsql as $f$
declare d text := pg_get_functiondef(p_fn); n text;
begin
  n := case when p_regex then regexp_replace(d, p_from, p_to, 'g') else replace(d, p_from, p_to) end;
  if n = d then raise exception 'JL-WOMEN-2: لم يقع الاستبدال في %: %', p_fn, left(p_from, 60); end if;
  execute n;
end $f$;
select pg_temp.jl_sub('public.notify_team(text,text,text,text,uuid)'::regprocedure,
  'p.id is distinct from notify_team.except_uid', 'p.id is distinct from notify_team.except_uid and public.jl_rcpt(p.dept)');
select pg_temp.jl_sub('public.notify_admins(text,text,text,text,uuid)'::regprocedure,
  'p.id is distinct from notify_admins.except_uid', 'p.id is distinct from notify_admins.except_uid and public.jl_rcpt(p.dept)');
select pg_temp.jl_sub('public.jln_monthly_report_notify()'::regprocedure, 'where active and role = ''admin''', 'where active and role = ''admin'' and public.jl_rcpt(dept)');
select pg_temp.jl_sub('public.jln_monthly_report_notify()'::regprocedure, '''تقرير أنشطة الجاليات للشهر الماضي', '''تقرير أنشطة '' || public.jl_name() || '' للشهر الماضي');
select pg_temp.jl_sub('public.jln_weekly_digest()'::regprocedure, '''الملخص الأسبوعي لقسم الجاليات''', '''الملخص الأسبوعي لقسم '' || public.jl_name()');
select pg_temp.jl_sub('public.jln_section_daily_alert()'::regprocedure, 'if ce > 0 then', 'if ce > 0 and public.jl_is_men() then');
select pg_temp.jl_sub('public.jln_section_daily_alert()'::regprocedure, 'if fr > 0 then', 'if fr > 0 and public.jl_is_men() then');
select pg_temp.jl_sub('public.jln_section_daily_alert()'::regprocedure, 'if not wq_sync_auto_paused()', 'if public.jl_is_men() and not wq_sync_auto_paused()');
-- النسخة اليومية تحمل قسم كل صف (القسمان معًا، مميَّزان بـdept)
select pg_temp.jl_sub('public.take_backup()'::regprocedure, 'jsonb_build_object(''id'',id,''data'',data)', 'jsonb_build_object(''id'',id,''data'',data,''dept'',dept)');
-- القوائم المرجعية في أجسام الدوال: معرّف القسم الحالي (jl_ref يعيد المعرّف نفسه لقسم الجاليات)
do $$ declare f record; begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname not like 'jl\_%'
           and p.prosrc ~ '(\m[a-z_]+\.|\m)id(::text)? *= *''(mosques|docs|comms|coords)''' loop
    perform pg_temp.jl_sub(f.oid::regprocedure, '(\m[a-z_]+\.|\m)id(::text)? *= *''(mosques|docs|comms|coords)''', '\1id = public.jl_ref(''\3'')', true);
  end loop;
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%id in (''comms'',''coords'',''docs''%' loop
    perform pg_temp.jl_sub(f.oid::regprocedure, 'id in (''comms'',''coords'',''docs''', 'id in (public.jl_ref(''comms''),public.jl_ref(''coords''),public.jl_ref(''docs'')');
  end loop;
end $$;

-- 12) (طُبّق بهجرة women_section_2_triggers) إشعارات المحفّزات: قسم الصف يضبط قسم المعاملة، فلا يُشعَر قسم بصف الآخر
--     (مهم لما يُدرج بمفتاح الخدمة بلا مستخدم، مثل كتب وثيقة الواردة من جهاز موظفة القسم النسائي).
create or replace function public.jl_row_dept(j jsonb) returns void language plpgsql as $f$
begin
  if j->>'dept' = any (public.jl_secs()) then perform pg_catalog.set_config('app.dept', j->>'dept', true); end if;
end $f$;
do $$ declare f record; d text; n text; begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (array[
      'ev_bookings','ev_wq_doc','ev_tasks','ev_acts','ev_task_reply','ev_comments','ev_questions','ev_requests','ev_notes','ev_rec','ev_decision']) loop
    d := pg_get_functiondef(f.oid);
    n := regexp_replace(d, '\mbegin\M', 'begin perform public.jl_row_dept(to_jsonb(new));');
    n := regexp_replace(n, 'from (public\.)?profiles where active', 'from \1profiles where active and public.jl_rcpt(dept)', 'g');
    if n = d then raise exception 'JL-WOMEN-2: لم يقع الاستبدال في %', f.oid::regprocedure; end if;
    execute n;
  end loop;
end $$;

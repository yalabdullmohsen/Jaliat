-- QA-03 (v253): التحقق بعد النشر — الدور anon (البوابة والصفحات العامة بلا دخول) لا يملك EXECUTE إلا على قائمة بيضاء محددة.
-- يُشغَّل يدويًا (محرر SQL أو mcp execute_sql) أو في التحقق بعد النشر. قراءة فقط: لا يغيّر صلاحيات ولا بيانات.
-- النتيجة: يرمي استثناء بقائمة المخالفات إن وُجدت، وإلا ينتهي بإشعار «سليم».
-- لا يُفحص: دوال الامتدادات (btree_gist وغيرها، deptype='e') ودوال المشغلات (returns trigger: لا تُستدعى عبر RPC).
-- tools/tests/anon-whitelist.test.js يقرأ هذه القائمة (بين علامتي WHITELIST) ويقارنها بالترحيلات في docs/migrations.
do $$
declare
  -- WHITELIST-BEGIN
  -- 1) البوابة بالتصميم: كل portal_* (جلسة البوابة p_s تُتحقق داخل الدالة)
  wl_prefix text[] := array['portal_'];
  -- 2) دوال security definer عامة بالتصميم (صفحات بلا دخول، أو مفتاح سري داخل الوسيط)
  wl_definer text[] := array[
    'account_request_status',   -- auth.html: حالة طلب الحساب (معرّف + اسم مستخدم)
    'request_account',          -- auth.html: طلب حساب جديد
    'staff_pw_forgot', 'staff_pw_status', -- شاشة الدخول: طلب كلمة مرور جديدة بموافقة المالك، وحالته بمعرّفه العشوائي
    'counter_rows',             -- عدّاد عام للصفحة التعريفية (أعداد فقط)
    'injaz_public_stats',       -- about: إحصاءات عامة مجمّعة
    'has_perm',                 -- تُستدعى داخل سياسات RLS؛ لـanon تعيد false
    'my_can_permit',            -- تُستدعى داخل السياسات؛ لـanon تعيد false
    'permit_checkin',           -- verify.html: تسجيل حضور الدرس برمز التصريح
    'verify_permit',            -- verify.html: التحقق من تصريح برمز
    'sermon_confirm', 'sermon_info', -- sermon.html: رابط الخطيب الموقّع برمز
    'vapid_public',             -- المفتاح العام لإشعارات الويب
    'wq_sync_poll', 'wq_sync_fail'   -- جسر وثيقة: مفتاح المزامنة p_key يُتحقق داخل الدالة
  ];
  -- 3) دوال مساعدة security invoker (حتمية أو محكومة بـRLS؛ لا تتجاوز الصلاحيات)
  wl_invoker text[] := array[
    'cr_err_cause','cr_err_norm','fri_window','iban_is_valid','jl_is_men','jl_name','jl_rcpt','jl_ref','jl_row_dept','jl_sec_of','jl_secs',
    'kh_missing_keys','kh_missing_label','kw_dhuhr','kw_iban_ok','notif_clean','notif_tier','pa_act_line','pa_digits','pa_family','pa_iban_ok','pa_mask','pa_num',
    'pa_profile_check','permit_day_ok','permit_doc_key','permit_wq_date','sermon_window_now',
    'wq_hall_date_hits','wq_hall_days','wq_hall_ids','wq_hall_mosque_past','wq_hall_mosque_selftest','wq_hall_norm','wq_hall_parse','wq_hall_reply',
    'wq_hall_reply_selftest','wq_hall_selftest','wq_hall_slots','wq_hall_time_hits','wq_hall_times','wq_hall_today','wq_is_jaliyat','wq_tok'
  ];
  -- WHITELIST-END
  bad text;
begin
  select string_agg(format('%s(%s)%s', p.proname, pg_get_function_identity_arguments(p.oid), case when p.prosecdef then ' [definer]' else '' end), ', ' order by p.proname)
    into bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f'
    and has_function_privilege('anon', p.oid, 'execute')
    and p.prorettype <> 'trigger'::regtype
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and not exists (select 1 from unnest(wl_prefix) x where p.proname like x || '%')
    and not (p.proname = any(case when p.prosecdef then wl_definer else wl_definer || wl_invoker end));
  if bad is not null then
    raise exception 'anon يملك EXECUTE خارج القائمة البيضاء: %', bad using hint = 'revoke execute on function ... from anon, public; أو أضفها للقائمة بعد مراجعة';
  end if;
  raise notice 'سليم: anon لا ينفّذ إلا دوال القائمة البيضاء';
end $$;

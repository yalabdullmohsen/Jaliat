-- حال عمليات القاعدة: تُشغَّل قبل إعادة أي كتابة أو ترحيل انقطع رده، وعند الشك في تعليق. قراءة فقط، تنتهي في أقل من ثانية.
-- ترحيل: ظهور اسمه في migrations = اكتمل فلا يُعاد؛ غيابه مع خلو running = لم يُنفَّذ (الترحيل معاملة واحدة، لا نصف تنفيذ) فيُعاد بأمان.
select (select json_agg(json_build_array(version, name) order by version desc) from (select version, name from supabase_migrations.schema_migrations order by version desc limit 5) m) migrations,
  (select json_agg(json_build_object('pid', pid, 'app', application_name, 'state', state, 'sec', round(extract(epoch from now() - query_start)), 'wait', wait_event_type || ':' || wait_event, 'blocked_by', pg_blocking_pids(pid), 'q', left(query, 120)))
     from pg_stat_activity where backend_type = 'client backend' and pid <> pg_backend_pid() and (state <> 'idle' or xact_start is not null) and application_name !~ 'realtime') running,
  (select json_object_agg(name, setting) from pg_settings where name in ('statement_timeout', 'lock_timeout', 'idle_in_transaction_session_timeout')) limits;

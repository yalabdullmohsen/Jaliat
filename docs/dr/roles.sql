-- أدوار إنجاز الخاصة (تُنشأ في المشروع البديل قبل pg_restore؛ أدوار Supabase القياسية موجودة أصلًا)
do $$ begin
  if not exists (select 1 from pg_roles where rolname='jl_portal') then create role jl_portal nologin inherit; end if;
end $$;
grant authenticated to jl_portal;
grant jl_portal to postgres;
-- دور النسخ الاحتياطي يُنشأ بكلمة مرور جديدة من لوحة SQL ثم تُحدَّث في Keychain الماك:
-- create role injaz_backup login bypassrls password '<جديدة>'; grant pg_read_all_data to injaz_backup;
-- alter role injaz_backup set statement_timeout='15min'; grant usage on schema private to injaz_backup; grant insert on private.backup_heartbeat to injaz_backup;

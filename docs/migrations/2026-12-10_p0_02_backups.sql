-- P0-H2 (v250): النسخ الاحتياطية (backups) فيها أرقام مدنية.
-- قبل: «employees read backups» = my_role() in (admin,editor) بلا قسم، ولـanon/authenticated صلاحيات كاملة على الجدول.
-- بعد:
--  * الحالة: backup_status() تعيد أعدادًا وتواريخ فقط (لا محتوى) للمديرين (admin) في أي قسم.
--  * المحتوى: backup_get(p_id) لمديري الإدارة العامة (my_dept()='all' ودور admin) فقط، وكل قراءة تُسجَّل في sensitive_audit.
--  * لا قراءة مباشرة للجدول من المتصفح (سحب SELECT من authenticated)، فلا يمكن تجاوز التسجيل.
--  * مهام النسخ: cron (take_backup والاحتفاظ) تعمل بصفة postgres، وbackup_now (definer) وcontrol_room (definer) لا تتأثر،
--    وedge backup-storage يقرأ Storage بمفتاح الخدمة ولا يقرأ هذا الجدول.

revoke all on table public.backups from anon;
revoke all on table public.backups from authenticated;
drop policy if exists "employees read backups" on public.backups;

create or replace function public.backup_status()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if coalesce(my_role(), '') <> 'admin' then raise exception 'حالة النسخ للمدير فقط' using errcode = '42501'; end if;
  return jsonb_build_object(
    'list', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'at', b.at, 'bytes', pg_column_size(b.data)) order by b.at desc), '[]') from (select * from backups order by at desc limit 60) b),
    'last_ok', (select max(at) from backups), 'count_7d', (select count(*) from backups where at > now() - interval '7 days'),
    'kept', (select count(*) from backups), 'can_download', my_dept() = 'all', 'checked_at', now());
end $$;

create or replace function public.backup_get(p_id bigint default null)
returns jsonb language plpgsql volatile security definer set search_path to 'public' as $$
declare r backups;
begin
  if coalesce(my_role(), '') <> 'admin' or coalesce(my_dept(), '') <> 'all' then
    raise exception 'تنزيل محتوى النسخ لمدير الإدارة العامة فقط' using errcode = '42501'; end if;
  if p_id is null then select * into r from backups order by at desc limit 1; else select * into r from backups where id = p_id; end if;
  if r.id is null then raise exception 'النسخة غير موجودة'; end if;
  insert into sensitive_audit(tbl, row_key, op, new_v) values ('backups', r.id::text, 'read', jsonb_build_object('at', r.at, 'bytes', pg_column_size(r.data)));
  return jsonb_build_object('id', r.id, 'at', r.at, 'data', r.data);
end $$;

revoke all on function public.backup_status() from public, anon;
revoke all on function public.backup_get(bigint) from public, anon;
grant execute on function public.backup_status() to authenticated;
grant execute on function public.backup_get(bigint) to authenticated;

-- التراجع (بقرار صريح فقط؛ يعيد الثغرة):
-- create policy "employees read backups" on public.backups for select to authenticated using ((select my_role()) = any (array['admin','editor']));
-- grant select on public.backups to authenticated;
-- drop function if exists public.backup_get(bigint); drop function if exists public.backup_status();

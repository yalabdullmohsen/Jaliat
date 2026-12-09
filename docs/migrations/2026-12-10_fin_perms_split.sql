-- v226: فصل صلاحيات الآيبان والتصدير المالي (قرار المالك 10/12/2026)
-- البيانات: settings.perms أُضيف إليها fin_export وiban_view = نفس أصحاب iban_edit الثلاثة (بلا مستخدمين جدد). التغيير مسجل في sensitive_audit تلقائيًا.
create or replace function public.iban_can_view() returns boolean language sql stable security definer set search_path to 'public' as $$ select has_perm('iban_view') $$;
create or replace function public.fin_export_log(p_scope text, p_rows int) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not has_perm('fin_export') then raise exception 'التصدير المالي للمخولين فقط' using errcode='42501'; end if;
  insert into sensitive_audit(tbl, row_key, op, new_v) values ('fin_export', left(coalesce(p_scope,''),80), 'export', jsonb_build_object('rows', p_rows));
end $$;
revoke all on function public.fin_export_log(text,int) from public, anon;
grant execute on function public.fin_export_log(text,int) to authenticated;
-- التراجع:
-- create or replace function public.iban_can_view() returns boolean language sql stable security definer set search_path to 'public' as $$ select has_perm('iban_view') or has_perm('iban_edit') or has_perm('fin_export') $$;
-- drop function public.fin_export_log(text,int);
-- update settings set value = value - 'fin_export' - 'iban_view' where key='perms';

-- تراجع v837a: يعود الحذف والمسح كما كانا. ما عُدّل أو حُذف قبل التراجع يبقى، وأصله في sensitive_audit وrec_deletions وsermons_cancelled
drop function if exists public.rec_delete_now(uuid, text);
drop function if exists public.rec_edit(uuid, jsonb);
do $do$ declare s text := pg_get_functiondef('public.rec_del_decide(bigint,boolean,text)'::regprocedure); c text := pg_get_functiondef('public.sermon_clear_now(bigint,timestamp with time zone,text)'::regprocedure); begin
  if strpos(s, 'nullif(d.requested_by, auth.uid())') = 0 or strpos(c, 'injaz_can_officially_approve') = 0 then raise exception 'v837a غير مطبّق'; end if;
  execute replace(s, 'nullif(d.requested_by, auth.uid())', 'd.requested_by');
  execute replace(c, $a$private.injaz_can_officially_approve(d) is not true then
   raise exception 'مسح قيد الخطبة مباشرة لرئيس القسم أو مدير النظام'$a$, $b$private.injaz_official_approver_role(d) is distinct from 'system_admin' then
   raise exception 'مسح قيد الخطبة مباشرة لمدير النظام ضمن قسم الخطب فقط'$b$);
end $do$;

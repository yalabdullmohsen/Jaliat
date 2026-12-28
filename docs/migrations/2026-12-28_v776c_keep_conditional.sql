-- v776c: «موافقة مشروطة» معلومة لا يذكرها إشعار الموافقة، فلا تُؤرشف بوجوده. ويُستعاد ما أرشفه v776b منها. التراجع: 2026-12-28_v776c_down.sql
do $do$ declare d text := pg_get_functiondef('private.notif_settle()'::regprocedure);
  a text := $a$x.kind in ('wqx_approval', 'wqx_conditional') and$a$;
  b text := $b$x.kind = 'wqx_approval' and$b$;
begin if strpos(d, a) = 0 then raise exception 'v776c: النص المتوقع غير موجود'; end if; execute replace(d, a, b); end $do$;
update public.notifications set archived_at = null where kind = 'wqx_conditional' and archived_at >= '2026-12-28 04:03:00+00' and archived_at < '2026-12-28 04:40:00+00';

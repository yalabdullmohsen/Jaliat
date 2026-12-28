-- v778c: القرار نفسه من سجل الحالات ومن الطلب كان يُحسب مرتين (5 من 34)، وإرجاع الطلب إلى «جديد» كان «تسجيل طلب». وحُذف فرع added_by لأنه معرّف حساب بوابة لا موظف. التراجع: 2026-12-28_v778c_down.sql
do $do$ declare d text := pg_get_functiondef('public.staff_deeds(date, date)'::regprocedure); a text; b text;
begin
  a := $a$  k1 as (select * from k where not ($a$;
  b := $b$  k0 as (select distinct on (u, kind, ref, at) * from k order by u, kind, ref, at),   -- المصدر نفسه من سجلين مرة واحدة
  k1 as (select * from k0 k where not ($b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v778c: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$case when l.status = 'جديد' then 'req_new' else 'req_do' end$a$;
  b := $b$case when l.status = 'جديد' and not exists (select 1 from request_log b where b.req_id = l.req_id and b.id < l.id) then 'req_new' else 'req_do' end$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v778c: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$    union all select a.added_by, a.created_at, 'acct', 'a' || a.id, 'portal', concat_ws(' · ', a.name, a.comm) from portal_accounts a where not exists (select 1 from portal_signups g where g.decided_by = a.added_by and g.decided_at = a.created_at)
    union all select r.decided_by, r.decided_at, 'acct', 's' || r.id,$a$;
  b := $b$    union all select r.decided_by, r.decided_at, 'acct', 's' || r.id,$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v778c: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  execute d; end $do$;

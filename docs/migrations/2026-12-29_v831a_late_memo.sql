-- v831a (مراجعة هندسية، 29/12/2026): فحص «رد يخالف التصريح» كان يُعاد كاملًا مع كل فتح للرادار (717 من 989 مللي ثانية).
-- نتيجته تُحفظ مع بصمة ما قرأته: اختلفت البصمة بأي تغيير في مصادرها أو في نص الدوال أو في التاريخ حُسبت من جديد فورًا، فلا تُعرض نتيجة قديمة.
create table if not exists private.late_replies_memo (dept text primary key, fp text not null, rows jsonb not null default '[]', at timestamptz not null default now());
alter table private.late_replies_memo enable row level security;
revoke all on private.late_replies_memo from public, anon, authenticated;

create or replace function private.late_replies_fp(p_dept text) returns text
 language sql stable security definer set search_path to 'pg_catalog', 'public'
as $function$
  select md5(concat_ws('|', (now() at time zone 'Asia/Kuwait')::date,
    (select count(*) || ':' || coalesce(sum(hashtextextended(row(w.id, w.dir, w.no, w.kind, w.parent, w.body, w.actions, w.att_text)::text, 0)::numeric), 0) from public.watheqa_docs w where w.dept = p_dept and (w.dir = 'out' or w.parent is not null)),
    (select count(*) || ':' || coalesce(sum(hashtextextended(row(p.id, p.no, p.revoked, p.until, p.issued_at, p.act_id, p.data->'book', p.data->'auto', p.data->'seen_replies')::text, 0)::numeric), 0) from public.permits p where p.dept = p_dept),
    (select count(*) || ':' || coalesce(sum(hashtextextended(row(a.id, a.data)::text, 0)::numeric), 0) from public.acts a where a.dept = p_dept),
    (select count(*) || ':' || coalesce(sum(hashtextextended(row(z.id, z.data->'kind', z.data->'acts')::text, 0)::numeric), 0) from public.requests z where z.dept = p_dept),
    (select count(*) || ':' || coalesce(sum(hashtextextended(m::text, 0)::numeric), 0) from public.mosques_n m where m.dept = p_dept),
    (select count(*) || ':' || coalesce(sum(hashtextextended(row(r.id, r.data)::text, 0)::numeric), 0) from public.refs r where r.id ~ '(^|:)mosques$'),
    (select count(*) || ':' || coalesce(sum(hashtextextended(row(f.oid, f.xmin)::text, 0)::numeric), 0) from pg_catalog.pg_proc f where f.pronamespace in ('public'::regnamespace, 'private'::regnamespace)))) $function$;

do $$ begin
  if to_regprocedure('private.permit_late_replies_now(text[])') is null then alter function private.permit_late_replies(text[]) rename to permit_late_replies_now; end if; end $$;

create or replace function private.permit_late_replies(p_depts text[])
 returns table(dept text, permit_id uuid, permit_no text, reply_no text, why text)
 language plpgsql stable security definer set search_path to 'pg_catalog', 'public'
as $function$
#variable_conflict use_column
declare d text; j jsonb;
begin
  foreach d in array coalesce(p_depts, '{}') loop
    select m.rows into j from private.late_replies_memo m where m.dept = d and m.fp = private.late_replies_fp(d);
    if found then return query select x.dept, x.permit_id, x.permit_no, x.reply_no, x.why from jsonb_to_recordset(j) x(dept text, permit_id uuid, permit_no text, reply_no text, why text);
    else return query select * from private.permit_late_replies_now(array[d]); end if;
  end loop; end $function$;

-- البصمة والنتيجة في جملة واحدة، فهما من لقطة واحدة للبيانات
create or replace function private.late_replies_keep() returns integer
 language plpgsql security definer set search_path to 'pg_catalog', 'public'
as $function$
declare d text; n int := 0;
begin
  for d in select distinct p.dept from public.permits p where p.dept is not null and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date loop
    continue when exists (select 1 from private.late_replies_memo m where m.dept = d and m.fp = private.late_replies_fp(d));
    insert into private.late_replies_memo(dept, fp, rows, at)
      select d, private.late_replies_fp(d), coalesce((select jsonb_agg(to_jsonb(x)) from private.permit_late_replies_now(array[d]) x), '[]'), now()
      on conflict (dept) do update set fp = excluded.fp, rows = excluded.rows, at = excluded.at;
    n := n + 1;
  end loop;
  return n; end $function$;

revoke all on function private.late_replies_fp(text), private.permit_late_replies(text[]), private.permit_late_replies_now(text[]), private.late_replies_keep() from public, anon, authenticated;

-- الجدولة: مع مهام الدقيقة، ولا تحسب شيئًا إن لم تتغير البصمة
do $$ begin
  if strpos(pg_get_functiondef('private.minute_tick()'::regprocedure), 'late_replies_keep') = 0 then
    perform private.fn_patch('private.minute_tick()', $q$'select private.pw_resets_clean()'$q$, $q$'select private.pw_resets_clean()', 'select private.late_replies_keep()'$q$); end if;
  if strpos(pg_get_functiondef('private.minute_tick()'::regprocedure), 'late_replies_keep') = 0 then raise exception 'لم يتغير نص minute_tick'; end if; end $$;

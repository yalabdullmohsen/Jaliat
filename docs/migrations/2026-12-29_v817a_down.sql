-- تراجع v817a
do $do$ declare d text; f regprocedure; a text := $x$  if re_ is null and rd is not null and private.pa_cmp(w.body) ~ 'ستهاشهرمنتاريخصدور' then re_ := (rd + interval '6 months')::date - 1; end if;
  re_ := least(re_, private.wq_reply_end(w.body, rd, false));   -- نهاية كتبتها الجهة بتاريخها$x$; begin
  select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'permit_auto_reply';
  d := pg_get_functiondef(f); if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v817a: permit_auto_reply ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$  if re_ is null and rd is not null and private.pa_cmp(w.body) ~ 'ستهاشهرمنتاريخصدور' then re_ := (rd + interval '6 months')::date - 1; end if;$x$); end $do$;
create or replace function public.permit_dates_guard() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare why text;
begin
  if coalesce(new.revoked, false) then return new; end if;
  if tg_op = 'UPDATE' then if coalesce(new.until, 'infinity'::date) <= coalesce(old.until, 'infinity'::date) and new.data->'book'->>'no' is not distinct from old.data->'book'->>'no' then return new; end if; end if;
  why := private.permit_dates_why(new.dept, coalesce(nullif(btrim(new.data->'book'->>'no'), ''), (select x.data->>'doc' from public.acts x where x.id = new.act_id)), new.until);
  if why is not null then raise exception '%', why using errcode = '22023'; end if;
  return new; end $f$;
revoke all on function public.permit_dates_guard() from public, anon, authenticated;
drop function if exists private.permit_reply_why(text, text, date);
drop function if exists private.wq_reply_end(text, date, boolean);
create or replace function public.permit_wq_date(t text) returns date language sql immutable set search_path to 'public', 'extensions', 'pg_temp' as $f$
  select case when t ~ '\d{2}/\d{2}/\d{4}' then to_date(substring(t from '\d{2}/\d{2}/\d{4}'), 'DD/MM/YYYY') end $f$;

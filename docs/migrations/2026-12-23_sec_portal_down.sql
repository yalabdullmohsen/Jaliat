grant execute on function public.permit_checkin(uuid, text) to anon, authenticated, jl_portal;
select private.fn_patch('public.jlp_portal_signin(text,text)'::regprocedure, $q$ ip text := private.req_src();
begin
  if ip is not null and (select count(*) from portal_login_log l where l.src = ip and not l.ok and l.at > now() - interval '15 minutes') >= 30 then return jsonb_build_object('ok',false,'msg','محاولات كثيرة، حاول بعد قليل'); end if;$q$, $q$
begin$q$);
select private.fn_patch('public.jlp_portal_signin(text,text)'::regprocedure, $q$insert into portal_login_log(ok, civil, src) values (false, nullif(c, ''), ip);$q$, $q$insert into portal_login_log(ok, civil) values (false, nullif(c, ''));$q$);
create or replace function private.kh_like(a text, b text) returns boolean language sql stable set search_path to 'pg_catalog','public' as $f$
  with x as (select public.norm_ar(coalesce(a, '')) a, public.norm_ar(coalesce(b, '')) b)
  select replace(a, ' ', '') <> '' and (replace(a, ' ', '') = replace(b, ' ', '')
    or (select count(*) from (select distinct w from regexp_split_to_table(a, '\s+') w where length(w) > 2 intersect select distinct w from regexp_split_to_table(b, '\s+') w) z) >= 2) from x $f$;

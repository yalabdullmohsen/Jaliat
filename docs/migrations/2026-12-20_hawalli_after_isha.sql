-- Temporary Hawalli-only rule. Only new coordinator applications; no historic data update.
begin;
set local lock_timeout = '3s';

create or replace function private.hawalli_form_key(p text)
returns text language sql immutable set search_path=pg_catalog as $f$
  select regexp_replace(translate(lower(coalesce(p,'')), 'أإآٱىة', 'اااايه'), '[[:space:]ـًٌٍَُِّْٰ]+', '', 'g')
$f$;
revoke all on function private.hawalli_form_key(text) from public,anon,authenticated;

create or replace function private.is_hawalli_gov(p text)
returns boolean language sql immutable set search_path=pg_catalog as $f$
  select private.hawalli_form_key(p) in ('حولي','محافظهحولي','hawalli','hawalligovernorate','ḥawallī')
$f$;
revoke all on function private.is_hawalli_gov(text) from public,anon,authenticated;

create or replace function private.portal_new_activity_hawalli_guard()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $f$
declare a jsonb; m jsonb; mosque_id text; nm text; ar text; total integer; hawalli integer;
begin
 if new.dept not in ('com_m','com_w') or new.dept is null
    or new.data->>'src' is distinct from 'portal' or new.data->>'kind' is distinct from 'جديد'
    or jsonb_typeof(new.data->'acts') is distinct from 'array' then return new; end if;
 for a in select value from jsonb_array_elements(new.data->'acts') loop
   continue when private.hawalli_form_key(a->>'time') not in ('بعدصلاهالعشاء','بعدالعشاء');
   if private.is_hawalli_gov(a->>'gov') then
     raise exception 'طلبات الأنشطة الجديدة بعد صلاة العشاء في محافظة حولي موقوفة مؤقتًا. اختر وقتًا آخر.' using errcode='22023';
   end if;
   -- Trusted catalogue in this request's department. No partial names or cross-department lookups.
   if m is null then
     select r.data->'list' into m from public.refs r where r.dept=new.dept and r.id=case
       when new.dept='com_m' then 'mosques' else new.dept||':mosques' end;
     if jsonb_typeof(m) is distinct from 'array' then m:='[]'::jsonb; end if;
   end if;
   mosque_id := btrim(coalesce(a->>'mosque',''));
   nm := private.hawalli_form_key(a->>'mosRaw');
   if nm='' and mosque_id<>'' then nm:=private.hawalli_form_key(mosque_id); end if;
   ar := private.hawalli_form_key(a->>'area');
   -- Resolve official ID first. If no such ID was found, use the exact name.
   select count(*)::integer,count(*) filter(where private.is_hawalli_gov(x->>'gov'))::integer
     into total,hawalli from jsonb_array_elements(m) x where mosque_id<>'' and x->>'id'=mosque_id;
   if total=0 and nm<>'' then
     select count(*)::integer,count(*) filter(where private.is_hawalli_gov(x->>'gov'))::integer
       into total,hawalli from jsonb_array_elements(m) x where private.hawalli_form_key(x->>'name')=nm;
     if total>1 and hawalli between 1 and total-1 and ar<>'' and exists(
       select 1 from jsonb_array_elements(m) x where private.hawalli_form_key(x->>'name')=nm and private.hawalli_form_key(x->>'area')=ar) then
       select count(*)::integer,count(*) filter(where private.is_hawalli_gov(x->>'gov'))::integer
         into total,hawalli from jsonb_array_elements(m) x
         where private.hawalli_form_key(x->>'name')=nm and private.hawalli_form_key(x->>'area')=ar;
     end if;
   end if;
   -- A single exact area (or multiple catalogue mosques all in the same governorate)
   -- can identify Hawalli for a new spelling/uncatalogued mosque. Do not override a known mosque.
   if total=0 and ar<>'' then
     select count(*)::integer,count(*) filter(where private.is_hawalli_gov(x->>'gov'))::integer
       into total,hawalli from jsonb_array_elements(m) x where private.hawalli_form_key(x->>'area')=ar;
   end if;
   if total>0 and hawalli=total then
     raise exception 'طلبات الأنشطة الجديدة بعد صلاة العشاء في محافظة حولي موقوفة مؤقتًا. اختر وقتًا آخر.' using errcode='22023';
   end if;
 end loop;
 return new;
end
$f$;
revoke all on function private.portal_new_activity_hawalli_guard() from public,anon,authenticated;
drop trigger if exists portal_new_activity_hawalli on public.requests;
create trigger portal_new_activity_hawalli before insert on public.requests
 for each row execute function private.portal_new_activity_hawalli_guard();
commit;

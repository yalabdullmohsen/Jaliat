-- Primary catalog association only. No backfill, ownership transfer, or recording authorization change.
begin;
set local lock_timeout = '3s';
create table if not exists private.mosque_comm_primary (
  dept text not null,
  mosque_id text not null,
  comm text,
  rev uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key(dept,mosque_id),
  check (comm is null or btrim(comm) <> '')
);
create index if not exists mosque_comm_primary_portal_idx on private.mosque_comm_primary(dept,comm) where comm is not null;
alter table private.mosque_comm_primary enable row level security;
revoke all on private.mosque_comm_primary from public, anon, authenticated;

create or replace function public.mosque_comm_list()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog,public as $f$
declare d text := public.cur_dept();
begin
 if auth.uid() is null or public.my_role() is null or not coalesce(public.dept_ok(d),false) then raise exception 'غير مخوّل' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',x.mosque_id,'comm',x.comm,'rev',x.rev) order by x.mosque_id),'[]'::jsonb)
 from private.mosque_comm_primary x where x.dept=d
   and exists (select 1 from public.refs r cross join lateral jsonb_array_elements(r.data->'list') m
       where r.dept=d and r.id=public.jl_ref('mosques') and m->>'id'=x.mosque_id));
end
$f$;
revoke all on function public.mosque_comm_list() from public,anon,authenticated;
grant execute on function public.mosque_comm_list() to authenticated;

create or replace function public.mosque_comm_set(p_mosque text,p_expected uuid,p_comm text)
returns jsonb language plpgsql security definer set search_path = pg_catalog,public as $f$
declare d text := public.cur_dept(); old_rev uuid; new_rev uuid; m jsonb; c jsonb;
begin
 if auth.uid() is null or coalesce(public.my_role(),'') not in ('admin','editor') or not coalesce(public.dept_ok(d),false)
      or not coalesce(public.perm_area_can('mosques','edit'),false) then
   raise exception 'غير مخوّل' using errcode='42501';
 end if;
 if p_mosque is null or btrim(p_mosque)='' or length(p_mosque)>160 or (p_comm is not null and (btrim(p_comm)='' or length(p_comm)>160)) then
   raise exception 'اختيار غير صالح' using errcode='22023';
 end if;
 -- Preserve current directory semantics; no guessing by name or accepting another department's ID.
 select r.data into m from public.refs r where r.id=public.jl_ref('mosques') and r.dept=d for share;
 if (select count(*) from jsonb_array_elements(coalesce(m->'list','[]')) x where x->>'id'=p_mosque)<>1 then
   raise exception 'المسجد غير متاح في هذا القسم.' using errcode='22023';
 end if;
 if p_comm is not null then
   select r.data into c from public.refs r where r.id=public.jl_ref('comms') and r.dept=d for share;
   if (select count(*) from jsonb_array_elements(coalesce(c->'list','[]')) x
       where x->>'name'=p_comm and lower(coalesce(x->>'pending','false')) in ('false','0',''))<>1 then
     raise exception 'الجالية غير متاحة في هذا القسم.' using errcode='22023';
   end if;
 end if;
 perform pg_advisory_xact_lock(hashtext('mosque_comm_primary:'||d||':'||p_mosque));
 select x.rev into old_rev from private.mosque_comm_primary x where x.dept=d and x.mosque_id=p_mosque for update;
 if old_rev is distinct from p_expected then
   raise exception 'تغيّر الربط منذ فتح الصفحة. حدّث القائمة وحاول مرة أخرى.' using errcode='40001';
 end if;
 if old_rev is null and p_comm is null then return jsonb_build_object('id',p_mosque,'comm',null,'rev',null); end if;
 -- Keep a versioned tombstone when cleared, so stale forms cannot silently restore a link.
 insert into private.mosque_comm_primary(dept,mosque_id,comm,updated_by) values(d,p_mosque,p_comm,auth.uid())
 on conflict(dept,mosque_id) do update set comm=excluded.comm,rev=gen_random_uuid(),updated_at=now(),updated_by=excluded.updated_by
 returning rev into new_rev;
 return jsonb_build_object('id',p_mosque,'comm',p_comm,'rev',new_rev);
end
$f$;
revoke all on function public.mosque_comm_set(text,uuid,text) from public,anon,authenticated;
grant execute on function public.mosque_comm_set(text,uuid,text) to authenticated;

-- Display-only: a signed-in coordinator or deputy can mark their own community's entries.
-- This function must not be used in any approval, sermon ticket or recording eligibility rule.
create or replace function public.portal_me_mosque_affiliations(p_s text)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog,public as $f$
declare a public.portal_accounts;
begin
 a:=public.pa_acc(p_s,false);
 if a.id is null or not coalesce(a.active,false) or coalesce(a.role,'') not in ('منسق','نائب') then return '[]'::jsonb; end if;
 return (
   select coalesce(jsonb_agg(jsonb_build_object('id',z.id,'name',z.name,'area',z.area) order by z.name,z.id),'[]'::jsonb)
   from (
     select x.mosque_id as id,m->>'name' as name,m->>'area' as area
     from private.mosque_comm_primary x
     join public.refs r on r.dept=a.dept and r.id=case when a.dept='com_m' then 'mosques' else a.dept||':mosques' end
     cross join lateral jsonb_array_elements(r.data->'list') m
     where x.dept=a.dept and x.comm=a.comm and m->>'id'=x.mosque_id and btrim(coalesce(m->>'name',''))<>''
       and exists(select 1 from public.refs c cross join lateral jsonb_array_elements(c.data->'list') j
         where c.dept=a.dept and c.id=case when a.dept='com_m' then 'comms' else a.dept||':comms' end
         and j->>'name'=a.comm and lower(coalesce(j->>'pending','false')) in ('false','0',''))
   ) z
 );
end
$f$;
revoke all on function public.portal_me_mosque_affiliations(text) from public,anon,authenticated;
grant execute on function public.portal_me_mosque_affiliations(text) to anon,authenticated;
commit;

create role anon; create role authenticated; create role service_role; create schema auth; create schema private; create schema net; 
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
create table profiles(id uuid primary key, role text, dept text, active boolean default true);
insert into profiles values('00000000-0000-0000-0000-000000000001','editor','com_m'),('00000000-0000-0000-0000-000000000002','editor','com_w');
create function my_role() returns text language sql stable security definer as $$ select role from public.profiles where id = auth.uid() and active $$;
create function cur_dept_strict() returns text language sql stable security definer as $$ select dept from public.profiles where id = auth.uid() and active $$;
create function jl_secs() returns text[] language sql immutable as $$ select array['com_m','daw_w','com_w'] $$;
create function wq_is_jaliyat(a text, b text) returns boolean language sql immutable as $$ select a not like 'خارج%' $$;
create function norm_ar(t text) returns text language sql immutable as $$ select nullif(btrim(regexp_replace(translate(lower(regexp_replace(coalesce(t, ''), '[ً-ْـ]', '', 'g')), 'أإآٱىة', 'اااايه'), '\s+', ' ', 'g')), '') $$;
create function private.iso_date(p text) returns date language sql immutable as $$ select case when p ~ '^\d{4}-\d{2}-\d{2}$' then p::date end $$;
create function private.ref_id(p_dept text, p_k text) returns text language sql immutable as $$ select case when p_dept = 'com_m' then p_k else p_dept || ':' || p_k end $$;
create function private.kh_like(a text, b text) returns boolean language sql stable as $$ select public.norm_ar(a) = public.norm_ar(b) $$;
create function reward_month_locked(m text, d text) returns boolean language sql stable as $$ select m = '2026-10' $$;
create table settings(key text primary key, value jsonb); insert into settings values('sermon_rate','{"kd":20}');
create function cur_dept() returns text language sql stable as $$ select coalesce(nullif(current_setting('app.dept', true), ''), public.cur_dept_strict()) $$;
create function dept_ok(d text) returns boolean language sql stable as $$ select d = public.cur_dept_strict() $$;
create table refs(id text primary key, dept text, data jsonb, updated_at timestamptz);
create table mosques_n(dept text, id text, name text, area text, gov text, in_ref boolean default true, primary key(dept,id));
create table comms_n(dept text, name text, lang text, in_ref boolean default true, primary key(dept,name));
create function refs_norm() returns trigger language plpgsql as $$ begin
  if new.id ~ 'mosques$' then insert into mosques_n(dept,id,name,area,gov) select new.dept,e->>'id',e->>'name',e->>'area',e->>'gov' from jsonb_array_elements(new.data->'list') e on conflict(dept,id) do update set name=excluded.name,area=excluded.area,gov=excluded.gov;
  elsif new.id ~ 'comms$' then insert into comms_n(dept,name) select new.dept,e->>'name' from jsonb_array_elements(new.data->'list') e on conflict do nothing;
    update comms_n c set in_ref=false where dept=new.dept and not exists(select 1 from jsonb_array_elements(new.data->'list') e where e->>'name'=c.name); end if; return null; end $$;
create trigger refs_norm after insert or update on refs for each row execute function refs_norm();
create table khatibs(id text primary key, data jsonb, dept text); create table acts(id text primary key, data jsonb, dept text, updated_by uuid);
create table sermon_recs(id uuid primary key default gen_random_uuid(), kind text, mosque text, khatib text, fri date, dept text, proof jsonb default '{}');
create table permits(id uuid primary key default gen_random_uuid(), no text, act_id text, until date, revoked boolean default false, dept text, data jsonb default '{}', issued_by uuid, issued_at timestamptz default now());
create table portal_accounts(id uuid primary key default gen_random_uuid(), comm text, civil text, name text, phone text, role text, active boolean default true, dept text, unique(civil,comm));
create table coord_links(comm text primary key, dept text); create table khatib_reserve(comm text, name text, dept text);
create table bookings(id uuid primary key default gen_random_uuid(), day date, data jsonb, dept text);
create table khatib_swaps(kh_id text, fri date); create table khatib_bank(cid text, name text, dept text);
create table sermons(id serial, fri date, kh_id text, who text, name text, pid text, amount numeric, dept text);
create table link_changes(id bigserial, at timestamptz default now(), by uuid, dept text, src text, src_id text, why text, tbl text, row_id text, label text, before jsonb, after jsonb, err text);
create table watheqa_docs(id text primary key, no text, subj text, body text, parent text, parent_by text, dept text, dir text, kind text, doc_date text, signer text, att_meta jsonb, att_text text, actions text, approval boolean, synced_at timestamptz default now());
create table wqx_raw(id bigserial, doc_id text, received_at timestamptz default now());
create table wq_att_queue(doc_id text primary key, state text, last_error text);
create table wqx_review(id bigserial, kind text, doc_id text, ref text, dept text, state text default 'open', created_at timestamptz default now() - interval '9 days', decided_at timestamptz, note text);
create table wqx_extract(doc_id text, ver int, confirmed_outcome text);
create table health_events(id bigserial, key text unique, source text, severity text, message text, action text, last_seen timestamptz, hits int default 1, status text default 'مفتوح', closed_at timestamptz);
create table person_links(last_seen timestamptz); create table private.backup_heartbeat(kind text, ok boolean, at timestamptz); create table net._http_response(created timestamptz, timed_out boolean, status_code int);
create function radar_items() returns table(kind text, title text, reason text, evidence text, prio text, impact text, owner uuid, action text, view text, ref text, at timestamptz, due date, needs_mgr boolean) language plpgsql stable as $$
begin
  return query select 'x','x','x','x','x','x',null::uuid,'x','x','x',null::timestamptz,null::date,false from acts
  having count(*) > 0;
end $$;
create function wqx_reconcile() returns jsonb language plpgsql as $$
begin
  perform set_config('wqx.hold_bookings', '', true);
  return '{}';
end $$;
create function health_check() returns int language plpgsql as $$
declare seen text[] := '{}';
begin
  update health_events set status = 'مغلق', closed_at = now() where status = 'مفتوح' and not (key = any(seen));
  return 0;
end $$;

create table data_sources(entity text primary key, label text, source text, key_col text, writers text, links text, lifecycle text, derived text, tables text[]);
create table requests(id uuid primary key default gen_random_uuid(), no int, dept text, status text, data jsonb, created_at timestamptz default now(), updated_at timestamptz);
create table sensitive_audit(id bigserial, at timestamptz default now(), actor uuid, actor_role text, tbl text, row_key text, op text, old_v jsonb, new_v jsonb);
create table notes_sent(uid uuid, title text, body text);
create function notify(uid uuid, kind text, title text, body text, link text) returns void language sql as $$ insert into public.notes_sent values(uid, title, body) $$;
create function permit_notify_recipients() returns setof uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create function my_can_permit() returns boolean language sql stable as $$ select auth.uid() = '00000000-0000-0000-0000-000000000001' $$;
create function pa_blocked(p text) returns boolean language sql as $$ select p = 'x' $$;
create function wqx_norm(t text) returns text language sql immutable as $$ select regexp_replace(translate(coalesce(t, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹أإآٱىة', '01234567890123456789اااايه'), '[ًٌٍَُِّْٰـ]', '', 'g') $$;
create function permit_wq_date(t text) returns date language sql immutable as $$ select case when t ~ '\d{2}/\d{2}/\d{4}' then to_date(substring(t from '\d{2}/\d{2}/\d{4}'), 'DD/MM/YYYY') end $$;
create function private.days_of(p jsonb) returns jsonb language sql immutable as $$ select case when p->>'daily' = 'true' then '[0,1,2,3,4,5,6]'::jsonb else coalesce((select jsonb_agg(v order by v) from (select distinct (x)::int v from jsonb_array_elements_text(case when jsonb_typeof(p->'days') = 'array' then p->'days' else '[]' end) x) z), '[]') end $$;
create function private.permit_time(p_time text, p_days jsonb, p_old jsonb) returns jsonb language sql immutable as $$ select jsonb_build_object('time', p_time, 'prayer', p_time, 'days', p_days, 'time_mode', p_time) $$;
create function private.mosque_label(d text, i text, g text) returns text language sql stable as $$ select 'مسجد ' || name || '، ' || area from public.mosques_n where dept = d and id = i $$;
create function private.mosque_key(p text) returns text language sql immutable as $$ select nullif(public.norm_ar(regexp_replace(btrim(coalesce(p, '')), '^مسجد\s+', '')), '') $$;
create function private.mosque_find(d text, n text, a text) returns text language sql stable as $$ select case when count(*) = 1 then min(id) end from public.mosques_n where dept = d and private.mosque_key(name) = private.mosque_key(n) and (a is null or norm_ar(area) = norm_ar(a)) $$;
create function permit_missing(a jsonb) returns text[] language sql stable as $$ select case when coalesce(a->>'comm','') = '' then array['المنسق'] else '{}' end $$;
create sequence pno; create function pno() returns trigger language plpgsql as $$ begin new.no := 'JL-T-' || nextval('pno'); return new; end $$; create trigger pno before insert on permits for each row execute function pno();

create table portal_push(account_id uuid, endpoint text); create table dept_heads(user_id uuid, dept text, ended_at timestamptz); create table app_secrets(k text, v text); create table pushes(b jsonb);
create function private.edge_fn_url(t text) returns text language sql as $$ select t $$;
create function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as $$ insert into public.pushes values(body); select 1::bigint $$;
create function permits_portal_push_trg() returns trigger language plpgsql as $$ begin return new; end $$; create trigger permits_portal_push after insert on permits for each row execute function permits_portal_push_trg();
alter table profiles add column if not exists can_permit boolean;
insert into dept_heads values('00000000-0000-0000-0000-000000000001','com_m',null);
create function private.fn_patch(p_fn regprocedure, p_from text, p_to text) returns void language plpgsql set search_path to 'pg_catalog' as $function$
declare s text := pg_get_functiondef(p_fn); begin if (length(s) - length(replace(s, p_from, ''))) <> length(p_from) then raise exception 'patch %: not exactly once: %', p_fn, left(p_from, 60); end if; execute replace(s, p_from, p_to); end $function$;
create function private.lect_key(p text) returns text language sql immutable set search_path to 'pg_catalog' as $function$ select regexp_replace(translate(regexp_replace(btrim(coalesce(p, '')), '\s+(و|/|-)\s+|-\s+', '/', 'g'), 'أإآةى', 'اااهي'), '\s+', '', 'g') $function$;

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
create table refs(id text primary key, dept text, data jsonb);
create table mosques_n(dept text, id text, name text, area text, gov text, in_ref boolean default true, primary key(dept,id));
create table comms_n(dept text, name text, in_ref boolean default true, primary key(dept,name));
create function refs_norm() returns trigger language plpgsql as $$ begin
  if new.id ~ 'mosques$' then insert into mosques_n(dept,id,name,area,gov) select new.dept,e->>'id',e->>'name',e->>'area',e->>'gov' from jsonb_array_elements(new.data->'list') e on conflict(dept,id) do update set name=excluded.name,area=excluded.area,gov=excluded.gov;
  elsif new.id ~ 'comms$' then insert into comms_n(dept,name) select new.dept,e->>'name' from jsonb_array_elements(new.data->'list') e on conflict do nothing;
    update comms_n c set in_ref=false where dept=new.dept and not exists(select 1 from jsonb_array_elements(new.data->'list') e where e->>'name'=c.name); end if; return null; end $$;
create trigger refs_norm after insert or update on refs for each row execute function refs_norm();
create table khatibs(id text primary key, data jsonb, dept text); create table acts(id text primary key, data jsonb, dept text);
create table sermon_recs(id uuid primary key default gen_random_uuid(), kind text, mosque text, khatib text, fri date, dept text, proof jsonb default '{}');
create table permits(id uuid primary key default gen_random_uuid(), no text, act_id text, until date, revoked boolean, dept text);
create table portal_accounts(id uuid primary key default gen_random_uuid(), comm text, civil text, name text, phone text, role text, active boolean default true, dept text, unique(civil,comm));
create table coord_links(comm text primary key, dept text); create table khatib_reserve(comm text, name text, dept text);
create table bookings(id uuid primary key default gen_random_uuid(), day date, data jsonb, dept text);
create table khatib_swaps(kh_id text, fri date); create table khatib_bank(cid text, name text, dept text);
create table sermons(id serial, fri date, kh_id text, who text, name text, pid text, amount numeric, dept text);
create table link_changes(id bigserial, at timestamptz default now(), by uuid, dept text, src text, src_id text, why text, tbl text, row_id text, label text, before jsonb, after jsonb, err text);
create table watheqa_docs(id text primary key, no text, subj text, body text, parent text, parent_by text, dept text);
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
-- بيانات اصطناعية
insert into refs values
 ('mosques','com_m','{"list":[{"id":"m1","name":"الصحابة","area":"الشرق","gov":"العاصمة"},{"id":"m2","name":"الصحابة","area":"أبو حليفة","gov":"الأحمدي"},{"id":"m3","name":"النور","area":"حولي","gov":"حولي"},{"id":"m4","name":"السلام","area":"الفحيحيل ق7","gov":"الأحمدي"},{"id":"m5","name":"السلام","area":"الفحيحيل ق8","gov":"الأحمدي"}]}'),
 ('comms','com_m','{"list":[{"no":1,"name":"جالية أ"},{"no":2,"name":"جالية ب"}]}'),
 ('coords','com_m','{"list":[{"name":"منسق أول","comm":"جالية أ","phone":"10000001","status":"نشط"}]}'),
 ('docs','com_m','{"list":[{"no":"D1","comm":"جالية أ","end":"2030-01-01"},{"no":"D1","comm":"جالية أ","end":"2030-01-01"},{"no":"D2","comm":"جالية أ","end":"2030-01-01"}]}');
insert into khatibs values ('k1','{"mosque":"الصحابة","area":"أبو حليفة","gov":"الأحمدي","pri":"خطيب واحد","pid":"111111111111","comm":"جالية أ"}','com_m'),('k2','{"mosque":"مسجد النور","area":"غير","gov":"حولي","pri":"خطيب ثان"}','com_m'),
 ('k3','{"mosque":"السلام ق7","area":"الفحيحيل","gov":"الأحمدي","pri":"خطيب ثالث"}','com_m'),('k4','{"mosque":"الصحابة","area":"","pri":"خطيب رابع"}','com_m'),('k5','{"mosque":"النور","area":"حولي","gov":"حولي","pri":"خطيب خامس"}','com_m');
insert into sermon_recs(kind,mosque,khatib,fri,dept,proof) values('sermon','مسجد الصحابة','خطيب واحد',current_date,'com_m','{"civil":"111111111111"}'),('sermon','مسجد مجهول','شخص',current_date,'com_m','{}');
insert into acts values('a1','{"status":"مجدول","mosque":"m3","gov":"حولي","comm":"جالية أ","doc":"D1","lect":"محاضر","n":1}','com_m');
insert into permits(no,act_id,until,revoked,dept) values('JL-1','a1','2031-01-01',false,'com_m');
insert into portal_accounts(comm,civil,name,phone,role,dept) values('جالية أ','222222222222','منسق أول','10000009','منسق','com_m'),('جالية ب','222222222222','منسق أول','10000001','شيخ','com_m');
insert into coord_links values('جالية أ','com_m');
insert into watheqa_docs values('w1','D1','كتاب','',null,null,'com_m'),('w2','x2','رد','','w1','ref','com_m'),('w3','x3','رد','','w1','match','com_m'),('w4','x4','رد','',null,null,'com_m');
insert into wqx_review(kind,doc_id,ref,dept) values('link','w2','w1','com_m'),('link','w3','w1','com_m'),('link','w4','w1','com_m'),('outcome','w4','','com_m');
insert into sermons(fri,kh_id,who,name,pid,amount,dept) values(current_date-1,'k1','pri','خطيب واحد','111111111111',20,'com_m'),(current_date-1,'k2','other','خطيب واحد','111111111111',20,'com_m'),('2026-10-02','k2','pri','قديم','333333333333',15,'com_m');
insert into private.backup_heartbeat values('backup',true,now()-interval '5 hours'),('restore_test',true,now()-interval '20 days');
insert into person_links values(now());

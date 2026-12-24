create role anon; create role authenticated; create schema private; create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create function my_role() returns text language sql stable as $$ select current_setting('t.role', true) $$;
create function cur_dept() returns text language sql stable as $$ select coalesce(nullif(current_setting('t.dept', true), ''), 'com_m') $$;
create function dept_ok(d text) returns boolean language sql stable as $$ select true $$;
create function perm_area_can(a text, b text) returns boolean language sql stable as $$ select coalesce(current_setting('t.deny', true), '') <> '1' $$;
create function private.iso_date(p text) returns date language sql immutable as $$ select case when p ~ '^\d{4}-\d{2}-\d{2}$' then p::date end $$;
create function private.ref_id(p_dept text, p_k text) returns text language sql immutable as $$ select case when p_dept = 'com_m' then p_k else p_dept || ':' || p_k end $$;
create table refs(id text primary key, dept text, data jsonb); create table mosques_n(dept text, id text, name text); create table comms_n(dept text, name text, in_ref boolean default true);
create function private.doc_end(p_dept text, p_no text) returns date language sql stable as $$ select max(private.iso_date(x->>'end')) from public.refs r, jsonb_array_elements(r.data->'list') x where r.id = private.ref_id(p_dept, 'docs') and x->>'no' = p_no $$;
create table khatibs(id text primary key, data jsonb, dept text, mosque_id text); create table acts(id text primary key, data jsonb, dept text);
create table private.mosque_comm_primary(dept text, mosque_id text, comm text);
create table link_changes(id bigserial, at timestamptz default now(), by uuid, dept text, src text, src_id text, why text, tbl text, row_id text, label text, before jsonb, after jsonb, err text);
insert into refs values ('docs','com_m','{"list":[{"no":"D1","end":"2099-01-01"},{"no":"D0","end":"2020-01-01"}]}'),
 ('coords','com_m','{"list":[{"comm":"أ","name":"أول","status":"نشط"},{"comm":"ب","name":"ثان","status":"نشط"},{"comm":"ج","name":"ثالث","status":"موقوف"}]}');
insert into comms_n values ('com_m','أ'),('com_m','ب'),('com_m','ج'),('com_m','د'),('com_w','أ'),('com_w','ب');
insert into mosques_n values ('com_m','m1','مسجد أول'),('com_m','m2','مسجد ثان'),('com_w','m1','مسجد نساء');
insert into khatibs values ('k1','{"comm":"أ"}','com_m','m1'),('k2','{"comm":"أ"}','com_m','m2'),('k3','{"comm":"أ"}','com_m','m2');
insert into private.mosque_comm_primary values ('com_m','m1','أ');
insert into acts values ('a1','{"n":1,"comm":"أ","mosque":"m1","doc":"D1"}','com_m'),('a2','{"n":2,"comm":"أ","mosque":"m1","doc":"D0"}','com_m'),('a3','{"n":3,"comm":"د","mosque":"m1","doc":"D1"}','com_m'),
 ('a4','{"n":4,"comm":"أ","mosque":"m1","doc":"D1","status":"ملغى"}','com_m'),('a5','{"n":5,"comm":"أ","mosque":"m2"}','com_m'),('a6','{"n":6,"comm":"أ","mosque":"m1","doc":"D0","ext":{"until":"2099-01-01"}}','com_m'),('w1','{"n":1,"comm":"أ","mosque":"m1"}','com_w');

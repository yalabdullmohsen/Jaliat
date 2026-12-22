create schema if not exists storage; create schema if not exists extensions; create extension if not exists pgcrypto schema extensions;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(bucket_id text, name text); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select on storage.objects to authenticated;
create table if not exists app_secrets(k text primary key, v text not null); create table posted(at timestamptz default now(), url text);
create or replace function private.edge_fn_url(slug text) returns text language sql stable as $$ select 'http://x/' || slug $$;
create or replace function net.http_post(url text, body jsonb default null, params jsonb default null, headers jsonb default null, timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into public.posted(url) values (url); select 1::bigint $$;
alter table permits add column if not exists code text default 'AAAABBBB';
create table if not exists data_sources(entity text primary key, label text, source text, key_col text, writers text, links text, lifecycle text, derived text, tables text[]);
-- صاحب الجلسة «s1» له نشاط a1 وحده
create or replace function portal_me_permits(p_s text) returns jsonb language plpgsql as $$ begin if p_s <> 's1' then raise exception 'انتهت الجلسة'; end if; return jsonb_build_object('permits', (select coalesce(jsonb_agg(jsonb_build_object('id', id)), '[]') from permits where act_id = 'a1' and not revoked)); end $$;
alter table permits enable row level security; grant usage on schema public to authenticated; grant select on permits to authenticated; create policy t_read on permits for select to authenticated using (dept = cur_dept_strict());

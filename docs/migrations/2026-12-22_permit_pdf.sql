-- التصريح بصيغة PDF على الخادم (22/12/2026، أمر يوسف): كل تصريح ساري صادر من النظام يُبنى ملفه مرة، ويُحفظ في مخزن خاص، ويتجدد إن تغيّرت بياناته.
-- القاعدة تقرر ما يُبنى (permit_pdf_next)، ودالة permit-pdf تبني وتحفظ وتؤكد (permit_pdf_done). النسخ السابقة لا تُحذف. إضافي بالكامل.
set local lock_timeout = '4s';
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('permits', 'permits', false, 5242880, '{application/pdf}') on conflict (id) do nothing;
create table if not exists public.permit_files (
  permit_id uuid primary key references public.permits(id) on delete cascade, dept text not null, key text not null, path text, sha256 text, bytes int,
  tries int not null default 0, err text, lease timestamptz, made_at timestamptz, history jsonb not null default '[]');
alter table public.permit_files enable row level security;
revoke all on public.permit_files from anon, authenticated;
grant select on public.permit_files to authenticated;
drop policy if exists permit_files_read on public.permit_files;
-- يراه من يرى التصريح نفسه: الشرط يمر على سياسات permits
create policy permit_files_read on public.permit_files for select to authenticated using (exists (select 1 from public.permits p where p.id = permit_id));
drop policy if exists permits_pdf_read on storage.objects;
create policy permits_pdf_read on storage.objects for select to authenticated using (bucket_id = 'permits' and exists (select 1 from public.permit_files f where f.path = name));
insert into public.data_sources(entity, label, source, key_col, writers, links, lifecycle, derived, tables)
  values ('permit_files', 'ملفات التصاريح PDF', 'permits', 'permit_id', 'الخادم (permit-pdf)', 'permits، مخزن permits', 'يُبنى عند الصدور ويتجدد عند التعديل، والنسخ السابقة باقية', 'مشتق من permits', '{permit_files}')
  on conflict (entity) do update set tables = excluded.tables, source = excluded.source;
insert into public.app_secrets(k, v) select 'permit_pdf_cron', encode(extensions.gen_random_bytes(32), 'hex') where not exists (select 1 from public.app_secrets where k = 'permit_pdf_cron');

-- بصمة ما يظهر على الورقة: تتغير فيُبنى ملف جديد
create or replace function private.permit_pdf_key(p public.permits, p_kind text, p_assets text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select md5(concat_ws('|', 'v1', p.no, p.code, p.until, p.issued_at, p_kind, p_assets, (p.data - '{batch,coord,until_was,auto,comm}'::text[])::text)) $$;
create or replace function private.permit_pdf_due() returns table(id uuid, dept text, key text) language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  with s as materialized (select md5(coalesce(value->>'sig', '') || coalesce(value->>'stamp', '')) h from public.settings where key = 'permit_assets')
  select p.id, p.dept, k.key from public.permits p left join public.acts a on a.id = p.act_id left join public.permit_files f on f.permit_id = p.id
    cross join lateral (select private.permit_pdf_key(p, coalesce(nullif(p.data->>'kind', ''), a.data->>'type', ''), (select h from s)) key) k
   where not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and coalesce(p.data->>'ext_path', '') = ''
     and (f.permit_id is null or f.key <> k.key or f.path is null and f.tries < 5 and coalesce(f.lease, '-infinity') < now())
   order by p.issued_at desc $$;

create or replace function public.permit_pdf_next(p_limit int default 2) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare o jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('permit_pdf_next'));
  with d as (select * from private.permit_pdf_due() limit least(greatest(p_limit, 1), 10)),
  u as (insert into public.permit_files as f (permit_id, dept, key, tries, lease) select d.id, d.dept, d.key, 1, now() + interval '3 minutes' from d
        on conflict (permit_id) do update set tries = case when f.key = excluded.key then f.tries + 1 else 1 end, lease = excluded.lease, err = null,
          history = case when f.path is not null then f.history || jsonb_build_object('path', f.path, 'sha256', f.sha256, 'at', f.made_at) else f.history end, path = null, sha256 = null, bytes = null, key = excluded.key returning f.permit_id, f.key)
  select jsonb_agg(jsonb_build_object('id', p.id, 'dept', p.dept, 'no', p.no, 'code', p.code, 'until', p.until, 'issued_at', p.issued_at, 'key', u.key, 'kind', coalesce(nullif(p.data->>'kind', ''), a.data->>'type', ''), 'data', p.data - '{batch,coord,until_was,auto,comm}'::text[]))
    into o from u join public.permits p on p.id = u.permit_id left join public.acts a on a.id = p.act_id;
  return coalesce(o, '[]');
end $$;

create or replace function public.permit_pdf_done(p_id uuid, p_key text, p_path text, p_sha text, p_bytes int, p_err text default null) returns boolean language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare f public.permit_files; n text;
begin
  if p_err is null then
    update public.permit_files set path = p_path, sha256 = p_sha, bytes = p_bytes, made_at = now(), lease = null, err = null where permit_id = p_id and key = p_key and p_path like dept || '/' || p_id || '/%.pdf';
    return found; end if;
  update public.permit_files set err = left(p_err, 200) where permit_id = p_id and key = p_key returning * into f;
  if f.tries >= 5 then
    select no into n from public.permits where id = p_id;
    insert into public.health_events(key, source, severity, message, action) values ('permit_pdf', 'ملفات التصاريح', 'متوسط', 'تعذّر بناء ملف التصريح ' || coalesce(n, '') || ': ' || left(p_err, 120), 'راجع permit_files')
      on conflict (key) do update set last_seen = now(), hits = health_events.hits + 1, message = excluded.message, status = 'مفتوح', closed_at = null;
  end if;
  return false;
end $$;

-- ملف التصريح لصاحبه في البوابة: الملكية من portal_me_permits نفسها، ولا يُسلَّم ملف لا يطابق بيانات التصريح الحالية
create or replace function public.permit_pdf_for(p_s text, p_id uuid) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare f public.permit_files; n text;
begin
  if not exists (select 1 from jsonb_array_elements(coalesce(public.portal_me_permits(p_s)->'permits', '[]')) x where x->>'id' = p_id::text) then return '{"ok":false,"why":"denied"}'; end if;
  select * into f from public.permit_files where permit_id = p_id and path is not null; if not found or exists (select 1 from private.permit_pdf_due() d where d.id = p_id) then return '{"ok":false,"why":"pending"}'; end if;
  select no into n from public.permits where id = p_id;
  return jsonb_build_object('ok', true, 'path', f.path, 'name', 'Tasreeh-' || regexp_replace(regexp_replace(n, '^JL-', ''), '[^A-Za-z0-9-]', '', 'g') || '.pdf');
end $$;

create or replace function private.permit_pdf_tick() returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare n int;
begin
  select count(*) into n from private.permit_pdf_due(); if n = 0 then return 0; end if;
  for i in 1..least(3, (n + 1) / 2) loop
    perform net.http_post(url := private.edge_fn_url('permit-pdf'), body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select v from public.app_secrets where k = 'permit_pdf_cron')), timeout_milliseconds := 60000); end loop;
  return n;
end $$;
revoke all on function public.permit_pdf_next(int), public.permit_pdf_done(uuid, text, text, text, int, text), public.permit_pdf_for(text, uuid) from public, anon, authenticated;
grant execute on function public.permit_pdf_next(int), public.permit_pdf_done(uuid, text, text, text, int, text), public.permit_pdf_for(text, uuid) to service_role;
revoke all on function private.permit_pdf_key(public.permits, text, text), private.permit_pdf_due(), private.permit_pdf_tick() from public;

-- صيغ الشرط المعتاد كما وردت في ردود حقيقية: «والتنسيق مع إمام المسجد» و«بتعليمات الوزارة»
do $$ declare s text := pg_get_functiondef('public.permit_verdict(text)'::regprocedure); begin
  if position('|والتنسيق|' in s) = 0 then execute replace(s, '|التنسيق|المسبق|', '|التنسيق|والتنسيق|بتعليمات|وتعليمات|المسبق|'); end if; end $$;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('injaz-permit-pdf', '* * * * *', 'select private.permit_pdf_tick()'); end if; end $$;

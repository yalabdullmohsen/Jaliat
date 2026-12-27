-- v732a (قرار يوسف 26/12/2026، 9:31 مساءً): أرشيف الصوت على جهاز الوزارة وحده، بلا سحابة. برنامج صغير على الجهاز يحفظ ويتحقق ويستعيد عبر دالة rec-archive.
-- الجهاز لا يحمل حساب أحد: مفتاحه عشوائي، وبصمته وحدها هنا، ولا يفتح إلا ملفات الصوت، ولا أمر حذف له.
-- ولا يُحذف أصل إلا والجهاز المربوط متصل الآن: أكّد نسخته خلال ساعتين، ورفعها مرة فطابقها الخادم بالأصل (restored_at)، ولا ملف مفقود في أرشيفه، مع بقية شروط v724a.
-- قرار يوسف 26/12/2026، 10:02 مساءً: لا حذف لأي تسجيل إلا بأمره. purge_ok مغلق حتى يأمر، والمجدولة jaliyat-rec-audio موقوفة.
-- تبديل الجهاز أو فصله أو تلف ملف أو غياب المجلد يُسقط الإثبات فورًا ويبدأ من جديد.
alter table private.audio_archive add column if not exists restored_at timestamptz, add column if not exists lost_at timestamptz;
create table if not exists private.audio_device (id int primary key default 1 check (id = 1), key_hash text, host text, ver int, paired_at timestamptz, seen_at timestamptz, ok_at timestamptz, left_n int, lost int, free_gb int, err text, code_hash text, code_until timestamptz, by_user uuid, purge_ok boolean not null default false);
create table if not exists private.audio_want (path text primary key, at timestamptz not null default now(), by_user uuid, err text);
alter table private.audio_device enable row level security; alter table private.audio_want enable row level security;
revoke all on private.audio_device, private.audio_want from public, anon, authenticated;
insert into private.audio_device (id) values (1) on conflict do nothing;

-- السنة/الشهر/التاريخ/المسجد/الخطيب والوقت وجزء من معرّف الملف: يُقرأ ولا يتكرر، وصالح لأسماء ويندوز
create or replace function private.audio_part(p text, p_else text) returns text language sql immutable set search_path to 'pg_catalog' as $f$
  select coalesce(nullif(regexp_replace(left(btrim(regexp_replace(coalesce(p, ''), '[\\/:*?"<>|\s\u0001-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+', ' ', 'g')), 50), '[. ]+$', ''), ''), p_else) $f$;
create or replace function private.audio_rows() returns table(path text, etag text, size bigint, file text, saved boolean, sha256 text, verified_at timestamptz, restored_at timestamptz, khatib text, mosque text, at timestamptz)
language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select o.name, btrim(o.metadata->>'eTag', '"'), (o.metadata->>'size')::bigint,
      coalesce(nullif(a.file, ''), to_char(t.at at time zone 'Asia/Kuwait', 'YYYY/MM/YYYY-MM-DD') || '/' || private.audio_part(r.mosque, 'بلا مسجد') || '/' || private.audio_part(coalesce(r.khatib, p.name), 'بلا اسم')
        || to_char(t.at at time zone 'Asia/Kuwait', ' HH24-MI ') || left(split_part(o.name, '/', 3), 8) || '.' || split_part(o.name, '.', 2)),
      a.path is not null, a.sha256, a.verified_at, a.restored_at, coalesce(r.khatib, p.name), r.mosque, t.at
    from storage.objects o left join lateral (select x.khatib, x.mosque, x.recorded_at from sermon_recs x where x.path = o.name limit 1) r on true
    left join portal_accounts p on p.id::text = split_part(o.name, '/', 2) cross join lateral (select coalesce(r.recorded_at, o.created_at) at) t
    left join private.audio_archive a on a.path = o.name and a.etag = btrim(o.metadata->>'eTag', '"') and a.bytes = (o.metadata->>'size')::bigint
   where o.bucket_id = 'requests' and o.name ~ '^portal/[a-z0-9-]{36}/[a-z0-9-]{36}\.(m4a|webm|ogg|aac|mp3|wav)$' $f$;
create or replace function private.audio_save(p jsonb, p_by uuid) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  insert into private.audio_archive as a (path, etag, bytes, sha256, file, by_user)
  select distinct on (x.path) x.path, x.etag, x.size, lower(x.sha256), o.file, p_by
    from jsonb_to_recordset(p) x(path text, etag text, size bigint, sha256 text, file text)
    join private.audio_rows() o on o.path = x.path and o.etag = x.etag and o.size = x.size where x.sha256 ~* '^[0-9a-f]{64}$'
  on conflict (path) do update set etag = excluded.etag, bytes = excluded.bytes, sha256 = excluded.sha256, file = excluded.file, by_user = excluded.by_user, verified_at = now(), lost_at = null,
    first_at = case when a.etag = excluded.etag and a.sha256 = excluded.sha256 then a.first_at else now() end, restored_at = case when p_by is null and a.etag = excluded.etag and a.sha256 = excluded.sha256 and a.file = excluded.file then a.restored_at end;
  get diagnostics n = row_count; return n; end $f$;

-- إسقاط الإثبات: ملف بعينه أو الكل. البصمة والمسار يبقيان للاستعادة
create or replace function private.audio_void(p_path text) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin update private.audio_archive set verified_at = 'epoch', restored_at = null where p_path is null or path = p_path; get diagnostics n = row_count; return n; end $f$;

-- للمالك في الواجهة
create or replace function public.rec_audio_list() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('path', x.path, 'etag', x.etag, 'size', x.size, 'khatib', x.khatib, 'mosque', x.mosque, 'day', to_char(x.at at time zone 'Asia/Kuwait', 'YYYY-MM-DD'),
      'saved', x.saved, 'sha256', x.sha256, 'file', x.file, 'proved', x.restored_at is not null) order by x.at), '[]') from private.audio_rows() x); end $f$;
create or replace function public.rec_audio_saved(p jsonb) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  return private.audio_save(p, auth.uid()); end $f$;
create or replace function public.rec_audio_state() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  return (select jsonb_build_object('linked', d.key_hash is not null, 'host', d.host, 'ver', d.ver, 'paired_at', d.paired_at, 'seen_at', d.seen_at, 'ok_at', d.ok_at, 'lost', coalesce(d.lost, 0) + (select count(*) from private.audio_archive a where a.lost_at is not null), 'free_gb', d.free_gb, 'err', d.err, 'waiting', coalesce(d.code_until > now(), false),
      'want', (select coalesce(jsonb_object_agg(w.path, coalesce(w.err, '')), '{}') from private.audio_want w)) from private.audio_device d where d.id = 1); end $f$;
create or replace function public.rec_audio_pair(p_hash text) returns void language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  if coalesce(p_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'رمز غير صالح' using errcode = '22023'; end if;
  update private.audio_device set code_hash = p_hash, code_until = now() + interval '1 hour', by_user = auth.uid() where id = 1; end $f$;
create or replace function public.rec_audio_unpair() returns void language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  update private.audio_device set key_hash = null, code_hash = null, code_until = null, err = null, lost = 0 where id = 1; delete from private.audio_want; perform private.audio_void(null); end $f$;
create or replace function public.rec_audio_want(p_path text) returns boolean language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not public.rec_audio_back_ok(p_path) then return false; end if;
  insert into private.audio_want (path, by_user) values (p_path, auth.uid()) on conflict (path) do update set at = now(), err = null; return true; end $f$;

-- للجهاز عبر الدالة وحدها (service_role)
create or replace function public.rec_arch_pair(p_code text, p_key text, p_host text) returns boolean language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  update private.audio_device set key_hash = p_key, host = left(p_host, 60), paired_at = now(), seen_at = now(), ok_at = null, err = null, lost = 0, code_hash = null, code_until = null
   where id = 1 and code_hash = p_code and code_until > now() and p_key ~ '^[0-9a-f]{64}$';
  get diagnostics n = row_count; if n = 1 then perform private.audio_void(null); end if; return n = 1; end $f$;
create or replace function public.rec_arch_auth(p_key text) returns boolean language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin update private.audio_device set seen_at = now() where id = 1 and key_hash = p_key; get diagnostics n = row_count; return n = 1; end $f$;
-- بين 3 و5 فجرًا يعمل النسخ، فلا يبدأ الجهاز معه. وما قرب حذفه يؤكده الجهاز كل ساعة، والمحذوف من النظام كل أسبوع
create or replace function public.rec_arch_list() returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select case when extract(hour from now() at time zone 'Asia/Kuwait') in (3, 4) then jsonb_build_object('pause', true) else jsonb_build_object(
    'items', (select coalesce(jsonb_agg(jsonb_build_object('path', x.path, 'etag', x.etag, 'size', x.size, 'file', x.file, 'sha256', x.sha256, 'saved', x.saved, 'check', coalesce(x.verified_at < now() - case when x.at < now() - interval '13 days' then interval '1 hour' else interval '10 hours' end, false), 'proved', x.restored_at is not null) order by x.at), '[]') from private.audio_rows() x),
    'kept', (select coalesce(jsonb_agg(jsonb_build_object('path', a.path, 'file', a.file, 'size', a.bytes, 'sha256', a.sha256, 'check', a.verified_at < now() - interval '7 days' or a.lost_at < now() - interval '1 day') order by a.verified_at), '[]') from private.audio_archive a where not exists (select 1 from storage.objects o where o.bucket_id = 'requests' and o.name = a.path)),
    'want', (select coalesce(jsonb_agg(jsonb_build_object('path', a.path, 'file', a.file, 'sha256', a.sha256)), '[]') from private.audio_want w join private.audio_archive a on a.path = w.path where w.err is null)) end $f$;
-- الجهاز وجد نسخته ناقصة أو تالفة: يسقط إثباتها قبل محاولة إصلاحها. وبلا مسار: مجلد الأرشيف كله غائب. وp_drop: بصمة سُجلت خطأ فيُعاد الحفظ من الأصل
create or replace function public.rec_arch_bad(p_path text default null, p_drop boolean default false) returns void language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin if p_drop and exists (select 1 from storage.objects o where o.bucket_id = 'requests' and o.name = p_path) then delete from private.audio_archive where path = p_path; else perform private.audio_void(p_path); end if; end $f$;
-- نتيجة فحص نسخة لا أصل لها: التالف يبقى ظاهرًا حتى يسلم
create or replace function public.rec_arch_kept(p_path text, p_ok boolean) returns void language sql security definer set search_path to 'pg_catalog', 'public' as $f$
  update private.audio_archive set verified_at = case when p_ok then now() else verified_at end, lost_at = case when p_ok then null else now() end where path = p_path $f$;
create or replace function public.rec_arch_saved(p jsonb) returns int language sql security definer set search_path to 'pg_catalog', 'public' as $f$ select private.audio_save(p, null) $f$;
-- ما يُسمح للجهاز بطلبه: صوت موجود يحفظه، أو محفوظ يعيده
create or replace function public.rec_arch_item(p_path text) returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select jsonb_build_object('live', exists (select 1 from private.audio_rows() x where x.path = p_path), 'sha256', (select a.sha256 from private.audio_archive a where a.path = p_path), 'want', exists (select 1 from private.audio_want w where w.path = p_path)) $f$;
create or replace function public.rec_arch_proved(p_path text, p_sha text) returns boolean language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  update private.audio_archive a set restored_at = now() where a.path = p_path and a.sha256 = lower(p_sha) and exists (select 1 from private.audio_rows() x where x.path = a.path and x.saved);
  get diagnostics n = row_count; return n = 1; end $f$;
create or replace function public.rec_arch_back(p_path text, p_err text default null) returns boolean language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  if p_err is not null then update private.audio_want set err = left(p_err, 200) where path = p_path; return false; end if;
  update sermon_recs r set proof = (r.proof - 'audio_gone') || jsonb_build_object('audio_back', now())
   where r.path = p_path and r.proof ? 'audio_gone' and exists (select 1 from private.audio_archive a join storage.objects o on o.bucket_id = 'requests' and o.name = a.path and (o.metadata->>'size')::bigint = a.bytes where a.path = r.path);
  get diagnostics n = row_count; if n > 0 then delete from private.audio_want where path = p_path; end if; return n > 0; end $f$;
create or replace function public.rec_arch_beat(p_ok boolean, p_left int, p_lost int, p_free int, p_ver int, p_err text) returns void language sql security definer set search_path to 'pg_catalog', 'public' as $f$
  update private.audio_device set ok_at = case when p_ok then now() else ok_at end, left_n = p_left, lost = p_lost, free_gb = p_free, ver = p_ver, err = left(nullif(p_err, ''), 200) where id = 1 $f$;

create or replace function public.rec_audio_due(p_limit int default 100) returns table(path text) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select r.path from sermon_recs r join storage.objects o on o.bucket_id = 'requests' and o.name = r.path
    join private.audio_archive a on a.path = r.path and a.verified_at > now() - interval '2 hours' and a.restored_at is not null and a.lost_at is null and a.etag = btrim(o.metadata->>'eTag', '"') and a.bytes = (o.metadata->>'size')::bigint
    join private.audio_device d on d.id = 1 and d.purge_ok and d.key_hash is not null and d.seen_at > now() - interval '40 minutes' and a.verified_at > d.paired_at and coalesce(d.lost, 0) = 0
   where r.path like 'portal/%' and not exists (select 1 from private.audio_archive z where z.lost_at is not null) and greatest(r.recorded_at, r.created_at, o.updated_at) < now() - interval '14 days' and r.status = 'done'
     and not coalesce(r.proof ? 'audio_gone', false) and not (coalesce(r.proof ? 'ref', false) and not coalesce(r.proof ? 'ref_dec', false)) and not exists (select 1 from private.audio_want w where w.path = r.path)
   order by r.created_at limit least(greatest(p_limit, 1), 200) $f$;

revoke all on function private.audio_part(text, text), private.audio_rows(), private.audio_save(jsonb, uuid), private.audio_void(text) from public, anon, authenticated;
revoke all on function public.rec_audio_state(), public.rec_audio_pair(text), public.rec_audio_unpair(), public.rec_audio_want(text), public.rec_arch_pair(text, text, text), public.rec_arch_auth(text), public.rec_arch_list(), public.rec_arch_saved(jsonb),
  public.rec_arch_bad(text, boolean), public.rec_arch_kept(text, boolean), public.rec_arch_item(text), public.rec_arch_proved(text, text), public.rec_arch_back(text, text), public.rec_arch_beat(boolean, int, int, int, int, text) from public, anon, authenticated;
grant execute on function public.rec_audio_state(), public.rec_audio_pair(text), public.rec_audio_unpair(), public.rec_audio_want(text) to authenticated;
grant execute on function public.rec_arch_pair(text, text, text), public.rec_arch_auth(text), public.rec_arch_list(), public.rec_arch_saved(jsonb), public.rec_arch_item(text), public.rec_arch_proved(text, text), public.rec_arch_back(text, text),
  public.rec_arch_beat(boolean, int, int, int, int, text), public.rec_arch_bad(text, boolean), public.rec_arch_kept(text, boolean) to service_role;

-- التنظيف في الدوام والجهاز متصل (10:40 و12:40 و2:40) بدل 4:25 فجرًا
do $$ begin if to_regprocedure('cron.alter_job(bigint,text,text,text,text,boolean)') is not null then perform cron.alter_job(jobid, schedule := '40 7,9,11 * * *') from cron.job where jobname = 'jaliyat-rec-audio'; end if; end $$;

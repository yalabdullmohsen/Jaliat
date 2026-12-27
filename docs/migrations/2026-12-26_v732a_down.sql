-- تراجع v732a: يعود الحفظ من المتصفح، ويتوقف برنامج الجهاز. ولا حذف لأي أصل بعد التراجع (where false) حتى يُقرر شرطه، وتبقى الإثباتات
drop function if exists public.rec_audio_state(), public.rec_audio_pair(text), public.rec_audio_unpair(), public.rec_audio_want(text), public.rec_arch_pair(text, text, text), public.rec_arch_auth(text), public.rec_arch_list(), public.rec_arch_saved(jsonb),
  public.rec_arch_bad(text, boolean), public.rec_arch_kept(text, boolean), public.rec_arch_item(text), public.rec_arch_proved(text, text), public.rec_arch_back(text, text), public.rec_arch_beat(boolean, int, int, int, int, text);
create or replace function public.rec_audio_list() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('path', o.name, 'etag', btrim(o.metadata->>'eTag', '"'), 'size', (o.metadata->>'size')::bigint, 'khatib', r.khatib, 'mosque', r.mosque,
      'day', to_char(coalesce(r.recorded_at, o.created_at) at time zone 'Asia/Kuwait', 'YYYY-MM-DD'), 'saved', a.path is not null, 'sha256', a.sha256, 'file', a.file) order by o.created_at), '[]')
    from storage.objects o left join lateral (select x.khatib, x.mosque, x.recorded_at from sermon_recs x where x.path = o.name limit 1) r on true
    left join private.audio_archive a on a.path = o.name and a.etag = btrim(o.metadata->>'eTag', '"') and a.bytes = (o.metadata->>'size')::bigint
   where o.bucket_id = 'requests' and o.name ~ '^portal/[a-z0-9-]{36}/[a-z0-9-]{36}\.(m4a|webm|ogg|aac|mp3|wav)$'); end $f$;
create or replace function public.rec_audio_saved(p jsonb) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin
  if not coalesce(public.is_owner(), false) then raise exception 'أرشيف الصوت لمدير النظام' using errcode = '42501'; end if;
  insert into private.audio_archive as a (path, etag, bytes, sha256, file, by_user)
  select distinct on (x.path) x.path, x.etag, x.size, lower(x.sha256), left(x.file, 300), auth.uid()
    from jsonb_to_recordset(p) x(path text, etag text, size bigint, sha256 text, file text)
    join storage.objects o on o.bucket_id = 'requests' and o.name = x.path and btrim(o.metadata->>'eTag', '"') = x.etag and (o.metadata->>'size')::bigint = x.size
   where x.path like 'portal/%' and x.sha256 ~* '^[0-9a-f]{64}$' and coalesce(x.file, '') <> ''
  on conflict (path) do update set etag = excluded.etag, bytes = excluded.bytes, sha256 = excluded.sha256, file = excluded.file, by_user = excluded.by_user, verified_at = now(),
    first_at = case when a.etag = excluded.etag then a.first_at else now() end;
  get diagnostics n = row_count; return n; end $f$;
create or replace function public.rec_audio_due(p_limit int default 100) returns table(path text) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select r.path from sermon_recs r join storage.objects o on o.bucket_id = 'requests' and o.name = r.path
    join private.audio_archive a on a.path = r.path and a.verified_at > now() - interval '24 hours' and a.etag = btrim(o.metadata->>'eTag', '"') and a.bytes = (o.metadata->>'size')::bigint
   where false and r.path like 'portal/%' and greatest(r.recorded_at, r.created_at, o.updated_at) < now() - interval '14 days' and r.status = 'done'
     and not coalesce(r.proof ? 'audio_gone', false) and not (coalesce(r.proof ? 'ref', false) and not coalesce(r.proof ? 'ref_dec', false))
   order by r.created_at limit least(greatest(p_limit, 1), 200) $f$;
drop function if exists private.audio_rows(), private.audio_save(jsonb, uuid), private.audio_void(text), private.audio_part(text, text);
do $$ begin if to_regprocedure('cron.alter_job(bigint,text,text,text,text,boolean)') is not null then perform cron.alter_job(jobid, schedule := '25 1 * * *') from cron.job where jobname = 'jaliyat-rec-audio'; end if; end $$;
drop table if exists private.audio_device, private.audio_want;

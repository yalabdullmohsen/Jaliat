-- تراجع v723a: يعود شرط 6 أشهر. لا يعيد ما حُذف؛ والجدول يبقى لأنه سجل إثبات
create or replace function public.rec_audio_due(p_limit int default 100) returns table(path text) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select r.path from sermon_recs r join storage.objects o on o.bucket_id = 'requests' and o.name = r.path
   where r.path like 'portal/%' and coalesce(r.recorded_at, r.created_at) < now() - interval '6 months' and r.created_at < now() - interval '6 months' and not coalesce(r.proof ? 'audio_gone', false) order by r.created_at limit least(greatest(p_limit, 1), 200) $f$;
create or replace function public.rec_audio_done(p_paths text[]) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin update sermon_recs r set proof = coalesce(r.proof, '{}') || jsonb_build_object('audio_gone', now()) where r.path = any(p_paths) and r.created_at < now() - interval '6 months' and not exists (select 1 from storage.objects o where o.bucket_id = 'requests' and o.name = r.path);
  get diagnostics n = row_count; return n; end $f$;
drop function if exists private.audio_archive_note(jsonb);

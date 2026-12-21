-- طُبّق على الإنتاج 22/12/2026 باسم: d09_edge_url_central (بتحويل النص الحي نفسه، النتيجة واحدة)
-- D-09: توحيد عنوان المشروع: بدل تضمينه في 6 دوال، تقرؤه private.edge_fn_url من app_secrets (المفتاح edge_base)، فيتغيّر العنوان في مكان واحد.
-- مختبر: tools/sql-tests/edge_url_local (يتحقق أن كل دالة تنتج العنوان نفسه قبل الاستبدال).
-- التراجع: .down.sql (يعيد النص الأصلي للدوال الست).
insert into public.app_secrets(k,v) values ('edge_base','https://nybuospfwbbtejvjivhd.supabase.co/functions/v1') on conflict (k) do nothing;
create or replace function private.edge_fn_url(slug text) returns text language sql stable security definer set search_path = pg_catalog, public as
$$ select rtrim((select v from public.app_secrets where k = 'edge_base'), '/') || '/' || slug $$;
revoke all on function private.edge_fn_url(text) from public, anon, authenticated;
CREATE OR REPLACE FUNCTION public.sermon_call(p jsonb)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'net'
AS $function$
  select net.http_post(url := private.edge_fn_url('sermon-transcribe'), body := p,
    headers := jsonb_build_object('Content-Type','application/json','x-hook',(select v from app_secrets where k = 'hook')), timeout_milliseconds := 150000) $function$;

CREATE OR REPLACE FUNCTION public.portal_notify(p_comm text, p_title text, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'net'
AS $function$
begin
  if not exists (select 1 from portal_push p join portal_accounts a on a.id = p.account_id where a.comm = p_comm and a.active) then return; end if;
  perform net.http_post(url := private.edge_fn_url('portal-push'),
    body := jsonb_build_object('comm', p_comm, 'title', p_title, 'body', p_body),
    headers := jsonb_build_object('Content-Type','application/json','x-hook',(select v from app_secrets where k = 'hook')));
end $function$;

CREATE OR REPLACE FUNCTION public.push_hook()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'net'
AS $function$
begin
  if new.tier = 'info' then return new; end if;
  if new.tier <> 'urgent' and exists (select 1 from public.notif_prefs where user_id = new.user_id and push_mode = 'urgent') then return new; end if;
  perform net.http_post(
    url := private.edge_fn_url('notify-push'),
    body := jsonb_build_object('id', new.id, 'user_id', new.user_id, 'kind', new.kind, 'title', new.title, 'body', new.body, 'link', new.link),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select v from public.app_secrets where k = 'hook')));
  return new;
end $function$;

CREATE OR REPLACE FUNCTION private.wq_att_tick(p_go boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r record; n_reg int := 0; n_dd int := 0; n_p int; meta jsonb; blk text[]; txt text; dups int;
begin
  if not pg_try_advisory_xact_lock(hashtext('wq_att_tick')) then return jsonb_build_object('busy', true); end if;
  for r in select split_part(o.name, '/', 1) d from storage.objects o where o.bucket_id = 'wq-att'
             and not exists (select 1 from private.wq_att_files f where f.path = o.name and f.purged_at is null and f.md5 = btrim(o.metadata ->> 'eTag', '"')) group by 1 limit 500 loop
    n_reg := n_reg + private.wq_att_register(r.d); end loop;
  -- القائمة تُنقّى بعد قراءة النص فقط، فلا يضيع ربط نص بملفه
  for r in select d.id, d.att_meta, d.att_text from public.watheqa_docs d where jsonb_typeof(d.att_meta) = 'array'
             and exists (select 1 from private.wq_att_files f, jsonb_array_elements(d.att_meta) a where f.doc_id = d.id and f.purged_at is null and f.dup_of is not null and a ->> 'path' = f.path) loop
    select coalesce(jsonb_agg(a order by o) filter (where not q.dup), '[]'), count(*) filter (where q.dup) into meta, dups
      from jsonb_array_elements(r.att_meta) with ordinality z(a, o)
      cross join lateral (select exists (select 1 from private.wq_att_files f where f.path = a ->> 'path' and f.purged_at is null and f.dup_of is not null) dup) q;
    txt := null;
    if coalesce(r.att_text, '') <> '' then
      blk := regexp_split_to_array(r.att_text, E'\n\n(?=«[^»\n]{1,200}»\n)');
      if array_length(blk, 1) = jsonb_array_length(r.att_meta) then
        select string_agg(b, E'\n\n' order by i) into txt from unnest(blk) with ordinality u(b, i)
          where not exists (select 1 from private.wq_att_files f where f.path = r.att_meta -> (i::int - 1) ->> 'path' and f.purged_at is null and f.dup_of is not null);
      else
        select string_agg(b, E'\n\n' order by i) into txt from (select b, min(i) i from unnest(blk) with ordinality u(b, i) group by b) g;
      end if;
    end if;
    update public.watheqa_docs set att_meta = meta, att_text = coalesce(txt, r.att_text) where id = r.id;
    n_dd := n_dd + dups;
  end loop;
  select count(*) into n_p from public.wq_att_purge_next(100);
  if n_p > 0 and p_go then
    perform net.http_post(url := private.edge_fn_url('wq-att-clean'), body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select v from public.app_secrets where k = 'wq_att_cron')), timeout_milliseconds := 60000);
  end if;
  return jsonb_build_object('registered', n_reg, 'dedup_files', n_dd, 'purge_due', n_p, 'mb', round(private.wq_att_used() / 1048576.0));
end $function$;

CREATE OR REPLACE FUNCTION private.rec_audio_tick()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare n int; begin select count(*) into n from public.rec_audio_due(100); if n > 0 then perform net.http_post(url := private.edge_fn_url('rec-audio-clean'), body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select v from public.app_secrets where k = 'wq_att_cron')), timeout_milliseconds := 60000); end if; return n; end $function$;

CREATE OR REPLACE FUNCTION private.portal_notify_circular(p_id uuid, p_dept text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'net'
AS $function$
declare x text;
begin
 if not exists (select 1 from public.decisions d where d.id=p_id and d.dept=p_dept and not coalesce(d.cancelled,false)
      and d.kind in ('تعميم','توجيه') and d.aud in ('portal','all')) then return; end if;
 if not exists (select 1 from public.portal_push s join public.portal_accounts a on a.id=s.account_id
       where s.dept=p_dept and a.dept=p_dept and a.active and a.role in ('منسق','نائب')) then return; end if;
 select v into x from public.app_secrets where k='hook';
 if nullif(x,'') is null then raise warning 'circular device push not configured'; return; end if;
 begin
  perform net.http_post(url := private.edge_fn_url('portal-push'),
    body := jsonb_build_object('mode','circular','circular_id',p_id),
    headers := jsonb_build_object('Content-Type','application/json','x-hook',x));
 exception when others then
  raise warning 'circular device push could not be queued';
 end;
end
$function$;

-- صلاحيات صريحة (الحالة الحية أصلًا: لا anon ولا authenticated)، لتثبيتها وتوافق اختبار anon-whitelist.
revoke all on function public.sermon_call(jsonb) from public, anon, authenticated;
revoke all on function public.portal_notify(text, text, text) from public, anon, authenticated;
revoke all on function public.push_hook() from public, anon, authenticated;

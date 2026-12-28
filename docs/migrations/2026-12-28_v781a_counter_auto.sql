-- v781a: حالات لجنة التعريف تُسحب من الخادم كل نصف ساعة بلا متصفح، ووقت آخر تحديث حقيقي لعدّاد «علمني الإسلام»
create or replace function private.ipc_pull() returns text language plpgsql security definer set search_path to 'pg_catalog' as $f$
declare v_slug text; v_sec text; v_req text; v_path text; v_t bigint; v_ids text; v_new text := ''; v_n int := 0;
begin
  select v into v_slug from private.ipc_config where k = 'slug';
  select v into v_req from private.ipc_config where k = 'pull_req';
  if coalesce(v_req, '') <> '' then   -- الدورة الثانية: قراءة رد الطلب السابق
    update public.ipc_deliveries d set ipc_status = r.x->>'status', assigned = coalesce((r.x->>'assigned')::boolean, false), checked_at = now()
      from net._http_response h, lateral jsonb_array_elements(case when h.status_code = 200 then h.content::jsonb->'results' else '[]'::jsonb end) r(x)
     where h.id = any (string_to_array(v_req, ',')::bigint[]) and d.slug = v_slug and r.x->>'event_id' = d.id::text and r.x->>'status' is not null;
    get diagnostics v_n = row_count;
    update private.ipc_config set v = '' where k = 'pull_req';
    return 'read ' || v_n;
  end if;
  select v into v_sec from private.ipc_config where k = 'secret';
  v_path := '/api/webhooks/seekers/' || v_slug || '/status'; v_t := floor(extract(epoch from now()))::bigint;
  for v_ids in select string_agg(id::text, ',') from (select id, (row_number() over (order by id) - 1) / 50 g from public.ipc_deliveries where slug = v_slug and http in (202, 409)) q group by g loop
    v_new := v_new || case when v_new = '' then '' else ',' end || net.http_get(url := 'https://ipcsystem.org' || v_path || '?event_ids=' || v_ids,
      headers := jsonb_build_object('X-NSM-Signature', 't=' || v_t || ',v1=' || encode(extensions.hmac(v_t || '.GET.' || v_path, v_sec, 'sha256'), 'hex')), timeout_milliseconds := 30000);
  end loop;
  insert into private.ipc_config(k, v) select 'pull_req', v_new where not exists (select 1 from private.ipc_config where k = 'pull_req');
  update private.ipc_config set v = v_new where k = 'pull_req';
  return 'ask ' || v_new;
end $f$;
revoke all on function private.ipc_pull() from public, anon, authenticated;
select cron.schedule('ipc-pull', '2,4,32,34 * * * *', 'select private.ipc_pull()');
do $p$
declare d text := pg_get_functiondef('public.counter_rows()'::regprocedure); a text := '||(select j from pr) $function$';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'counter_rows: الموضع غير متوقع'; end if;
  execute replace(d, a, '||(select j from pr)||(select jsonb_build_array(jsonb_build_object(''group'',''meta'',''label'',max(updated_at),''n'',0,''ord'',0)) from d) $function$');
end $p$;

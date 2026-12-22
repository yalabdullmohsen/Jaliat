-- مهلة نداء notify-push من 5 ثوانٍ (الافتراضي) إلى 20: الدالة تكمل بنجاح في 3.5–8.3 ث فكانت تُسجَّل مهلة منتهية كاذبة. لا تغيير في المنطق.
create or replace function public.push_hook() returns trigger language plpgsql security definer set search_path to 'public', 'net' as $function$
begin
  if new.tier = 'info' then return new; end if;
  if new.tier <> 'urgent' and exists (select 1 from public.notif_prefs where user_id = new.user_id and push_mode = 'urgent') then return new; end if;
  perform net.http_post(
    url := private.edge_fn_url('notify-push'),
    body := jsonb_build_object('id', new.id, 'user_id', new.user_id, 'kind', new.kind, 'title', new.title, 'body', new.body, 'link', new.link),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select v from public.app_secrets where k = 'hook')),
    timeout_milliseconds := 20000);
  return new;
end $function$;

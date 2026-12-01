-- مستلمو إشعار permit_missing: المصدِرون الثلاثة فقط (قرار يوسف 2026-12-01).
-- القائمة في settings.permit_notify_users = {"ids":[...]} وتُعدَّل بلا كود.
-- إن غاب المفتاح يُرجع إلى قاعدة canPermit السابقة. canPermit() في الواجهة لم تتغيّر.
insert into settings(key, value) values ('permit_notify_users', '{"ids":["d9633e3f-90f6-4b31-8ea9-3cece14e2583","c5a7e48a-fa02-4ef2-a350-2434a78de69b","522438db-f174-434e-8397-1fea4316b459"]}'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();

create or replace function public.permit_notify_recipients() returns setof uuid language sql stable security definer set search_path = public as $$
  select p.id from profiles p
  where p.active and case
    when exists (select 1 from settings where key = 'permit_notify_users')
      then p.id::text in (select jsonb_array_elements_text(coalesce((select value->'ids' from settings where key = 'permit_notify_users'), '[]'::jsonb)))
    else (p.role = 'admin' or coalesce(p.can_permit, false)) end
$$;
revoke all on function public.permit_notify_recipients() from public, anon, authenticated;

create or replace function public.permit_check_act(p_id text) returns void language plpgsql security definer set search_path = public as $$
declare a jsonb; ep date := permit_epoch_day(); ad date; miss text[]; h text; u record; nm text;
begin
  if ep is null then return; end if;
  select data into a from acts where id = p_id; if not found then return; end if;
  if btrim(coalesce(a->>'doc', '')) = '' or coalesce(a->>'status', '') in ('ملغى', 'مكتمل') then return; end if;
  if coalesce(a->>'end', '') ~ '^\d{4}-\d{2}-\d{2}' and left(a->>'end', 10)::date < current_date then return; end if;
  if exists (select 1 from permits p where p.act_id = p_id and not coalesce(p.revoked, false)) or exists (select 1 from settings where key = 'pdone:' || p_id) then return; end if;
  ad := permit_appr_date(a->>'doc'); if ad is null or ad < ep then return; end if;
  miss := permit_missing(a);
  if cardinality(miss) = 0 then delete from permit_miss_log where act_id = p_id; return; end if;
  h := md5(array_to_string(miss, '|'));
  if exists (select 1 from permit_miss_log l where l.act_id = p_id and l.miss_hash = h) then return; end if;
  insert into permit_miss_log(act_id, miss_hash, at) values (p_id, h, now()) on conflict (act_id) do update set miss_hash = excluded.miss_hash, at = now();
  nm := coalesce(nullif(btrim(a->>'lect'), ''), nullif(btrim(a->>'title'), ''), 'نشاط رقم ' || coalesce(a->>'n', ''));
  for u in select id from permit_notify_recipients() as id loop
    perform notify(u.id, 'permit_missing', 'موافقة تحتاج تصريحًا وبياناتها ناقصة: ' || nm,
      'ناقص: ' || array_to_string(miss, '، ') || ' — اضغط لفتح النشاط وإكماله', '#act:' || p_id);
  end loop;
end $$;
revoke all on function public.permit_check_act(text) from anon, authenticated;

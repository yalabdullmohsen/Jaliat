-- استرجاع: المستلمون حسب قاعدة canPermit (role=admin أو can_permit).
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
  for u in select id from profiles where active and (role = 'admin' or coalesce(can_permit, false)) loop
    perform notify(u.id, 'permit_missing', 'موافقة تحتاج تصريحًا وبياناتها ناقصة: ' || nm,
      'ناقص: ' || array_to_string(miss, '، ') || ' — اضغط لفتح النشاط وإكماله', '#act:' || p_id);
  end loop;
end $$;
revoke all on function public.permit_check_act(text) from anon, authenticated;
drop function if exists public.permit_notify_recipients();
delete from settings where key = 'permit_notify_users';

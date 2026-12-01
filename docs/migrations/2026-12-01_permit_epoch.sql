-- JL-PERMIT-EPOCH: تصفير حالات التصاريح من لحظة التنفيذ دون حذف أي تصريح صادر،
-- وإشعار فوري لمن يملك إصدار التصاريح عند وصول موافقة تحتاج تصريحًا وبياناتها ناقصة.
-- من يملك الإصدار = نفس قاعدة الواجهة canPermit(): profiles.active و (role = 'admin' أو can_permit).

-- 1) بداية الاحتساب (لا تُستبدل إن وُجدت)
insert into public.settings(key, value, updated_at)
values ('permit_epoch', jsonb_build_object('since', to_char(now() at time zone 'Asia/Kuwait', 'YYYY-MM-DD"T"HH24:MI:SS"+03:00"')), now())
on conflict (key) do nothing;

-- 2) سجل منع التكرار: نشاط + بصمة الحقول الناقصة (لا يقرؤه العميل)
create table if not exists public.permit_miss_log(act_id text primary key, miss_hash text not null, at timestamptz not null default now());
alter table public.permit_miss_log enable row level security;
revoke all on public.permit_miss_log from anon, authenticated;

create or replace function public.permit_epoch_day() returns date language sql stable security definer set search_path = public as $$
  select ((value->>'since')::timestamptz at time zone 'Asia/Kuwait')::date from settings where key = 'permit_epoch' $$;

-- رقم الكتاب بصيغة مقارنة واحدة (مثل wqKeyNo في الواجهة)
create or replace function public.permit_doc_key(t text) returns text language sql immutable as $$
  select string_agg(x, '-' order by x collate "C") from unnest(string_to_array(coalesce(t, ''), '-')) x where x <> '' $$;

create or replace function public.permit_wq_date(t text) returns date language sql immutable as $$
  select case when t ~ '\d{2}/\d{2}/\d{4}' then to_date(substring(t from '\d{2}/\d{2}/\d{4}'), 'DD/MM/YYYY') end $$;

-- تاريخ الموافقة لرقم كتاب: سجل الموافقات (refs.docs) ثم وثيقة (وارد بموافقة، أو رد موافقة على صادر)
create or replace function public.permit_appr_date(doc text) returns date language plpgsql stable security definer set search_path = public as $$
declare k text := permit_doc_key(doc); d date;
begin
  if k is null then return null; end if;
  select case when coalesce(e->>'date', '') ~ '^\d{4}-\d{2}-\d{2}' then left(e->>'date', 10)::date
              when coalesce(e->>'start', '') ~ '^\d{4}-\d{2}-\d{2}' then left(e->>'start', 10)::date end
    into d from refs, jsonb_array_elements(refs.data->'list') e where refs.id = 'docs' and permit_doc_key(e->>'no') = k limit 1;
  if found then return d; end if;
  select max(x) into d from (
    select permit_wq_date(w.doc_date) x from watheqa_docs w where permit_doc_key(w.no) = k and w.approval and coalesce(w.dir, 'in') <> 'out'
    union all
    select permit_wq_date(r.doc_date) from watheqa_docs w join watheqa_docs r on r.parent = w.id and r.approval where permit_doc_key(w.no) = k) q;
  return d;
end $$;

-- الحقول الناقصة لإصدار التصريح: الشيخ، المسجد، التاريخ، الأيام، الوقت، المنسق، رقم المنسق
create or replace function public.permit_missing(a jsonb) returns text[] language plpgsql stable security definer set search_path = public as $$
declare m text[] := '{}'; cm text := btrim(coalesce(a->>'comm', '')); co jsonb;
begin
  if btrim(coalesce(a->>'lect', '')) = '' then m := array_append(m, 'اسم الشيخ'::text); end if;
  if btrim(coalesce(a->>'mosque', '')) = '' then m := array_append(m, 'المسجد'::text); end if;
  if btrim(coalesce(a->>'start', '')) = '' then m := array_append(m, 'التاريخ'::text); end if;
  if coalesce(a->>'daily', '') not in ('true', '1') and (case jsonb_typeof(a->'days') when 'array' then jsonb_array_length(a->'days') = 0 else btrim(coalesce(a->>'days', '')) = '' end) then m := array_append(m, 'الأيام'::text); end if;
  if btrim(coalesce(a->>'time', '')) = '' then m := array_append(m, 'الوقت'::text); end if;
  select coalesce(jsonb_agg(c), '[]') into co from refs, jsonb_array_elements(refs.data->'list') c
   where refs.id = 'coords' and cm <> '' and coalesce(c->>'status', '') <> 'سابق'
     and (c->>'comm' = cm or c->>'comm' in (select g->>'name' from refs r2, jsonb_array_elements(r2.data->'list') g where r2.id = 'comms' and g->>'group' = cm));
  if jsonb_array_length(co) = 0 then m := array_append(m, 'المنسق'::text);
  elsif not exists (select 1 from jsonb_array_elements(co) c where length(regexp_replace(coalesce(c->>'phone', ''), '\D', '', 'g')) >= 8) then m := array_append(m, 'رقم هاتف المنسق'::text); end if;
  return m;
end $$;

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

create or replace function public.ev_permit_miss_acts() returns trigger language plpgsql security definer set search_path = public as $$
begin perform permit_check_act(new.id); return null; end $$;
drop trigger if exists acts_permit_miss on public.acts;
create trigger acts_permit_miss after insert or update of data on public.acts for each row execute function public.ev_permit_miss_acts();

create or replace function public.ev_permit_miss_wq() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; ks text[];
begin
  if not coalesce(new.approval, false) or (tg_op = 'UPDATE' and coalesce(old.approval, false)) then return null; end if;
  ks := array_remove(array[permit_doc_key(new.no), (select permit_doc_key(p.no) from watheqa_docs p where p.id = new.parent)], null);
  for r in select id from acts where permit_doc_key(data->>'doc') = any(ks) loop perform permit_check_act(r.id); end loop;
  return null;
end $$;
drop trigger if exists watheqa_docs_permit_miss on public.watheqa_docs;
create trigger watheqa_docs_permit_miss after insert or update of approval on public.watheqa_docs for each row execute function public.ev_permit_miss_wq();
revoke all on function public.permit_missing(jsonb), public.permit_appr_date(text), public.permit_epoch_day(), public.ev_permit_miss_acts(), public.ev_permit_miss_wq() from anon;

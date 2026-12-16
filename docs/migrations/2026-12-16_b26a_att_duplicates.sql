-- مطبّق على الإنتاج 16/12/2026 (التعريفات فقط). التنظيف الفعلي select private.wq_att_tick(); لم يُشغَّل: ينتظر موافقة يوسف. لا جدولة cron.

-- B26a (16/12/2026، بطلب يوسف «حل مشكلة التخزين»): حذف النسخ المكررة فقط من مرفقات وثيقة مع بقاء نسخة مطابقة من كل ملف، ومنع تكرارها، وحد للمساحة.
-- لا حذف لآخر نسخة من أي ملف. القاعدة تختار، ودالة wq-att-clean تحذف عبر Storage API، ثم تؤكد القاعدة الغياب.
create table if not exists private.wq_att_files(
  id bigint generated always as identity primary key,
  path text not null, doc_id text not null, name text, type text, size bigint, md5 text not null, origin_ref text, dup_of text,
  first_seen timestamptz not null default now(), text_at timestamptz, extracted_at timestamptz,
  origin_verified_at timestamptz, verify_next timestamptz not null default now(), verify_note text,
  keep boolean not null default false, purged_at timestamptz, purge_reason text);
create unique index if not exists wq_att_files_live on private.wq_att_files(path) where purged_at is null;
create index if not exists wq_att_files_doc on private.wq_att_files(doc_id);
alter table private.wq_att_files enable row level security;
revoke all on private.wq_att_files from public, anon, authenticated;
create table if not exists private.bk_b26_att_20261216 as select id, att_meta, att_text, now() as at from public.watheqa_docs where jsonb_array_length(coalesce(att_meta, '[]')) > 0;
alter table private.bk_b26_att_20261216 enable row level security;
revoke all on private.bk_b26_att_20261216 from public, anon, authenticated;

create or replace function private.wq_att_cfg() returns jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  select '{"max_wq_mb": 600}'::jsonb || coalesce((select value from public.settings where key = 'wq_att_store'), '{}'::jsonb) $$;
create or replace function private.wq_att_used() returns bigint language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint from storage.objects where bucket_id = 'wq-att' $$;

create or replace function private.wq_att_register(p_doc text) returns int language plpgsql security definer set search_path = pg_catalog, public as $$
declare n int;
begin
  update private.wq_att_files f set purged_at = now(), purge_reason = 'replaced'
    from storage.objects o where f.doc_id = p_doc and f.purged_at is null and o.bucket_id = 'wq-att' and o.name = f.path and btrim(o.metadata ->> 'eTag', '"') is distinct from f.md5;
  insert into private.wq_att_files(path, doc_id, name, type, size, md5)
    select o.name, p_doc, m.a ->> 'name', o.metadata ->> 'mimetype', (o.metadata ->> 'size')::bigint, btrim(o.metadata ->> 'eTag', '"')
      from storage.objects o
      left join lateral (select a from public.watheqa_docs d, jsonb_array_elements(case when jsonb_typeof(d.att_meta) = 'array' then d.att_meta else '[]' end) a where d.id = p_doc and a ->> 'path' = o.name limit 1) m on true
     where o.bucket_id = 'wq-att' and split_part(o.name, '/', 1) = p_doc and o.metadata ->> 'eTag' is not null
    on conflict (path) where purged_at is null do nothing;
  get diagnostics n = row_count;
  update private.wq_att_files f set dup_of = k.keeper
    from (select id, first_value(path) over w keeper, row_number() over w rn from private.wq_att_files
           where doc_id = p_doc and purged_at is null and md5 ~ '^[0-9a-f]{32}$'
          window w as (partition by md5, size order by (name is null), length(path), path)) k
   where k.id = f.id and k.rn > 1 and f.dup_of is null;
  return n;
end $$;

-- المزامنة لا تعيد قائمة مرفقات قديمة فوق نص محفوظ
create or replace function public.wq_att_guard() returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if coalesce(old.att_text, '') <> '' and new.att_meta is distinct from old.att_meta and coalesce(new.att_text, '') = ''
     and coalesce(current_setting('wq.att_refetch', true), '') <> 'on' then
    if exists (select 1 from jsonb_array_elements(case when jsonb_typeof(new.att_meta) = 'array' then new.att_meta else '[]' end) a
                where not exists (select 1 from private.wq_att_files f where f.doc_id = old.id and f.size = (a ->> 'size')::bigint)
                  and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(old.att_meta) = 'array' then old.att_meta else '[]' end) b where b ->> 'size' = a ->> 'size')) then
      update public.wq_att_queue set state = 'unchecked', attempts = 0, next_at = now(), updated_at = now() where doc_id = old.id and state = 'complete';
    end if;
    new.att_meta := old.att_meta; new.att_text := old.att_text;
  end if;
  return new;
end $$;
drop trigger if exists wq_att_guard on public.watheqa_docs;
create trigger wq_att_guard before update of att_meta, att_text on public.watheqa_docs for each row execute function public.wq_att_guard();

-- الطابور: ما يخص الجاليات فقط، ويتوقف ذاتيًا عند حد المساحة
do $do$ declare s text; a text;
begin
  s := pg_get_functiondef('public.wq_att_claim(integer)'::regprocedure);
  a := '  return query'; if position(a in s) = 0 then raise exception 'c1'; end if;
  s := replace(s, a, $q$  if private.wq_att_used() > (private.wq_att_cfg() ->> 'max_wq_mb')::bigint * 1000000 then return; end if;
$q$ || a);
  a := 'from public.wq_att_queue q
     where'; if position(a in s) = 0 then raise exception 'c2'; end if;
  s := replace(s, a, 'from public.wq_att_queue q join public.watheqa_docs d on d.id = q.doc_id
     where public.wq_is_jaliyat(d.subj, d.body) and');
  a := 'for update skip locked'; if position(a in s) = 0 then raise exception 'c3'; end if;
  s := replace(s, a, 'for update of q skip locked'); execute s;
  s := pg_get_functiondef('public.wq_att_report(text,text,jsonb,text)'::regprocedure);
  a := '    update public.watheqa_docs set att_meta = meta, att_text = null where id = p_doc;'; if position(a in s) = 0 then raise exception 'r1'; end if;
  s := replace(s, a, $q$    perform set_config('wq.att_refetch', 'on', true);
    perform private.wq_att_register(p_doc);
    select coalesce(jsonb_agg(m order by o), '[]') into meta from jsonb_array_elements(meta) with ordinality z(m, o)
      where not exists (select 1 from private.wq_att_files x where x.path = m ->> 'path' and x.purged_at is null and x.dup_of is not null);
    ok := jsonb_array_length(meta);
    update public.watheqa_docs set att_meta = meta, att_text = case when coalesce(att_text, '') <> '' and not exists (select 1 from private.wq_att_files x where x.doc_id = p_doc and x.purged_at is null and x.dup_of is null
        and not exists (select 1 from private.wq_att_files y where y.doc_id = p_doc and y.md5 = x.md5 and y.first_seen < now())) then att_text end where id = p_doc;
    perform set_config('wq.att_refetch', '', true);$q$); execute s;
end $do$;

create or replace function public.wq_att_purge_next(p_limit integer default 100) returns table(path text, reason text) language sql stable security definer set search_path = pg_catalog, public as $$
  select l.path, 'dup' from private.wq_att_files l join storage.objects o on o.bucket_id = 'wq-att' and o.name = l.path left join public.watheqa_docs d on d.id = l.doc_id
   where l.purged_at is null and not l.keep and l.dup_of is not null and btrim(o.metadata ->> 'eTag', '"') = l.md5 and (o.metadata ->> 'size')::bigint = l.size
     and exists (select 1 from private.wq_att_files k join storage.objects ko on ko.bucket_id = 'wq-att' and ko.name = k.path
               where k.path = l.dup_of and k.path <> l.path and k.purged_at is null and k.dup_of is null and k.md5 = l.md5 and k.size = l.size and btrim(ko.metadata ->> 'eTag', '"') = l.md5 and (ko.metadata ->> 'size')::bigint = l.size)
     and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(d.att_meta) = 'array' then d.att_meta else '[]' end) a where a ->> 'path' = l.path)
   order by l.size desc limit least(greatest(coalesce(p_limit, 100), 1), 200) $$;
create or replace function public.wq_att_purge_done(p_paths text[]) returns int language plpgsql security definer set search_path = pg_catalog, public as $$
declare n int;
begin
  update private.wq_att_files f set purged_at = now(), purge_reason = 'dup'
   where f.path = any(p_paths) and f.purged_at is null and f.dup_of is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'wq-att' and o.name = f.path);
  get diagnostics n = row_count; return n;
end $$;

create or replace function private.wq_att_tick(p_go boolean default true) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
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
    perform net.http_post(url := 'https://nybuospfwbbtejvjivhd.supabase.co/functions/v1/wq-att-clean', body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select v from public.app_secrets where k = 'wq_att_cron')), timeout_milliseconds := 60000);
  end if;
  return jsonb_build_object('registered', n_reg, 'dedup_files', n_dd, 'purge_due', n_p, 'mb', round(private.wq_att_used() / 1048576.0));
end $$;

revoke all on function public.wq_att_guard(), public.wq_att_purge_next(integer), public.wq_att_purge_done(text[]) from public, anon, authenticated;
grant execute on function public.wq_att_purge_next(integer), public.wq_att_purge_done(text[]) to service_role;
revoke all on function private.wq_att_cfg(), private.wq_att_register(text), private.wq_att_used(), private.wq_att_tick(boolean) from public, anon, authenticated;
insert into public.app_secrets(k, v) values ('wq_att_cron', encode(extensions.gen_random_bytes(32), 'hex')) on conflict (k) do nothing;



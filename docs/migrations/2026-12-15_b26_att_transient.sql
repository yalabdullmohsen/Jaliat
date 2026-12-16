-- الحالة: جاهز ومختبر محليًا، غير مطبّق بعد على الإنتاج (ينتظر تأكيد يوسف في Supabase). حدّث هذا السطر بعد التطبيق.
-- 16/12/2026: طُبّق منه جزء المكرر فقط في 2026-12-16_b26a_att_duplicates.sql. قبل تطبيق الباقي: wq_set_att_text هنا تُسقط شرط dept_ok(dept) المضاف في v377، فأعده، وwq_att_tick صار بمعامل p_go.
-- B26 (قرار يوسف 15/12/2026): مرفقات وثيقة تُعالَج مؤقتًا ولا تُخزَّن نسخة دائمة منها في إنجاز.
-- الدورة: سحب ← قراءة النص (في متصفح الموظف، بلا خدمة خارجية) ← استخراج منظم (wqx_fields) ← تحقق ← حذف النسخة المؤقتة.
-- حذف آخر نسخة من ملف مشروط كله: نص محفوظ غير مقصوص + استخراج تم + مطابقة MD5 مع الأصل في وثيقة + نسخة خارجية ناجحة بعد حفظ النص + مهلة.
-- النسخ المكررة (المرفق نفسه نُزّل مرتين: inline=true وinline=false) تُحذف مع بقاء نسخة مطابقة.
-- القاعدة لا تحذف أي ملف بنفسها: تختار، ودالة wq-att-clean تحذف عبر Storage API، ثم تؤكد القاعدة الغياب.

-- ===== 1) السجل: لكل ملف معرّف الكتاب ومرجعه وبصمته وتواريخ معالجته =====
create table if not exists private.wq_att_files(
  id bigint generated always as identity primary key,
  path text not null, doc_id text not null, name text, type text, size bigint, md5 text not null,
  origin_ref text,                        -- رقم المرفق في وثيقة (من الجسر 3.1)
  dup_of text,                            -- نسخة مطابقة لملف آخر في الكتاب نفسه
  first_seen timestamptz not null default now(), text_at timestamptz, extracted_at timestamptz,
  origin_verified_at timestamptz, verify_next timestamptz not null default now(), verify_note text,
  keep boolean not null default false,    -- احتفاظ بقرار صريح (متطلب نظامي)
  purged_at timestamptz, purge_reason text);
create unique index if not exists wq_att_files_live on private.wq_att_files(path) where purged_at is null;
create index if not exists wq_att_files_doc on private.wq_att_files(doc_id);
alter table private.wq_att_files enable row level security;
revoke all on private.wq_att_files from public, anon, authenticated;

create table if not exists private.bk_b26_att_20261215 as select id, att_meta, att_text, now() as at from public.watheqa_docs where jsonb_array_length(coalesce(att_meta, '[]')) > 0;
alter table private.bk_b26_att_20261215 enable row level security;
revoke all on private.bk_b26_att_20261215 from public, anon, authenticated;

create or replace function private.wq_att_cfg() returns jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  select '{"max_wq_mb": 600, "grace_h": 24, "purge_originals": true, "need_backup": true}'::jsonb
         || coalesce((select value from public.settings where key = 'wq_att_store'), '{}'::jsonb) $$;

-- ===== 2) تسجيل ملفات كتاب وكشف المكرر (MD5 والحجم معًا داخل الكتاب نفسه فقط) =====
create or replace function private.wq_att_register(p_doc text) returns int language plpgsql security definer set search_path = pg_catalog, public as $$
declare n int;
begin
  -- ملف أُعيد رفعه بمحتوى مختلف على المسار نفسه: السجل القديم يُغلق ويُفتح جديد
  update private.wq_att_files f set purged_at = now(), purge_reason = 'replaced'
    from storage.objects o where f.doc_id = p_doc and f.purged_at is null and o.bucket_id = 'wq-att' and o.name = f.path and btrim(o.metadata ->> 'eTag', '"') is distinct from f.md5;
  insert into private.wq_att_files(path, doc_id, name, type, size, md5)
    select o.name, p_doc, m.a ->> 'name', o.metadata ->> 'mimetype', (o.metadata ->> 'size')::bigint, btrim(o.metadata ->> 'eTag', '"')
      from storage.objects o
      left join lateral (select a from public.watheqa_docs d, jsonb_array_elements(case when jsonb_typeof(d.att_meta) = 'array' then d.att_meta else '[]' end) a where d.id = p_doc and a ->> 'path' = o.name limit 1) m on true
     where o.bucket_id = 'wq-att' and o.name like p_doc || '/%' and o.metadata ->> 'eTag' is not null
    on conflict (path) where purged_at is null do nothing;
  get diagnostics n = row_count;
  -- المكرر: الأصل = ملف مذكور في att_meta أولًا، ثم أصغر رقم. بصمة MD5 كاملة فقط (لا رفع مجزّأ)
  update private.wq_att_files f set dup_of = k.keeper
    from (select id, first_value(path) over w keeper, row_number() over w rn from private.wq_att_files
           where doc_id = p_doc and purged_at is null and md5 ~ '^[0-9a-f]{32}$'
          window w as (partition by md5, size order by (name is null), length(path), path)) k
   where k.id = f.id and k.rn > 1 and f.dup_of is null;
  return n;
end $$;

-- ===== 3) حارس: المزامنة لا تمسح نص مرفقات محفوظًا (كانت لقطة قديمة في wqx_versions تعيد att_meta وتصفّر att_text) =====
create or replace function public.wq_att_guard() returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if coalesce(old.att_text, '') <> '' and new.att_meta is distinct from old.att_meta and coalesce(new.att_text, '') = ''
     and coalesce(current_setting('wq.att_refetch', true), '') <> 'on' then
    -- حجم جديد غير معروف = مرفق جديد فعلًا: يعود الكتاب لطابور السحب ويبقى النص الحالي حتى يصل الجديد
    if exists (select 1 from jsonb_array_elements(case when jsonb_typeof(new.att_meta) = 'array' then new.att_meta else '[]' end) a
                where not exists (select 1 from private.wq_att_files f where f.doc_id = old.id and f.size = (a ->> 'size')::bigint)
                  and not exists (select 1 from jsonb_array_elements(old.att_meta) b where b ->> 'size' = a ->> 'size')) then
      update public.wq_att_queue set state = 'unchecked', attempts = 0, next_at = now(), updated_at = now() where doc_id = old.id and state = 'complete';
    end if;
    new.att_meta := old.att_meta; new.att_text := old.att_text;
  end if;
  return new;
end $$;
revoke all on function public.wq_att_guard() from public, anon, authenticated;
drop trigger if exists wq_att_guard on public.watheqa_docs;
create trigger wq_att_guard before update of att_meta, att_text on public.watheqa_docs for each row execute function public.wq_att_guard();

-- ===== 4) الاستخراج المنظم بعد وصول نص المرفق (كان يجري قبله فلا تصل بيانات المرفق إلى الحقول) =====
-- لا يغيّر النتيجة (موافقة/رفض) ولا الثقة ولا يطلق أحداثًا؛ ولا يقبل «تاريخ انتهاء» مصدره المرفق (قد يكون انتهاء بطاقة أو جواز).
create or replace function private.wqx_refresh_att(p_doc text) returns boolean language plpgsql security definer set search_path = pg_catalog, public as $$
declare d public.watheqa_docs; x public.wqx_extract; fl jsonb;
begin
  select * into d from public.watheqa_docs where id = p_doc;
  if d.id is null or coalesce(d.att_text, '') = '' then return false; end if;
  select * into x from public.wqx_extract where doc_id = p_doc order by ver desc limit 1 for update;
  if x.doc_id is null then return false; end if;
  fl := public.wqx_fields(d.subj, d.body, d.actions, d.att_text, d.doc_date);
  if fl -> 'expires' ->> 'src' = 'att' or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(fl -> 'expires' -> 'from') = 'array' then fl -> 'expires' -> 'from' else '[]' end) e where e ->> 'src' = 'att') then
    fl := fl - 'expires'; end if;
  fl := x.fields || fl || (select coalesce(jsonb_object_agg(k, x.fields -> k), '{}') from unnest(array['letter_no', 'letter_date', 'entity', 'rules']) k where x.fields ? k);
  update public.wqx_extract set fields = fl where doc_id = x.doc_id and ver = x.ver and fields is distinct from fl;
  update private.wq_att_files set text_at = coalesce(text_at, now()), extracted_at = now() where doc_id = p_doc and purged_at is null;
  return true;
end $$;

create or replace function public.wq_set_att_text(p_id text, p_text text) returns boolean language plpgsql security definer set search_path = pg_catalog, public as $$
declare ok boolean;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then return false; end if;
  update public.watheqa_docs set att_text = left(coalesce(p_text, ''), 60000) where id = p_id and att_meta is not null;
  ok := found;
  if ok then
    begin perform private.wq_att_register(p_id); perform private.wqx_refresh_att(p_id);
    exception when others then raise warning 'wqx_refresh_att %: %', p_id, sqlstate; end;   -- يعيدها المعالج الدوري
  end if;
  return ok;
end $$;

-- ===== 5) طابور السحب: ذو الصلة فقط، ويتوقف ذاتيًا عند حد المساحة =====
create or replace function private.wq_att_used() returns bigint language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint from storage.objects where bucket_id = 'wq-att' $$;

create or replace function public.wq_att_claim(p_limit integer default 5) returns table(doc_id text) language plpgsql security definer set search_path = pg_catalog, public as $$
#variable_conflict use_column
declare me uuid := auth.uid(); dp text := public.cur_dept();
begin
  if me is null or public.my_role() not in ('admin', 'editor') or not public.dept_ok(dp) then raise exception 'forbidden' using errcode = '42501'; end if;
  if private.wq_att_used() > (private.wq_att_cfg() ->> 'max_wq_mb')::bigint * 1000000 then return; end if;   -- B26: يكمل تلقائيًا بعد التنظيف
  return query
  with pick as (
    select q.doc_id from public.wq_att_queue q join public.watheqa_docs d on d.id = q.doc_id
     where q.dept = dp and q.state in ('unchecked', 'temp_failed', 'in_progress') and q.next_at <= now()
       and (q.state <> 'in_progress' or q.lease_until < now())
       and public.wq_is_jaliyat(d.subj, d.body)   -- ما لا يخص الجاليات مخفي عن الموظفين ولا تُسحب مرفقاته
     order by q.priority desc, q.doc_id desc limit least(greatest(coalesce(p_limit, 5), 1), 10)
     for update of q skip locked)
  update public.wq_att_queue q set state = 'in_progress', lease_until = now() + interval '10 minutes', leased_by = me, updated_at = now()
    from pick where q.doc_id = pick.doc_id returning q.doc_id;
end $$;

create or replace function public.wq_att_report(p_doc text, p_outcome text, p_files jsonb default '[]'::jsonb, p_error_code text default null::text)
 returns text language plpgsql security definer set search_path = pg_catalog, public as $$
declare me uuid := auth.uid(); q public.wq_att_queue; f jsonb; ok int := 0; bad int := 0; meta jsonb := '[]'; sz bigint; same boolean;
begin
  if me is null or public.my_role() not in ('admin', 'editor') then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into q from public.wq_att_queue where doc_id = p_doc for update;
  if not found or not public.dept_ok(q.dept) or q.dept <> public.cur_dept() then raise exception 'forbidden' using errcode = '42501'; end if;
  if q.state <> 'in_progress' or q.leased_by is distinct from me then return 'not_leased'; end if;
  if p_outcome = 'complete' then
    for f in select * from jsonb_array_elements(coalesce(p_files, '[]')) loop
      select (o.metadata->>'size')::bigint into sz from storage.objects o where o.bucket_id = 'wq-att' and o.name = f->>'path';
      if f->>'path' ~ ('^' || p_doc || '/\d{1,2}\.[a-z0-9]{2,5}$') and sz is not null and sz = (f->>'size')::bigint then
        ok := ok + 1; meta := meta || jsonb_build_array(jsonb_build_object('path', f->>'path', 'name', left(coalesce(f->>'name', ''), 200), 'type', left(coalesce(f->>'type', ''), 80), 'size', sz));
      else bad := bad + 1; end if;
    end loop;
    if ok = 0 or bad > 0 then p_outcome := 'temp_fail'; p_error_code := 'file_verify'; end if;
  end if;
  if p_outcome = 'complete' then
    perform set_config('wq.att_refetch', 'on', true);
    perform private.wq_att_register(p_doc);
    update private.wq_att_files x set name = coalesce(x.name, left(a ->> 'name', 200)),
        origin_ref = coalesce(case when a ->> 'ref' ~ '^\d{1,12}$' then a ->> 'ref' end, x.origin_ref),
        -- الجسر 3.1 يحسب MD5 من البايتات التي نزّلها من وثيقة: تطابقها مع المخزّن = الأصل موجود وقابل للاسترجاع
        origin_verified_at = case when lower(a ->> 'md5') = x.md5 then now() else x.origin_verified_at end
      from jsonb_array_elements(p_files) a where x.path = a ->> 'path' and x.doc_id = p_doc and x.purged_at is null;
    -- المكرر لا يدخل قائمة المرفقات فلا يُقرأ نصه مرتين
    select coalesce(jsonb_agg(m order by o), '[]') into meta from jsonb_array_elements(meta) with ordinality z(m, o)
      where not exists (select 1 from private.wq_att_files x where x.path = m ->> 'path' and x.purged_at is null and x.dup_of is not null);
    -- إعادة سحب لملفات قُرئت من قبل بالبصمة نفسها: النص المحفوظ يبقى
    select coalesce(d.att_text, '') <> '' and not exists (select 1 from private.wq_att_files x where x.doc_id = p_doc and x.purged_at is null and x.dup_of is null
             and not exists (select 1 from private.wq_att_files y where y.doc_id = p_doc and y.md5 = x.md5 and y.text_at is not null))
      into same from public.watheqa_docs d where d.id = p_doc;
    update public.watheqa_docs set att_meta = meta, att_text = case when same then att_text end where id = p_doc;
    if same then perform private.wqx_refresh_att(p_doc); end if;
    perform set_config('wq.att_refetch', '', true);
    update public.wq_att_queue set state = 'complete', files_ok = jsonb_array_length(meta), lease_until = null, last_error = null, updated_at = now() where doc_id = p_doc;
  elsif p_outcome = 'none_verified' then
    update public.watheqa_docs set att_meta = '[]' where id = p_doc and att_meta is null;
    update public.wq_att_queue set state = 'none_verified', lease_until = null, last_error = null, updated_at = now() where doc_id = p_doc;
  elsif p_outcome in ('temp_fail', 'no_access') then
    update public.wq_att_queue set
      state = case when p_outcome = 'no_access' or attempts + 1 >= 6 then 'needs_review' else 'temp_failed' end,
      attempts = attempts + 1, lease_until = null, last_error = left(coalesce(p_error_code, p_outcome), 40), updated_at = now(),
      next_at = now() + (array[interval '5 minutes', interval '30 minutes', interval '2 hours', interval '12 hours', interval '24 hours', interval '24 hours'])[least(attempts + 1, 6)]
     where doc_id = p_doc;
  else raise exception 'bad outcome' using errcode = '22023';
  end if;
  insert into public.wq_att_attempts(doc_id, by_user, outcome, files, error_code) values (p_doc, me, p_outcome, ok, left(p_error_code, 40));
  return p_outcome;
end $$;

-- ===== 6) التحقق من الأصل في وثيقة لملفات سُحبت قبل الجسر 3.1 =====
create or replace function public.wq_att_verify_claim(p_limit integer default 5) returns table(doc_id text) language plpgsql security definer set search_path = pg_catalog, public as $$
#variable_conflict use_column
declare dp text := public.cur_dept();
begin
  if auth.uid() is null or public.my_role() not in ('admin', 'editor') or not public.dept_ok(dp) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with pick as (select f.doc_id from private.wq_att_files f join public.watheqa_docs d on d.id = f.doc_id
     where d.dept = dp and f.purged_at is null and f.dup_of is null and f.origin_verified_at is null and f.extracted_at is not null and f.verify_next <= now() and public.wq_is_jaliyat(d.subj, d.body)
     group by f.doc_id order by max(f.size) desc limit least(greatest(coalesce(p_limit, 5), 1), 10)),
  upd as (update private.wq_att_files f set verify_next = now() + interval '30 minutes' from pick where f.doc_id = pick.doc_id and f.purged_at is null returning f.doc_id)
  select distinct upd.doc_id from upd;
end $$;

create or replace function public.wq_att_verify_report(p_doc text, p_files jsonb, p_note text default null) returns int language plpgsql security definer set search_path = pg_catalog, public as $$
declare n int;
begin
  if auth.uid() is null or public.my_role() not in ('admin', 'editor') or not exists (select 1 from public.watheqa_docs d where d.id = p_doc and d.dept = public.cur_dept() and public.dept_ok(d.dept)) then
    raise exception 'forbidden' using errcode = '42501'; end if;
  update private.wq_att_files f set origin_verified_at = now(), verify_note = null, origin_ref = coalesce(case when a ->> 'ref' ~ '^\d{1,12}$' then a ->> 'ref' end, f.origin_ref)
    from jsonb_array_elements(coalesce(p_files, '[]')) a
   where f.doc_id = p_doc and f.purged_at is null and lower(a ->> 'md5') = f.md5 and (a ->> 'size')::bigint = f.size;
  get diagnostics n = row_count;
  -- ما لم يُطابَق يبقى محفوظًا في إنجاز ويُعاد فحصه بعد ثلاثة أيام
  update private.wq_att_files set verify_note = left(coalesce(p_note, 'not_matched'), 40), verify_next = now() + interval '3 days'
    where doc_id = p_doc and purged_at is null and origin_verified_at is null;
  return n;
end $$;

-- ===== 7) ما يجوز حذفه، وتأكيد الحذف (service_role فقط) =====
create or replace function public.wq_att_purge_next(p_limit integer default 100) returns table(path text, reason text) language sql stable security definer set search_path = pg_catalog, public as $$
  with cfg as (select private.wq_att_cfg() c),
  bk as (select max(at) at from private.backup_heartbeat where kind = 'backup' and ok),
  live as (select f.* from private.wq_att_files f join storage.objects o on o.bucket_id = 'wq-att' and o.name = f.path
            where f.purged_at is null and not f.keep and btrim(o.metadata ->> 'eTag', '"') = f.md5 and (o.metadata ->> 'size')::bigint = f.size)
  select l.path, case when l.dup_of is not null then 'dup' else 'processed' end from live l cross join cfg cross join bk left join public.watheqa_docs d on d.id = l.doc_id
   where case when l.dup_of is not null then
      -- نسخة مطابقة باقية فعلًا في المخزن، وهي ليست مكررًا
      exists (select 1 from private.wq_att_files k join storage.objects ko on ko.bucket_id = 'wq-att' and ko.name = k.path
               where k.path = l.dup_of and k.purged_at is null and k.dup_of is null and k.md5 = l.md5 and k.size = l.size and btrim(ko.metadata ->> 'eTag', '"') = l.md5)
      -- ولا تُحذف ما دامت مذكورة في قائمة مرفقات كتاب لم يُقرأ نصه
      and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(d.att_meta) = 'array' then d.att_meta else '[]' end) a where a ->> 'path' = l.path)
    else (cfg.c ->> 'purge_originals')::boolean
      and l.text_at is not null and l.extracted_at is not null and l.origin_verified_at is not null
      and length(coalesce(d.att_text, '')) >= 30 and length(d.att_text) not in (20000, 60000)   -- نص مقصوص = غير مكتمل
      and l.text_at < now() - make_interval(hours => (cfg.c ->> 'grace_h')::int)
      and (not (cfg.c ->> 'need_backup')::boolean or bk.at > l.text_at)
      and not exists (select 1 from private.wq_att_files z where z.dup_of = l.path and z.purged_at is null)
    end
   order by 2, l.size desc limit least(greatest(coalesce(p_limit, 100), 1), 200) $$;

create or replace function public.wq_att_purge_done(p_paths text[]) returns int language plpgsql security definer set search_path = pg_catalog, public as $$
declare n int;
begin
  update private.wq_att_files f set purged_at = now(), purge_reason = case when f.dup_of is not null then 'dup' else 'processed' end
   where f.path = any(p_paths) and f.purged_at is null and not exists (select 1 from storage.objects o where o.bucket_id = 'wq-att' and o.name = f.path);
  get diagnostics n = row_count; return n;
end $$;

-- ===== 8) المعالج الدوري: تسجيل، إزالة المكرر من القوائم والنصوص، استخراج متأخر، ثم طلب التنظيف =====
create or replace function private.wq_att_tick() returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare r record; n_reg int := 0; n_dd int := 0; n_ex int := 0; n_p int; meta jsonb; blk text[]; txt text; dups int;
begin
  if not pg_try_advisory_xact_lock(hashtext('wq_att_tick')) then return jsonb_build_object('busy', true); end if;
  for r in select split_part(o.name, '/', 1) d from storage.objects o where o.bucket_id = 'wq-att'
             and not exists (select 1 from private.wq_att_files f where f.path = o.name and f.purged_at is null and f.md5 = btrim(o.metadata ->> 'eTag', '"')) group by 1 limit 400 loop
    n_reg := n_reg + private.wq_att_register(r.d); end loop;
  for r in select d.id, d.att_meta, d.att_text from public.watheqa_docs d where jsonb_typeof(d.att_meta) = 'array' and d.att_text is not null
             and exists (select 1 from private.wq_att_files f, jsonb_array_elements(d.att_meta) a where f.doc_id = d.id and f.purged_at is null and f.dup_of is not null and a ->> 'path' = f.path) loop
    select coalesce(jsonb_agg(a order by o) filter (where not q.dup), '[]'), count(*) filter (where q.dup) into meta, dups
      from jsonb_array_elements(r.att_meta) with ordinality z(a, o)
      cross join lateral (select exists (select 1 from private.wq_att_files f where f.path = a ->> 'path' and f.purged_at is null and f.dup_of is not null) dup) q;
    blk := regexp_split_to_array(r.att_text, E'\n\n(?=«[^»\n]{1,200}»\n)');
    if array_length(blk, 1) = jsonb_array_length(r.att_meta) then   -- لكل ملف كتلة نص: تُسقط كتل المكرر
      select string_agg(b, E'\n\n' order by i) into txt from unnest(blk) with ordinality u(b, i)
        where not exists (select 1 from private.wq_att_files f where f.path = r.att_meta -> (i::int - 1) ->> 'path' and f.purged_at is null and f.dup_of is not null);
    else   -- غير ذلك: الكتل المتطابقة حرفيًا فقط
      select string_agg(b, E'\n\n' order by i) into txt from (select b, min(i) i from unnest(blk) with ordinality u(b, i) group by b) g;
    end if;
    update public.watheqa_docs set att_meta = meta, att_text = coalesce(txt, r.att_text) where id = r.id;
    n_dd := n_dd + dups;
  end loop;
  for r in select distinct f.doc_id from private.wq_att_files f join public.watheqa_docs d on d.id = f.doc_id
            where f.purged_at is null and f.extracted_at is null and coalesce(d.att_text, '') <> '' limit 60 loop
    if private.wqx_refresh_att(r.doc_id) then n_ex := n_ex + 1; end if; end loop;
  select count(*) into n_p from public.wq_att_purge_next(100);
  if n_p > 0 then
    perform net.http_post(url := 'https://nybuospfwbbtejvjivhd.supabase.co/functions/v1/wq-att-clean', body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select v from public.app_secrets where k = 'wq_att_cron')), timeout_milliseconds := 60000);
  end if;
  return jsonb_build_object('registered', n_reg, 'dedup_files', n_dd, 'extracted', n_ex, 'purge_due', n_p);
end $$;

-- ===== 9) حالة واحدة للمراقبة اليومية =====
create or replace function private.wq_att_status() returns jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  select jsonb_build_object('wq_mb', round(private.wq_att_used() / 1e6), 'all_mb', (select round(sum((metadata ->> 'size')::bigint) / 1e6) from storage.objects), 'cfg', private.wq_att_cfg(),
    'files_live', (select count(*) from private.wq_att_files where purged_at is null), 'purged', (select jsonb_object_agg(purge_reason, n) from (select purge_reason, count(*) n from private.wq_att_files where purged_at is not null group by 1) z),
    'unverified', (select count(*) from private.wq_att_files where purged_at is null and dup_of is null and origin_verified_at is null),
    'not_extracted', (select count(*) from private.wq_att_files where purged_at is null and dup_of is null and extracted_at is null),
    'queue', (select jsonb_object_agg(s, n) from (select q.state || case when public.wq_is_jaliyat(d.subj, d.body) then '' else '_unrelated' end s, count(*) n from public.wq_att_queue q join public.watheqa_docs d on d.id = q.doc_id group by 1) z),
    'errors_24h', (select jsonb_object_agg(coalesce(error_code, outcome), n) from (select error_code, outcome, count(*) n from public.wq_att_attempts where at > now() - interval '24 hours' and outcome not in ('complete', 'none_verified') group by 1, 2) z),
    'text_pending', (select count(*) from public.watheqa_docs where jsonb_array_length(coalesce(att_meta, '[]')) > 0 and att_text is null)) $$;

-- ===== 10) الصلاحيات =====
revoke all on function public.wq_att_purge_next(integer), public.wq_att_purge_done(text[]), public.wq_att_verify_claim(integer), public.wq_att_verify_report(text, jsonb, text) from public, anon, authenticated;
grant execute on function public.wq_att_purge_next(integer), public.wq_att_purge_done(text[]) to service_role;
grant execute on function public.wq_att_verify_claim(integer), public.wq_att_verify_report(text, jsonb, text) to authenticated, service_role;
revoke all on function public.wq_set_att_text(text, text) from public, anon;
revoke all on function public.wq_att_claim(integer) from public, anon;
revoke all on function public.wq_att_report(text, text, jsonb, text) from public, anon;
revoke all on function private.wq_att_cfg(), private.wq_att_register(text), private.wqx_refresh_att(text), private.wq_att_used(), private.wq_att_tick(), private.wq_att_status() from public, anon, authenticated;

-- ===== 11) مفتاح داخلي يولَّد في القاعدة (لا يظهر في أي مكان) =====
insert into public.app_secrets(k, v) values ('wq_att_cron', encode(extensions.gen_random_bytes(32), 'hex')) on conflict (k) do nothing;

-- ===== 12) ما فشل رفعه بسبب عطل الصلاحية (14–15/12) يعود للطابور بلا احتساب المحاولات =====
update public.wq_att_queue set state = 'unchecked', attempts = 0, next_at = now(), last_error = null, updated_at = now() where last_error = 'upload_400' and state in ('temp_failed', 'needs_review');

-- ===== 13) التشغيل (بعد التحقق من أول دورة يدوية: select private.wq_att_tick();) =====
-- select cron.schedule('wq-att-clean', '*/15 * * * *', 'select private.wq_att_tick()');

-- التراجع:
-- select cron.unschedule('wq-att-clean'); drop trigger wq_att_guard on public.watheqa_docs;
-- إعادة تعريف wq_set_att_text (2026-12-10_p0) وwq_att_claim وwq_att_report (B17) من نسخها السابقة، ثم:
-- update public.watheqa_docs d set att_meta = b.att_meta, att_text = b.att_text from private.bk_b26_att_20261215 b where b.id = d.id;
-- ملفات حُذفت تُستعاد من وثيقة: update public.wq_att_queue set state = 'unchecked', attempts = 0, next_at = now() where doc_id = any(...);

-- مصدر حقيقة واحد لكل كيان (أمر يوسف 22/12/2026). إضافي وقابل للتراجع: لا حذف بيانات، ولا تعديل رجعي على شهر مقفل أو سجل مكافآت تاريخي.
set local lock_timeout = '4s';

-- ١) السجل المركزي للمصادر: لكل كيان جدوله ومعرّفه ومن يعدّله. جدول غير مسجَّل فيه يظهر في فحص النظام.
create table if not exists public.data_sources (
  entity text primary key, label text not null, source text not null, key_col text not null, writers text not null, links text not null default '',
  lifecycle text not null default '', derived text not null default '', tables text[] not null default '{}', updated_at timestamptz not null default now());
alter table public.data_sources enable row level security;
revoke all on public.data_sources from anon, authenticated;
grant select on public.data_sources to authenticated;
drop policy if exists data_sources_read on public.data_sources;
create policy data_sources_read on public.data_sources for select to authenticated using ((select public.my_role()) is not null);
insert into public.data_sources(entity, label, source, key_col, writers, links, lifecycle, derived, tables) values
  ('employees', 'الموظفون', 'profiles', 'id', 'الإدارة العامة عبر manage-users', 'auth.users، depts', 'طلب ثم اعتماد ثم تفعيل أو إيقاف', '', '{profiles,account_requests,notif_prefs,push_subs,seen_features,page_views,copilot_identity}'),
  ('permissions', 'الصلاحيات', 'perm_grants مع settings.perms ودوال has_perm وdept_ok', 'user_id + perm', 'رئيس القسم المعيّن أو الإدارة العامة عبر دوال الخادم', 'profiles، depts، perm_keys', 'منح وتفويض بمدة، وتنتهي تلقائيًا', 'ما يظهر في الواجهة نتيجة قرار الخادم', '{perm_grants,perm_keys,perm_log,perm_templates,perm_delegations,perm_delegation_tasks,dept_heads,depts}'),
  ('communities', 'الجاليات', 'refs: comms', 'name (والرقم no ثابت عند تغيير الاسم)', 'محرر القسم', 'acts، khatibs، portal_accounts، refs: coords وdocs', 'مضافة ثم مسحوبة إلى الأرشيف', 'comms_n مرآة يحدّثها الخادم وحده', '{refs,comms_n}'),
  ('coordinators', 'المنسقون', 'refs: coords', 'الجالية + الهاتف', 'محرر القسم، وطلبات المنسق بعد موافقة الموظف', 'comms، portal_accounts', 'نشط ثم سابق', 'اسم وهاتف المنسق في الحجز والتصريح', '{portal_accounts,portal_signups,portal_profile_requests,portal_pin_requests,portal_login_log,portal_sessions,portal_push,coord_links,coord_reports,edge_client_tokens}'),
  ('mosques', 'المساجد', 'refs: mosques', 'dept + id', 'محرر القسم', 'acts.mosque، khatibs.mosque_id', 'مضاف ثم خارج السجل مع بقاء معرّفه', 'mosques_n مرآة يحدّثها الخادم وحده', '{mosques_n,mosque_geo}'),
  ('khatibs', 'الخطباء', 'khatibs', 'id', 'محرر القسم الرجالي، والبوابة عبر دوال الخادم', 'mosques_n بالمعرّف، persons ببصمة الرقم المدني', 'أساسي واحتياط لكل مسجد', 'اسم المسجد ومنطقته ومحافظته تتبع سجل المساجد', '{khatibs,khatib_reserve,khatib_links}'),
  ('assignments', 'التكليفات والبدلاء', 'khatib_swaps (يوم بعينه) وkhatib_temp (مدة)', 'id، ومفتاح فريد: الجمعة + المسجد', 'الموظف بعد اعتماد الطلب', 'requests.req_id، khatibs.kh_id', 'طلب ثم اعتماد ثم انتهاء', '', '{khatib_swaps,khatib_temp}'),
  ('activities', 'الأنشطة', 'acts', 'id', 'محرر القسم', 'mosques_n، comms_n، refs: docs، permits', 'مجدول ثم مكتمل أو ملغى أو مؤجل', 'المحافظة تُشتق من المسجد', '{acts,comments,attendance,visits,permit_checkins}'),
  ('approval_list', 'الموافقات المعتمدة للأنشطة', 'refs: docs، وأصل الكتاب في watheqa_docs', 'no', 'محرر القسم', 'acts.doc، watheqa_docs.no', 'سارية ثم منتهية أو مجددة', '', '{approval_changes,renew_answers,renew_reminders,recommendations}'),
  ('letters', 'المراسلات الرسمية والموافقات والرفض', 'watheqa_docs (نظام وثيقة)', 'id، والرقم الرسمي no', 'wq_docs_merge وحدها، ولا كتابة من المتصفح', 'wqx_links، refs: docs، bookings', 'وارد أو صادر، ثم ربط، ثم نتيجة', 'التصنيف والاستخراج مقترحات حتى يؤكدها موظف', '{watheqa_docs,watheqa_docs_deleted,watheqa_outbox,watheqa_sync_requests,watheqa_hall_review,wq_att_attempts,wq_att_queue,wq_notify,wq_track,wqx_compare,wqx_events,wqx_extract,wqx_links,wqx_nonce,wqx_notified,wqx_raw,wqx_review,wqx_runs,wqx_state,wqx_text,wqx_tokens,wqx_versions,counter_docs}'),
  ('permits', 'التصاريح', 'permits', 'id، والرقم no', 'المخوّل بالإصدار', 'acts.act_id، permit_grants', 'ساري ثم منتهٍ أو ملغى', 'بيانات المسجد والمحاضر تتبع النشاط', '{permits,permit_grants,permit_miss_log}'),
  ('sermons', 'الخطب المسجلة وكشف الاستحقاق', 'sermons', 'الجمعة + kh_id (فريد)', 'الموظف يدويًا، والخادم يضع القيمة', 'khatibs، khatib_swaps', 'مسودة ثم مراجعة ثم قفل الشهر', 'المبلغ من settings.sermon_rate', '{sermons,sermons_cancelled,sermon_corrections,sermon_import,friday_topics}'),
  ('recordings', 'التسجيلات الصوتية', 'sermon_recs والملف في التخزين', 'id', 'البوابة عبر الخادم، والموظف يراجع', 'khatibs.kh_id، portal_accounts', 'مرفوع ثم مراجَع ثم محال أو معتمد أو محذوف', '', '{sermon_recs,rec_links,rec_requests,rec_deletions,sermon_tickets}'),
  ('reward_value', 'قيمة المكافأة', 'settings: sermon_rate = 20', 'key', 'ثابتة، لا تعديل من الواجهة', 'sermons.amount', 'ثابتة', '', '{settings,sla_rules,sla_rules_log,tracking_epochs}'),
  ('rewards_approved', 'المكافآت المعتمدة', 'reward_history المقفل', 'month + cid', 'اعتماد المخوّل وحده', 'reward_approvals، reward_month_status', 'مقفل، والتصحيح بنسخة جديدة', '', '{reward_history,reward_history_baseline,reward_history_versions,reward_adjustments,reward_approvals,reward_month_review,reward_month_status,reward_sheet_returns,finance_month_review}'),
  ('bank', 'البيانات البنكية', 'khatib_bank', 'cid', 'المخوّل بالآيبان', 'persons ببصمة الرقم المدني', 'ساري مع سجل مراجعة', 'الآيبان الكامل لا يظهر إلا للمخوّل', '{khatib_bank,iban_review_log}'),
  ('circulars', 'التعاميم', 'decisions', 'id', 'رئيس القسم يعتمد وينشر', 'recommendations، decision_reads', 'مسودة ثم اعتماد ثم نشر', '', '{decisions,decision_reads,circ_drafts}'),
  ('tasks', 'المهام', 'tasks', 'id', 'المكلِّف والمكلَّف', 'profiles', 'جديدة ثم استلام ثم تنفيذ ثم إنجاز', '', '{tasks,task_replies,personal_work_followup,jl10_task_due_archived}'),
  ('requests', 'طلبات المنسقين', 'requests', 'id، والرقم no', 'البوابة تنشئ، والموظف يقرر', 'portal_accounts، khatib_swaps', 'جديد ثم قرار', '', '{requests,request_log,questions,wa_messages,wa_sends}'),
  ('bookings', 'حجوزات القاعات', 'bookings', 'id', 'محرر القسم', 'halls، watheqa_docs', 'مبدئي ثم معتمد أو ملغى', '', '{bookings,booking_reviews,halls}'),
  ('persons', 'فهرس الأشخاص', 'persons', 'بصمة الرقم المدني cid_hmac', 'الخادم وحده، ولا دمج بتشابه الأسماء', 'person_links إلى كل السجلات', 'يُحدَّث يوميًا', 'مشتق من السجلات الأصلية', '{persons,person_links}'),
  ('schedule', 'المواعيد والالتزامات', 'تُحسب من acts وtasks وbookings وpermits', 'معرّف السجل الأصلي', 'لا تُكتب مستقلة', '', '', 'محسوبة عند العرض', '{radar_state,tx_admin_close}'),
  ('statistics', 'الإحصائيات', 'تُحسب من السجلات الأصلية', '', 'لا تُكتب', '', '', 'محسوبة عند العرض', '{ops_run_daily}'),
  ('assistant', 'المساعد الذكي', 'السجلات المصرح بها للمستخدم', '', 'يقرأ ولا يعتمد', '', '', 'سجل استعمال ومسودات فقط', '{ai_cache,ai_log,ai_secrets,ai_usage,assistant_audit,kb_items}'),
  ('audit', 'سجلات التدقيق', 'audit وsensitive_audit وlink_changes', 'id', 'الخادم يضيف فقط', 'كل الجداول', 'لا تُعدّل', '', '{audit,sensitive_audit,link_changes}'),
  ('messages', 'الإشعارات والمحادثات والملاحظات', 'notifications وchat_messages وnotes', 'id', 'صاحبها والخادم', 'profiles', '', '', '{notifications,portal_sermon_push_log,chat_messages,chat_reads,my_notes,notes,feature_requests,awards,dept_items,od_saves}'),
  ('ipc', 'تسليم طلبات لجنة التعريف', 'ipc_deliveries', 'id', 'الخادم وحده', '', '', '', '{ipc_deliveries}'),
  ('system', 'تشغيل النظام', 'جداول الخادم الداخلية', '', 'الخادم وحده', '', 'بحسب مدد الاحتفاظ', '', '{data_sources,app_files,app_secrets,private_seed,backups,backup_runs,dept_backups,client_errors,edge_auth_log,health_events,job_leases,ops_cleanup_log,sig_tmp,_si_payload}')
on conflict (entity) do update set label = excluded.label, source = excluded.source, key_col = excluded.key_col, writers = excluded.writers, links = excluded.links, lifecycle = excluded.lifecycle, derived = excluded.derived, tables = excluded.tables, updated_at = now();

-- ٢) الخطيب مربوط بالمسجد بمعرّفه، والاسم والمنطقة والمحافظة نسخة تتبعه
create or replace function private.mosque_key(p text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select nullif(public.norm_ar(regexp_replace(btrim(coalesce(p, '')), '^مسجد\s+', '')), '') $$;
create or replace function private.word_set(p text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select string_agg(w, ' ' order by w) from regexp_split_to_table(coalesce(public.norm_ar(p), ''), '\s+') w where w <> '' $$;

-- لا يُختار مسجد عند الالتباس: مطابقة وحيدة بالاسم، وإلا بالاسم والمنطقة، وإلا فراغ يظهر للمراجعة
create or replace function private.mosque_find(p_dept text, p_name text, p_area text) returns text
language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  with m as (select id, area, private.mosque_key(name) k, name from public.mosques_n where dept = p_dept and in_ref),
  a as (select id from m where k = private.mosque_key(p_name)),
  b as (select id from m where k = private.mosque_key(p_name) and public.norm_ar(area) = public.norm_ar(p_area)),
  c as (select id from m where coalesce(p_area, '') <> '' and private.word_set(private.mosque_key(name) || ' ' || coalesce(area, '')) = private.word_set(private.mosque_key(p_name) || ' ' || p_area))
  select case when private.mosque_key(p_name) is null then null when (select count(*) from a) = 1 then (select id from a)
              when (select count(*) from b) = 1 then (select id from b) when (select count(*) from c) = 1 then (select id from c) end $$;

alter table public.khatibs add column if not exists mosque_id text;
create or replace function private.kh_mosque_ref() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
begin
  if tg_op = 'UPDATE' and new.mosque_id is not distinct from old.mosque_id and old.mosque_id is not null
     and (new.data->>'mosque', new.data->>'area') is not distinct from (old.data->>'mosque', old.data->>'area') and new.dept is not distinct from old.dept then return new; end if;
  -- الرابط القائم يبقى ما دام الاسم المكتوب هو اسم المسجد نفسه في سجله
  if tg_op = 'UPDATE' and old.mosque_id is not null and new.dept = old.dept and new.data->>'area' is not distinct from old.data->>'area'
     and exists (select 1 from public.mosques_n m where m.dept = new.dept and m.id = old.mosque_id and m.in_ref and private.mosque_key(m.name) = private.mosque_key(new.data->>'mosque')) then return new; end if;
  new.mosque_id := private.mosque_find(new.dept, new.data->>'mosque', new.data->>'area');
  return new;
end $$;
drop trigger if exists k_kh_mosque on public.khatibs;
create trigger k_kh_mosque before insert or update on public.khatibs for each row execute function private.kh_mosque_ref();

-- ٣) التسجيل الصوتي مربوط بسجل الخطيب بمعرّفه
alter table public.sermon_recs add column if not exists kh_id text;
create or replace function private.rec_kh_find(p_dept text, p_mosque text, p_khatib text, p_civil text) returns text
language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  with k as (select id, data d from public.khatibs where dept = p_dept and private.mosque_key(data->>'mosque') = private.mosque_key(p_mosque)),
  n as (select id from k where (p_civil ~ '^\d{12}$' and p_civil in (btrim(d->>'pid'), btrim(d->>'bid')))
                            or public.norm_ar(p_khatib) in (public.norm_ar(d->>'pri'), public.norm_ar(d->>'bak')))
  select case when (select count(*) from k) = 1 then (select id from k) when (select count(*) from n) = 1 then (select id from n) end $$;
create or replace function private.rec_kh_ref() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
begin
  if new.kind is distinct from 'sermon' then return new; end if;
  if tg_op = 'UPDATE' and new.kh_id is not null and new.kh_id is not distinct from old.kh_id
     and (new.mosque, new.khatib, new.dept) is not distinct from (old.mosque, old.khatib, old.dept) then return new; end if;
  new.kh_id := private.rec_kh_find(new.dept, new.mosque, new.khatib, btrim(new.proof->>'civil'));
  return new;
end $$;
drop trigger if exists k_rec_kh on public.sermon_recs;
create trigger k_rec_kh before insert or update on public.sermon_recs for each row execute function private.rec_kh_ref();

-- تعبئة أولى: المعرّف وحده، بلا مساس بالبيانات ولا بختم آخر تعديل
alter table public.khatibs disable trigger user;
update public.khatibs set mosque_id = private.mosque_find(dept, data->>'mosque', data->>'area') where mosque_id is null;
alter table public.khatibs enable trigger user;
alter table public.sermon_recs disable trigger user;
update public.sermon_recs set kh_id = private.rec_kh_find(dept, mosque, khatib, btrim(proof->>'civil')) where kind = 'sermon' and kh_id is null;
alter table public.sermon_recs enable trigger user;
alter table public.khatibs drop constraint if exists khatibs_mosque_fk;
alter table public.khatibs add constraint khatibs_mosque_fk foreign key (dept, mosque_id) references public.mosques_n(dept, id);
alter table public.sermon_recs drop constraint if exists sermon_recs_kh_fk;
alter table public.sermon_recs add constraint sermon_recs_kh_fk foreign key (kh_id) references public.khatibs(id) on delete set null;
create index if not exists khatibs_mosque_idx on public.khatibs(dept, mosque_id);
create index if not exists sermon_recs_kh_idx on public.sermon_recs(kh_id);

-- ٤) تعديل المسجد أو تسمية الجالية في سجلها ينتقل من الخادم إلى كل ما يحمل نسخة منه، ويُسجَّل في link_changes
create or replace function private.ref_source_sync() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare k text := split_part(new.id, ':', case when position(':' in new.id) > 0 then 2 else 1 end); dp text := new.dept; r record; t text; n int; w text; keep text := coalesce(current_setting('enjaz.bulk', true), '');
begin
  if new.data->'list' is not distinct from old.data->'list' or k not in ('mosques', 'comms') then return null; end if;
  perform set_config('enjaz.bulk', '1', true);
  if k = 'mosques' then
    for r in select z->>'id' id, btrim(z->>'name') nm, z->>'area' ar, z->>'gov' gv, q->>'name' o_nm, q->>'area' o_ar, q->>'gov' o_gv
               from jsonb_array_elements(new.data->'list') z join jsonb_array_elements(old.data->'list') q on q->>'id' = z->>'id'
              where btrim(coalesce(z->>'name', '')) <> '' and (z->>'name', z->>'area', z->>'gov') is distinct from (q->>'name', q->>'area', q->>'gov') loop
      -- الحقل الذي كان نسخة من السجل وحده يتبعه، وما كتبه الموظف مختلفًا يبقى ويظهر في التعارضات
      with u as (select h.id, h.data d, jsonb_strip_nulls(jsonb_build_object('mosque', case when h.data->>'mosque' = r.o_nm then r.nm end,
                        'area', case when h.data->>'area' = r.o_ar then r.ar end, 'gov', case when h.data->>'gov' = r.o_gv then r.gv end)) x
                   from khatibs h where h.dept = dp and h.mosque_id = r.id),
           s as (update khatibs h set data = h.data || u.x from u where h.id = u.id and not h.data @> u.x returning h.id, u.d, u.x)
        insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after)
          select dp, 'mosques', r.id, 'تعديل المسجد ' || r.nm, 'khatibs', s.id, r.nm, (select jsonb_object_agg(q, s.d->q) from jsonb_object_keys(s.x) q), s.x from s;
    end loop;
  else
    for r in select q->>'name' o, z->>'name' nw from jsonb_array_elements(new.data->'list') z join jsonb_array_elements(old.data->'list') q on q->>'no' = z->>'no'
              where coalesce(z->>'no', '') <> '' and coalesce(btrim(z->>'name'), '') <> '' and q->>'name' <> z->>'name'
                and not exists (select 1 from jsonb_array_elements(new.data->'list') y where y->>'name' = q->>'name')
                and (select count(*) from jsonb_array_elements(new.data->'list') y where y->>'no' = z->>'no') = 1 loop
      w := 'تسمية الجالية: ' || r.o || ' ← ' || r.nw;
      foreach t in array array['coords', 'docs'] loop
        update refs f set data = jsonb_set(f.data, '{list}', (select jsonb_agg(case when e->>'comm' = r.o then e || jsonb_build_object('comm', r.nw) else e end order by i) from jsonb_array_elements(f.data->'list') with ordinality l(e, i)))
         where f.id = private.ref_id(dp, t) and f.data->'list' @> jsonb_build_array(jsonb_build_object('comm', r.o));
        get diagnostics n = row_count;
        if n > 0 then insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) values (dp, 'comms', r.nw, w, 'refs', t, r.nw, jsonb_build_object('comm', r.o), jsonb_build_object('comm', r.nw)); end if;
      end loop;
      with u as (update acts set data = data || jsonb_build_object('comm', r.nw) where dept = dp and data->>'comm' = r.o returning id, data->>'n' n)
        insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) select dp, 'comms', r.nw, w, 'acts', u.id, u.n, jsonb_build_object('comm', r.o), jsonb_build_object('comm', r.nw) from u;
      with u as (update khatibs set data = data || jsonb_build_object('comm', r.nw) where dept = dp and data->>'comm' = r.o returning id, data->>'mosque' n)
        insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) select dp, 'comms', r.nw, w, 'khatibs', u.id, u.n, jsonb_build_object('comm', r.o), jsonb_build_object('comm', r.nw) from u;
      with u as (update bookings set data = data || jsonb_build_object('comm', r.nw) where dept = dp and data->>'comm' = r.o and day >= (now() at time zone 'Asia/Kuwait')::date returning id, data->>'title' n)
        insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) select dp, 'comms', r.nw, w, 'bookings', u.id::text, u.n, jsonb_build_object('comm', r.o), jsonb_build_object('comm', r.nw) from u;
      -- حسابات البوابة وروابطها: لا تُفقد جالية المنسق عند تسميتها. التعارض مع قيد فريد يُسجَّل للمراجعة ولا يوقف الحفظ
      foreach t in array array['portal_accounts', 'coord_links', 'khatib_reserve'] loop
        begin
          execute format('update public.%I set comm = $1 where dept = $2 and comm = $3', t) using r.nw, dp, r.o; get diagnostics n = row_count;
          if n > 0 then insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) values (dp, 'comms', r.nw, w, t, r.nw, n::text, jsonb_build_object('comm', r.o), jsonb_build_object('comm', r.nw)); end if;
        exception when unique_violation then
          insert into link_changes(dept, src, src_id, why, tbl, row_id, label, err) values (dp, 'comms', r.nw, w, t, r.nw, r.nw, 'اسم الجالية الجديد مستعمل في سجل آخر');
        end; end loop;
    end loop;
  end if;
  perform set_config('enjaz.bulk', keep, true); return null;
end $$;
drop trigger if exists t_refs_source on public.refs;
create trigger t_refs_source after update on public.refs for each row execute function private.ref_source_sync();

-- ٥) محافظة النشاط مشتقة من مسجده عند اختياره أو تغييره
create or replace function private.act_mosque_gov() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare g text;
begin
  if coalesce(new.data->>'mosque', '') = '' or (tg_op = 'UPDATE' and new.data->>'mosque' is not distinct from old.data->>'mosque' and coalesce(new.data->>'gov', '') <> '') then return new; end if;
  select gov into g from public.mosques_n where dept = new.dept and id = new.data->>'mosque' and in_ref;
  if coalesce(g, '') <> '' and new.data->>'gov' is distinct from g then new.data := new.data || jsonb_build_object('gov', g); end if;
  return new;
end $$;
drop trigger if exists b_act_gov on public.acts;
create trigger b_act_gov before insert or update on public.acts for each row execute function private.act_mosque_gov();

-- ٦) لا يُفقد أصل يعتمد عليه غيره: نشاط له تصريح ساري، أو مسجد جمعة له بديل معتمد قادم
create or replace function private.source_delete_guard() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare t date := (now() at time zone 'Asia/Kuwait')::date; x text;
begin
  if auth.uid() is null then return old; end if;
  if tg_table_name = 'acts' then
    select string_agg(p.no, '، ') into x from public.permits p where p.act_id = old.id and not coalesce(p.revoked, false) and p.until >= t;
    if x is not null then raise exception 'لهذا النشاط تصريح ساري (%). ألغِ التصريح أولًا ثم احذف النشاط.', x using errcode = '23503'; end if;
  elsif exists (select 1 from public.khatib_swaps s where s.kh_id = old.id and s.fri >= t) then
    raise exception 'لهذا المسجد بديل معتمد في جمعة قادمة. احسم الاستبدال أولًا ثم احذف المسجد.' using errcode = '23503';
  end if;
  return old;
end $$;
drop trigger if exists g_act_del on public.acts;
create trigger g_act_del before delete on public.acts for each row execute function private.source_delete_guard();
drop trigger if exists g_kh_del on public.khatibs;
create trigger g_kh_del before delete on public.khatibs for each row execute function private.source_delete_guard();

-- كتب وثيقة لا تُكتب من المتصفح: الحفظ عبر wq_docs_merge وحده
revoke insert, update, delete on public.watheqa_docs from authenticated, anon;

-- ٧) التعارضات بين النسخ والمصادر: تُعرض للمراجعة ولا يُستبدل شيء آليًا
create or replace function public.source_conflicts()
returns table(kind text, title text, dept text, subject text, detail text, action text, view text, ref text)
language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
declare d text[]; t date := (now() at time zone 'Asia/Kuwait')::date;
begin
  if auth.uid() is not null then d := array[public.cur_dept_strict()]; if public.my_role() is null or d[1] is null then return; end if;
  elsif coalesce(nullif(current_setting('request.jwt.claims', true), ''), '') = '' then d := public.jl_secs();
  else return; end if;
  return query with
    ref as (select f.dept dp, regexp_replace(f.id, '^.*:', '') k, e from public.refs f, jsonb_array_elements(case when jsonb_typeof(f.data->'list') = 'array' then f.data->'list' else '[]' end) e where f.dept = any(d)),
    co as (select dp, e->>'name' nm, e->>'comm' cm, right(regexp_replace(coalesce(e->>'phone', ''), '\D', '', 'g'), 8) ph from ref where k = 'coords' and coalesce(e->>'status', '') <> 'سابق'),
    dc as (select dp, e->>'no' no, private.iso_date(e->>'end') en, e->>'comm' cm, e from ref where k = 'docs' and coalesce(e->>'no', '') <> ''),
    la as (select a.* from public.acts a where a.dept = any(d) and a.data->>'status' = 'مجدول'),
    lp as (select p.*, a.data ad from public.permits p join public.acts a on a.id = p.act_id where p.dept = any(d) and not coalesce(p.revoked, false) and p.until >= t),
    pa as (select * from public.portal_accounts x where x.dept = any(d) and x.active),
    sm as (select s.* from public.sermons s where s.dept = any(d) and s.fri >= t - 120 and not public.reward_month_locked(to_char(s.fri, 'YYYY-MM'), s.dept))
  select 'kh_mosque', 'مسجد جمعة غير مربوط بسجل المساجد', h.dept, h.data->>'mosque', concat_ws('، ', nullif(h.data->>'area', ''), nullif(h.data->>'gov', '')), 'صحّح اسم المسجد أو منطقته ليطابق سجل المساجد', 'khatibs', h.id
    from public.khatibs h where h.dept = any(d) and h.mosque_id is null and coalesce(h.data->>'mosque', '') <> ''
  union all select 'act_gov', 'محافظة النشاط تختلف عن محافظة مسجده', a.dept, coalesce(a.data->>'lect', a.id), 'النشاط: ' || coalesce(nullif(a.data->>'gov', ''), 'فارغة') || '، المسجد: ' || m.gov, 'افتح النشاط وأعد اختيار المسجد', 'acts', a.id
    from la a join public.mosques_n m on m.dept = a.dept and m.id = a.data->>'mosque' and coalesce(m.gov, '') <> '' where a.data->>'gov' is distinct from m.gov
  union all select 'act_ref', 'نشاط يشير إلى سجل غير موجود', a.dept, coalesce(a.data->>'lect', a.id),
      concat_ws('، ', case when coalesce(a.data->>'mosque', '') <> '' and not exists (select 1 from public.mosques_n m where m.dept = a.dept and m.id = a.data->>'mosque' and m.in_ref) then 'المسجد' end,
        case when coalesce(a.data->>'comm', '') <> '' and not exists (select 1 from public.comms_n c where c.dept = a.dept and c.name = btrim(a.data->>'comm') and c.in_ref) then 'الجالية: ' || (a.data->>'comm') end,
        case when coalesce(a.data->>'doc', '') <> '' and not exists (select 1 from dc where dc.dp = a.dept and dc.no = a.data->>'doc') then 'الموافقة: ' || (a.data->>'doc') end), 'صحّح الحقل من سجله', 'acts', a.id
    from la a where (coalesce(a.data->>'mosque', '') <> '' and not exists (select 1 from public.mosques_n m where m.dept = a.dept and m.id = a.data->>'mosque' and m.in_ref))
      or (coalesce(a.data->>'comm', '') <> '' and not exists (select 1 from public.comms_n c where c.dept = a.dept and c.name = btrim(a.data->>'comm') and c.in_ref))
      or (coalesce(a.data->>'doc', '') <> '' and not exists (select 1 from dc where dc.dp = a.dept and dc.no = a.data->>'doc'))
  union all select 'doc_dupe', 'موافقة مسجّلة مرتين', z.dp, z.no, z.cm || '، ' || z.n || ' مرات', 'احذف النسخة الزائدة من الموافقات', 'docs', z.no
    from (select dp, no, cm, count(*) n from dc group by 1, 2, 3 having count(*) > 1) z
  union all select 'doc_watheqa', 'موافقة بلا كتاب مطابق في وثيقة', z.dp, z.no, z.cm, 'راجع رقم الكتاب في وثيقة', 'docs', z.no
    from (select distinct on (dp, no) * from dc order by dp, no) z where not exists (select 1 from public.watheqa_docs w where w.dept = z.dp and w.no = z.no)
  union all select 'permit_over', 'تصريح يمتد بعد نهاية موافقته', p.dept, p.no, 'التصريح حتى ' || p.until || '، الموافقة ' || (p.ad->>'doc') || ' حتى ' || x.en, 'قرار بشري: اربط الموافقة الجديدة أو عدّل مدة التصريح', 'permits', p.id::text
    from lp p join lateral (select max(dc.en) en from dc where dc.dp = p.dept and dc.no = p.ad->>'doc') x on x.en < p.until
  union all select 'acct_dupe', 'شخص له أكثر من حساب في البوابة', z.dp, z.nm, z.cm, 'راجع الحسابين وأبقِ الصحيح', 'portal', z.id
    from (select x.dept dp, min(x.name) nm, string_agg(x.comm, '، ' order by x.comm) cm, min(x.id::text) id from pa x where x.civil ~ '^\d{12}$' group by x.dept, x.civil having count(*) > 1) z
  union all select 'acct_comm', 'حساب بوابة لجالية غير مسجّلة', x.dept, x.name, coalesce(x.comm, 'بلا جالية'), 'اختر جالية الحساب من سجل الجاليات', 'portal', x.id::text
    from pa x where coalesce(x.comm, '') <> '' and x.role <> 'القسم' and not exists (select 1 from public.comms_n c where c.dept = x.dept and c.name = x.comm and c.in_ref)
  union all select 'coord_phone', 'هاتف المنسق في حسابه يختلف عن سجل المنسقين', x.dept, x.name, x.comm, 'اعتمد الرقم الصحيح في سجل المنسقين والحساب', 'portal', x.id::text
    from pa x join co on co.dp = x.dept and co.cm = x.comm and public.norm_ar(co.nm) = public.norm_ar(x.name) where x.role in ('منسق', 'نائب') and co.ph <> '' and co.ph <> right(regexp_replace(coalesce(x.phone, ''), '\D', '', 'g'), 8)
  union all select 'coord_comm', 'منسق لجالية غير مسجّلة', co.dp, co.nm, co.cm, 'اختر جالية المنسق من سجل الجاليات', 'coords', co.nm
    from co where coalesce(co.cm, '') <> '' and not exists (select 1 from public.comms_n c where c.dept = co.dp and c.name = co.cm and c.in_ref)
  union all select 'sermon_dupe', 'خطيب مسجّل في مسجدين في الجمعة نفسها', z.dp, z.nm, 'جمعة ' || z.fri || '، ' || z.n || ' خطب', 'راجع كشف الاستحقاق قبل الاعتماد', 'rewards', z.fri::text
    from (select s.dept dp, s.fri, min(s.name) nm, count(*) n from sm s where s.pid ~ '^\d{12}$' and coalesce(s.who, '') <> 'none' group by s.dept, s.fri, s.pid having count(*) > 1) z
  union all select 'sermon_rate', 'قيمة خطبة تخالف القيمة المعتمدة', s.dept, coalesce(s.name, ''), 'جمعة ' || s.fri || '، ' || s.amount, 'راجع كشف الاستحقاق', 'rewards', s.fri::text
    from sm s where coalesce(s.who, '') <> 'none' and s.amount is distinct from (select (v.value->>'kd')::numeric from public.settings v where v.key = 'sermon_rate')
  union all select 'rec_link', 'تسجيل خطبة غير مربوط بمسجد جمعة', x.dept, x.mosque, x.khatib || '، جمعة ' || x.fri, 'صحّح اسم المسجد في سجل الخطباء', 'sermrec', x.id::text
    from public.sermon_recs x where x.dept = any(d) and x.kind = 'sermon' and x.kh_id is null and coalesce(x.proof->>'withdrawn', '') in ('', 'false') and x.fri >= t - 120
  union all select 'bank_name', 'اسم صاحب الآيبان يختلف عن سجل الخطباء للرقم المدني نفسه', b.dept, z.nm, 'في سجل الآيبان: ' || coalesce(b.name, ''), 'تأكد من الاسم قبل الصرف', 'iban', z.id
    from public.khatib_bank b join lateral (select h.id, v.nm from public.khatibs h, lateral (values (h.data->>'pid', h.data->>'pri'), (h.data->>'bid', h.data->>'bak')) v(c, nm) where h.dept = b.dept and btrim(v.c) = btrim(b.cid) limit 1) z on true
   where b.dept = any(d) and private.kh_like(z.nm, b.name) is not true;
end $$;
revoke all on function public.source_conflicts() from public, anon;
grant execute on function public.source_conflicts() to authenticated, service_role;

-- ٨) مراجعات وثيقة: ما حسمه رقم مرجعي صريح في الكتاب أو قرار موظف يُغلق بسببه، والملتبس يبقى للموظف
create or replace function public.wqx_review_settle() returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare n int;
begin
  with u as (update public.wqx_review r set state = 'void', decided_at = now(), note = case when w.parent = r.ref then 'محسوم: الكتاب مربوط فعلًا بالكتاب المقترح' else 'محسوم: الكتاب مربوط بمرجعه الصريح، والمقترح غيره' end
      from public.watheqa_docs w where w.id = r.doc_id and r.state = 'open' and r.kind = 'link' and w.parent is not null and w.parent_by in ('ref', 'human', 'thread') returning 1),
  o as (update public.wqx_review r set state = 'void', decided_at = now(), note = 'محسوم: نتيجة الكتاب أكدها موظف'
      where r.state = 'open' and r.kind = 'outcome' and (select e.confirmed_outcome from public.wqx_extract e where e.doc_id = r.doc_id order by e.ver desc limit 1) is not null returning 1)
  select (select count(*) from u) + (select count(*) from o) into n;
  return n;
end $$;
revoke all on function public.wqx_review_settle() from public, anon, authenticated;
create or replace function public.wqx_review_pending() returns table(n int, oldest timestamptz) language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select count(*)::int, min(r.created_at) from public.wqx_review r join public.watheqa_docs w on w.id = r.doc_id
   where r.state = 'open' and public.my_role() is not null and r.dept = public.cur_dept_strict() and public.wq_is_jaliyat(w.subj, w.body) $$;
revoke all on function public.wqx_review_pending() from public, anon;
grant execute on function public.wqx_review_pending() to authenticated;

-- ٩) الرادار والمراقبة ومهمة فهرس الأشخاص
do $do$
declare s text; a text; b text;
begin
  s := pg_get_functiondef('public.radar_items()'::regprocedure);
  if position('source_conflicts' in s) = 0 then
    a := E'  having count(*) > 0;\nend '; if position(a in s) = 0 then raise exception 'radar_items تغيّرت'; end if;
    b := $x$  having count(*) > 0;

  -- 10) تعارض نسخة مع مصدرها: قرار بشري
  return query
  select 'data_conflict', 'تعارض بين السجلات يحتاج مراجعة', count(*) || ' تعارض في ' || count(distinct c.kind) || ' أنواع', left(string_agg(distinct c.title, ' · '), 300),
         case when bool_or(c.kind in ('permit_over', 'sermon_dupe', 'sermon_rate')) then 'عالٍ' else 'متوسط' end,
         'المعلومة نفسها مختلفة بين سجلين', null::uuid, 'راجع التعارضات وصحّح السجل الأصلي', 'fix', 'conflicts', null::timestamptz, null::date, false
  from source_conflicts() c having count(*) > 0;

  -- 11) مراجعات وثيقة المفتوحة
  return query
  select 'wqx_review', 'كتب وثيقة تنتظر المراجعة', q.n || ' اقتراح ربط أو نتيجة بلا قرار', 'الأقدم ' || (q.oldest at time zone 'Asia/Kuwait')::date,
         case when q.oldest < now() - interval '7 days' then 'عالٍ' else 'متوسط' end,
         'ردود وموافقات لم تُربط بمعاملاتها', null::uuid, 'افتح قسم المراجعة في مركز وثيقة', 'watheqa', 'review', q.oldest, null::date, false
  from wqx_review_pending() q where q.n > 0;
end $x$; s := replace(s, a, b); execute s;
  end if;
  s := pg_get_functiondef('public.wqx_reconcile()'::regprocedure);
  if position('wqx_review_settle' in s) = 0 then
    a := E'  perform set_config(\'wqx.hold_bookings\', \'\', true);\n'; if position(a in s) = 0 then raise exception 'wqx_reconcile تغيّرت'; end if;
    execute replace(s, a, E'  perform public.wqx_review_settle();\n' || a);
  end if;
  s := pg_get_functiondef('public.health_check()'::regprocedure);
  if position('health_more' in s) = 0 then
    a := E'  update health_events set status = \'مغلق\''; if position(a in s) = 0 then raise exception 'health_check تغيّرت'; end if;
    execute replace(s, a, E'  seen := seen || private.health_more();\n' || a);
  end if;
end $do$;

create or replace function private.health_more() returns text[] language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare seen text[] := '{}'; r record; b timestamptz; v timestamptz; n int; x text;
begin
  select max(at) filter (where kind = 'backup' and ok), max(at) filter (where kind = 'restore_test' and ok) into b, v from private.backup_heartbeat;
  select count(*) into n from net._http_response where created > now() - interval '1 hour' and (coalesce(timed_out, false) or status_code >= 500);
  select string_agg(c.relname, '، ' order by c.relname) into x from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not exists (select 1 from public.data_sources s where c.relname = any (s.tables));
  for r in select * from (values
      ('backup:external', 'النسخ الاحتياطي', case when coalesce(b, '-infinity') < now() - interval '96 hours' then 'حرج' else 'تحذير' end, 'لا نسخة خارجية ناجحة منذ ' || coalesce(to_char(b at time zone 'Asia/Kuwait', 'DD/MM/YYYY'), 'مدة غير معروفة'), 'شغّل جهاز الماك ليأخذ النسخة', coalesce(b, '-infinity') < now() - interval '50 hours'),
      ('backup:restore', 'النسخ الاحتياطي', 'تحذير', 'لم ينجح اختبار استعادة منذ ' || coalesce(to_char(v at time zone 'Asia/Kuwait', 'DD/MM/YYYY'), 'مدة غير معروفة'), 'شغّل اختبار الاستعادة على الماك', coalesce(v, '-infinity') < now() - interval '10 days'),
      ('backup:restore_failed', 'النسخ الاحتياطي', 'حرج', 'آخر اختبار استعادة لم ينجح', 'راجع سجل الاستعادة على الماك', exists (select 1 from private.backup_heartbeat h where h.kind = 'restore_test' and not h.ok and h.at > coalesce(v, '-infinity'))),
      ('net:failures', 'التكاملات', 'تحذير', n || ' اتصالات خارجية فشلت خلال ساعة', 'راجع دوال الإشعارات والتكاملات', n >= 3),
      ('persons:stale', 'فهرس الأشخاص', 'تحذير', 'لم يتحدث فهرس الأشخاص منذ أكثر من ثلاثة أيام', 'راجع مهمة injaz-person-sync', coalesce((select max(last_seen) from public.person_links), '-infinity') < now() - interval '3 days'),
      ('sources:untracked', 'مصادر البيانات', 'تحذير', 'جداول بلا مصدر موثّق: ' || left(x, 160), 'سجّل الجدول في data_sources', x is not null)) z(key, source, severity, message, action, bad) where bad loop
    seen := seen || r.key;
    insert into public.health_events(key, source, severity, message, action) values (r.key, r.source, r.severity, r.message, r.action)
      on conflict (key) do update set last_seen = now(), hits = health_events.hits + 1, message = excluded.message, severity = excluded.severity, status = 'مفتوح', closed_at = null;
  end loop;
  return seen;
end $$;
revoke all on function private.health_more() from public;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('injaz-person-sync', '40 0 * * *', 'select public.person_sync()'); end if; end $$;

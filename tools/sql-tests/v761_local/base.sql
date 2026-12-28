-- قاعدة اختبار v761a: بنية مختصرة وبيانات وهمية، والدوال الثماني بنصها قبل الترحيل (من القاعدة 27/12/2026)
create role jl_portal; create role authenticated; create role anon; create role service_role;
create schema auth; create schema net; create schema private; create schema extensions;
create function auth.uid() returns uuid language sql as $$ select '00000000-0000-4000-8000-000000000001'::uuid $$;
create table app_secrets(k text, v text); insert into app_secrets values ('hook', 'test');
create table sent(url text, body jsonb, ms int);
create function private.edge_fn_url(s text) returns text language sql as $$ select 'https://x.invalid/' || s $$;
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into public.sent values (url, body, timeout_milliseconds) returning 1::bigint $$;
create function my_role() returns text language sql stable as $$ select 'editor' $$;
create function cur_dept() returns text language sql stable as $$ select 'com_m' $$;
create function dept_ok(text) returns boolean language sql stable as $$ select true $$;
create function perm_area_can(text, text) returns boolean language sql stable as $$ select true $$;
create function private.injaz_can_decide(text, text) returns boolean language sql stable as $$ select true $$;
create table notices(kind text, title text); create function notify_team(text, text, text, text, uuid) returns void language sql as $$ insert into notices values ($1, $2) $$;
-- الطلبات
create table requests(id uuid primary key default gen_random_uuid(), data jsonb, status text, files jsonb default '[]', created_by uuid, created_at timestamptz default now(), updated_at timestamptz default now(), no bigserial, dept text default 'com_m');
create table private.subst_civil(req_id uuid primary key, cid text, by_staff boolean, at timestamptz default now());
create table approvals(req uuid, was text);
create function appr_log() returns trigger language plpgsql as $$ begin if new.status = 'معتمد' then insert into approvals values (new.id, old.status); end if; return null; end $$;
create trigger appr after update of status on requests for each row execute function appr_log();
CREATE OR REPLACE FUNCTION private.subst_staff(p_req uuid)
 RETURNS requests
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_req;
  if r.id is null or r.dept is distinct from public.cur_dept() or not coalesce(public.dept_ok(r.dept), false) or r.data->>'kind' is distinct from 'استبدال خطيب' then raise exception 'الطلب غير موجود' using errcode = '42501'; end if;
  return r;
end $function$;
-- البوابة
create table portal_accounts(id uuid primary key default gen_random_uuid(), comm text, name text, role text, dept text default 'com_m', active boolean default true);
create table portal_push(account_id uuid, dept text default 'com_m'); create table decisions(id uuid, dept text, kind text, aud text, cancelled boolean);
create table coord_links(comm text, token text, active boolean default true); create table refs(id text primary key, data jsonb); create table acts(id text primary key, dept text default 'com_m', data jsonb);
create table rec_requests(id uuid default gen_random_uuid(), comm text, act_id text, label text, due date, status text, dept text, asked_by uuid, reason text, created_at timestamptz default now());
create table renew_answers(doc_no text primary key, comm text, answer text, note text, at timestamptz default now(), dept text default 'com_m', staff_state text, staff_at timestamptz, no bigserial, alt jsonb, decided jsonb);
create function pa_acc(p text, b boolean default false) returns portal_accounts language sql stable as $$ select * from public.portal_accounts where name = p $$;
create function pa_family(text) returns text language sql immutable as $$ select 'العام' $$;
create function pa_lect_match(text, text) returns boolean language sql immutable as $$ select true $$;
create function pa_act_line(jsonb, text) returns text language sql immutable as $$ select 'درس' $$;
create function jl_ref(p text) returns text language sql immutable as $$ select p $$;
create function doc_renew_why(text, text) returns text language sql stable as $$ select null::text $$;
-- وثيقة
create table settings(key text primary key, value jsonb);
create function wqx_cfg() returns jsonb language sql stable as $$ select '{"mode":"primary"}'::jsonb $$;
create table watheqa_docs(id text primary key, no text, doc_date text, to_whom text, subj text, body text, signer text, status text, action_state text, sender text, created text, last_action text, approval boolean, refs text[], synced_at timestamptz default now(), dir text default 'in', kind text, parent text, actions text, act_ok boolean, dept text, links text[], att_meta jsonb, att_text text,
  is_kw boolean generated always as (coalesce(subj, '') ~ 'درس') stored);
create function wq_is_jaliyat(s text, b text) returns boolean language sql stable as $$ select coalesce(s, '') ~ 'درس' or coalesce(b, '') ~ '2611-0001' $$;
create function wq_scope(text) returns text language sql immutable as $$ select null::text $$;
create function wq_tok(text) returns text[] language sql immutable as $$ select '{}'::text[] $$;
create function wqx_dir(text, text) returns text language sql immutable as $$ select 'in' $$;
create function wqx_outcome(text, text) returns jsonb language sql immutable as $$ select '{"outcome":"غير حاسم","confidence":0.9}'::jsonb $$;
create function wqx_fields(text, text, text, text, text) returns jsonb language sql immutable as $$ select '{}'::jsonb $$;
create function wqx_link_doc(jsonb, text) returns void language sql as $$ select $$;
create function wqx_event(text, text, text, text, jsonb) returns void language sql as $$ select $$;
create function wqx_doc_visible(text) returns boolean language sql stable as $$ select true $$;
create table wqx_raw(id bigserial primary key, received_at timestamptz default now(), source text default 'user', dept text default 'com_m', doc_id text, sha256 text, event_at timestamptz, payload jsonb, status text default 'new', attempts int default 0, next_at timestamptz default now(), last_error text, processed_at timestamptz);
create table wqx_state(doc_id text primary key, dept text, ver int, last_sha text, last_event_at timestamptz, last_raw_id bigint, updated_at timestamptz);
create table wqx_versions(doc_id text, ver int, sha256 text, raw_id bigint, event_at timestamptz, snapshot jsonb);
create table wqx_runs(id bigserial primary key, kind text, mode text, finished_at timestamptz, taken int, done int, retried int, dead int, stale int, skipped int, note text, ms int);
create table wqx_extract(doc_id text, ver int, dept text, dir text, outcome text, confidence numeric, basis text, fields jsonb, engine text, confirmed_outcome text, primary key (doc_id, ver));
create view wqx_latest as select distinct on (doc_id) * from wqx_extract order by doc_id, ver desc;
create table wqx_review(kind text, doc_id text, ref text, dept text, reason text, score numeric, payload jsonb, state text default 'open', unique (kind, doc_id, ref));
create table wqx_tokens(doc_id text primary key, dept text, dir text, d date, toks text[]); create table wqx_compare(doc_id text, field text, legacy text, shadow text, at timestamptz, primary key (doc_id, field));
create table wqx_links(child_id text, parent_id text, state text); create table wq_track(wq_id text, state text);
create table private.wq_review_hold(id bigserial, doc_id text, run_id bigint, approval_from boolean, approval_to boolean, payload jsonb, doc_synced_at timestamptz, decision text);
-- الدوال قبل الترحيل
CREATE OR REPLACE FUNCTION public.subst_approve(p_req uuid, p_kh text DEFAULT NULL::text, p_cid text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests := private.subst_staff(p_req); d jsonb; c text := nullif(regexp_replace(coalesce(p_cid, ''), '\s', '', 'g'), '');
begin
  if not coalesce(public.perm_area_can('requests', 'edit'), false) or not coalesce(public.perm_area_can('sermons', 'add'), false) then raise exception 'لا تملك صلاحية اعتماد الاستبدال' using errcode = '42501'; end if;
  if not coalesce(private.injaz_can_decide(r.dept, 'استبدال خطيب'), false) then
    raise exception 'الاعتماد للموظف المخوّل في قسم الطلب' using errcode = '42501';
  end if;
  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;
  if c is not null then if c !~ '^\d{12}$' then raise exception 'الرقم المدني 12 رقمًا'; end if;
    insert into private.subst_civil (req_id, cid, by_staff) values (r.id, c, true) on conflict (req_id) do update set cid = excluded.cid, by_staff = true, at = now(); end if;
  d := r.data; if nullif(p_kh, '') is not null then d := jsonb_set(d, '{acts,0,kh_id}', to_jsonb(p_kh)); end if;
  d := d || jsonb_build_object('reply', 'تم اعتماد استبدال الخطيب للجمع المطلوبة.', 'done', jsonb_build_object('at', now(), 'by', auth.uid()));
  if coalesce(d->'ack', 'null') = 'null' then d := d || jsonb_build_object('ack', jsonb_build_object('at', now(), 'by', auth.uid(), 'via', 'done')); end if;
  update public.requests set data = d, status = 'معتمد', updated_at = now() where id = r.id;
  return (select to_jsonb(q) from public.requests q where q.id = r.id);
end $function$;
CREATE OR REPLACE FUNCTION public.portal_me_rec_ask(p_s text, p_act text, p_day date, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.portal_accounts := public.pa_acc(p_s, true); ac public.acts; t date := (now() at time zone 'Asia/Kuwait')::date; mn text; d date := coalesce(p_day, t);
begin
  if a.dept <> 'com_m' or a.role = 'مسجّل' then return jsonb_build_object('ok', false, 'msg', 'غير متاح'); end if;
  select * into ac from public.acts where id = p_act and dept = a.dept and (data->>'comm' = a.comm or data->>'comm' = nullif(public.pa_family(a.comm), ''));
  if ac.id is null or (a.role = 'شيخ' and not public.pa_lect_match(ac.data->>'lect', a.name)) then return jsonb_build_object('ok', false, 'msg', 'اختر الدرس من قائمة دروسك'); end if;
  if coalesce(ac.data->>'status', '') = 'ملغى' then return jsonb_build_object('ok', false, 'msg', 'هذا الدرس ملغى'); end if;
  if d < t or d > t + 14 then return jsonb_build_object('ok', false, 'msg', 'اختر يومًا خلال أسبوعين'); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then return jsonb_build_object('ok', false, 'msg', 'اكتب سبب طلب فتح التسجيل'); end if;
  if exists (select 1 from public.rec_requests where act_id = p_act and asked_by is not null and (status = 'asked' or status = 'open' and due >= t)) then return jsonb_build_object('ok', false, 'msg', 'طلبك السابق لهذا الدرس ما زال قائمًا'); end if;
  if (select count(*) from public.rec_requests where asked_by = a.id and created_at > now() - interval '1 day') >= 10 then return jsonb_build_object('ok', false, 'msg', 'طلبات كثيرة، حاول غدًا'); end if;
  select m->>'name' into mn from public.refs r, jsonb_array_elements(r.data->'list') m where r.id = 'mosques' and m->>'id' = ac.data->>'mosque' limit 1;
  insert into public.rec_requests (comm, act_id, label, due, status, dept, asked_by, reason) values (a.comm, p_act, concat_ws(' · ', coalesce(nullif(ac.data->>'type', ''), 'درس ديني'), ac.data->>'lect', coalesce(mn, ac.data->>'mosRaw')), d, 'asked', a.dept, a.id, left(btrim(p_reason), 300));
  perform public.notify_team('rec_open', 'طلب فتح تسجيل درس', a.comm || '، ' || coalesce(ac.data->>'lect', '') || ' · ' || left(btrim(p_reason), 80), '#sermrec', null);
  return jsonb_build_object('ok', true);
end $function$;
CREATE OR REPLACE FUNCTION public.portal_renew(p_token text, p_doc text, p_answer text, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare l coord_links; prev renew_answers; ok boolean; why text; det text; full_note text; rno bigint;
begin
  select * into l from coord_links where token = p_token and active; if not found then raise exception 'الرابط غير صالح'; end if;
  if p_answer not in ('نعم','لا') then raise exception 'اختر نعم أو لا'; end if;
  select exists (select 1 from refs r, jsonb_array_elements(r.data->'list') d where r.id = public.jl_ref('docs') and d->>'no' = p_doc
    and d->>'comm' in (l.comm, nullif(pa_family(l.comm), ''))) into ok;
  if not ok then raise exception 'الموافقة غير مرتبطة بجاليتك'; end if;
  select * into prev from renew_answers where doc_no = p_doc for update;
  if prev.decided is not null then
    if prev.answer = p_answer then return jsonb_build_object('ok', true, 'no', prev.no); end if;
    raise exception 'حسم القسم جواب هذه الموافقة. راسل القسم لتغييره.'; end if;
  if prev.doc_no is not null and prev.comm is distinct from l.comm then
    if prev.answer = p_answer then
      update renew_answers set alt = null where doc_no = p_doc and alt->>'comm' = l.comm;
      return jsonb_build_object('ok', true, 'no', prev.no); end if;
    if p_answer = 'نعم' then why := doc_renew_why(public.cur_dept(), p_doc); if why is not null then raise exception '%', why; end if; end if;
    update renew_answers set alt = jsonb_build_object('comm', l.comm, 'answer', p_answer, 'note', left(coalesce(p_note, ''), 200), 'at', now()) where doc_no = p_doc;
    if prev.alt->>'comm' is distinct from l.comm then
      perform notify_team('renew_answer', 'جوابان مختلفان على تجديد الموافقة ' || p_doc, prev.comm || ': ' || prev.answer || '، ' || l.comm || ': ' || p_answer || '. احسم الجواب من طلبات البوابة.', '#portal', null); end if;
    return jsonb_build_object('ok', true, 'clash', true); end if;
  /* التصريح ساري: لا يُطلب تجديده قبل وقته */
  if p_answer = 'نعم' then why := doc_renew_why(public.cur_dept(), p_doc); if why is not null then raise exception '%', why; end if; end if;
  select string_agg('• ' || pa_act_line(a.data, (select m->>'name' from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'id' = a.data->>'mosque')), E'\n')
    into det from acts a where a.data->>'doc' = p_doc and coalesce(a.data->>'status','') not in ('ملغى');
  full_note := left(concat_ws(E'\n', nullif(p_note,''), case when det is not null then 'الأنشطة في هذه الموافقة:' || E'\n' || det end), 1500);
  insert into renew_answers(doc_no, comm, answer, note) values (p_doc, l.comm, p_answer, full_note)
    on conflict (doc_no) do update set answer = excluded.answer, note = excluded.note, comm = excluded.comm, at = now(), alt = case when renew_answers.alt->>'answer' = excluded.answer then null else renew_answers.alt end returning no into rno;
  perform notify_team('renew_answer', case when p_answer = 'نعم' then 'منسق ' || l.comm || ' يطلب تجديد الموافقة ' || p_doc || ' (رقم الطلب ط-' || rno || ')' else 'منسق ' || l.comm || ' لا يرغب بتجديد الموافقة ' || p_doc end, coalesce(full_note, ''), '#renew', null);
  return jsonb_build_object('ok', true, 'no', rno);
end $function$;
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
CREATE OR REPLACE FUNCTION private.portal_permit_push(p_comm text, p_title text, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'net'
AS $function$
declare c text;
begin
  for c in select distinct a.comm from portal_push p join portal_accounts a on a.id = p.account_id where a.active and (a.comm = p_comm or nullif(pa_family(a.comm), '') = p_comm) loop
    perform net.http_post(url := private.edge_fn_url('portal-push'), body := jsonb_build_object('comm', c, 'title', p_title, 'body', p_body, 'link', 'portal.html#permits'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select v from app_secrets where k = 'hook')));
  end loop; end $function$;
CREATE OR REPLACE FUNCTION public.wqx_process(p_limit integer DEFAULT 200)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare cfg jsonb := public.wqx_cfg(); v_mode text := coalesce(public.wqx_cfg() ->> 'mode', 'shadow'); maxa int := coalesce((public.wqx_cfg() ->> 'max_attempts')::int, 6);
  r record; st record; prev jsonb; snap jsonb; v_ver int; ex jsonb; fl jsonb; v_dir text; att_txt text; cur record; rc int; oc text; prev_oc text;
  k text; run_id bigint; t0 timestamptz := clock_timestamp(); c_done int := 0; c_retry int := 0; c_dead int := 0; c_stale int := 0; c_skip int := 0; c_taken int := 0;
  c_held int := 0; v_new_appr boolean;   -- B24: حجز تغيّر الموافقة لكتاب قائم في primary
  ok_re text := 'لا\s*مانع|لا يوجد تعارض|نفيدكم بالموافقة|تمت الموافقة|نوافق على|الموافقة على';
  act_re text := 'لا\s*مانع|لا يوجد (?:أي |اي )?تعارض|تمت الموافق[ةه]|تم الموافق[ةه]|نوافق|موافق مبدئياً?|مع الموافق[ةه]';
  no_re text := 'عدم الموافقة|نعتذر|يتعذر|نأسف|لا نوافق|لم يتم الموافق[ةه]';
begin
  if not pg_try_advisory_xact_lock(hashtext('wqx_process')) then return jsonb_build_object('busy', true); end if;
  perform set_config('wqx.hold_bookings', 'on', true);   -- م1: لا تغيير آلي على الحجوزات من هذا المسار
  insert into public.wqx_runs(kind, mode) values ('process', v_mode) returning id into run_id;
  for r in select * from public.wqx_raw where status in ('new', 'retry') and next_at <= now()
            order by coalesce(event_at, received_at), id limit greatest(least(p_limit, 2000), 1) for update skip locked loop
    c_taken := c_taken + 1;
    begin
      select * into st from public.wqx_state where doc_id = r.doc_id for update;
      if found and st.last_event_at is not null and r.event_at is not null and r.event_at < st.last_event_at then
        update public.wqx_raw set status = 'stale', processed_at = now(), last_error = null where id = r.id; c_stale := c_stale + 1; continue;
      end if;
      prev := coalesce((select v.snapshot from public.wqx_versions v where v.doc_id = r.doc_id order by v.ver desc limit 1), '{}');
      snap := prev || r.payload;                                                -- دمج جزئي: الحقل الغائب يبقى كما هو
      if not exists (select 1 from public.wqx_versions v where v.doc_id = r.doc_id and v.sha256 = r.sha256) then
        v_ver := coalesce(st.ver, 0) + 1;
        insert into public.wqx_versions(doc_id, ver, sha256, raw_id, event_at, snapshot) values (r.doc_id, v_ver, r.sha256, r.id, r.event_at, snap);
      else v_ver := coalesce(st.ver, (select max(v.ver) from public.wqx_versions v where v.doc_id = r.doc_id)); end if;

      select * into cur from public.watheqa_docs where id = r.doc_id;
      if v_mode = 'primary' then
        if cur.id is not null then
          -- B24: «الموافقة» المحسوبة لو طُبّق التحديث (مطابقة لتعبير UPDATE أدناه)
          v_new_appr := case when cur.dir = 'out' or cur.body is null and (snap ->> 'body') ~ '(يرجى|نرجو|برجاء) التكرم بالموافقة' or (snap ->> 'body') is not distinct from cur.body then cur.approval when snap ? 'body' then ((snap ->> 'body') ~ ok_re and (snap ->> 'body') !~ no_re or public.wq_scope(snap ->> 'body') is not null) else cur.approval end;
          if coalesce(v_new_appr, false) is distinct from coalesce(cur.approval, false) then
            -- تغيّر «الموافقة» لكتاب قائم: يُحجز للمراجعة البشرية بدل تطبيقه (نفس حماية wq_docs_merge في الظل). لا كتابة على الكتاب،
            --   فلا تعمل مشغّلاته (إشعارات/تصاريح/حجوزات) ولا تُطلق أحداث موافقة/رفض لهذه الدورة. الحمولة متوافقة مع wq_review_release.
            if not exists (select 1 from private.wq_review_hold h where h.doc_id = r.doc_id and h.decision is null
                             and coalesce(h.approval_to, false) = coalesce(v_new_appr, false)) then
              insert into private.wq_review_hold(doc_id, run_id, approval_from, approval_to, payload, doc_synced_at)
                values (r.doc_id, run_id, cur.approval, v_new_appr,
                  jsonb_build_object('no', snap ->> 'no', 'doc_date', snap ->> 'doc_date', 'to_whom', snap ->> 'to_whom', 'subj', snap ->> 'subj',
                    'body', snap ->> 'body', 'signer', snap ->> 'signer', 'status', snap ->> 'status', 'action_state', snap ->> 'action_state',
                    'created', snap ->> 'created', 'last_action', snap ->> 'last_action', 'actions', snap ->> 'actions', 'approval', v_new_appr),
                  cur.synced_at);
            end if;
            -- نقدّم الحالة ونعلّم الخام done دون أي كتابة على watheqa_docs (synced_at يبقى كما هو ليصحّ فحص القِدم في wq_review_release)
            insert into public.wqx_state(doc_id, dept, ver, last_sha, last_event_at, last_raw_id, updated_at)
              values (r.doc_id, r.dept, v_ver, r.sha256, r.event_at, r.id, now())
              on conflict (doc_id) do update set ver = greatest(wqx_state.ver, excluded.ver), last_sha = excluded.last_sha,
                last_event_at = greatest(wqx_state.last_event_at, excluded.last_event_at), last_raw_id = excluded.last_raw_id, updated_at = now();
            update public.wqx_raw set status = 'done', processed_at = now(), last_error = 'held:approval_change' where id = r.id;
            c_held := c_held + 1; continue;
          end if;
          update public.watheqa_docs w set no = coalesce(snap ->> 'no', w.no), doc_date = coalesce(snap ->> 'doc_date', w.doc_date), to_whom = coalesce(snap ->> 'to_whom', w.to_whom),
              subj = coalesce(snap ->> 'subj', w.subj), body = coalesce(snap ->> 'body', w.body), signer = coalesce(snap ->> 'signer', w.signer),
              status = coalesce(snap ->> 'status', w.status), action_state = coalesce(snap ->> 'action_state', w.action_state), created = coalesce(snap ->> 'created', w.created),
              last_action = coalesce(snap ->> 'last_action', w.last_action), actions = coalesce(snap ->> 'actions', w.actions),
              act_ok = case when snap ? 'actions' then (snap ->> 'actions') ~ act_re and (snap ->> 'actions') !~ no_re else w.act_ok end,
              approval = case when snap ? 'body' then ((snap ->> 'body') ~ ok_re and (snap ->> 'body') !~ no_re or public.wq_scope(snap ->> 'body') is not null) else w.approval end,
              refs = case when snap ? 'body' then coalesce((select array_agg(distinct x) from (select regexp_replace(h[1], '\s+', '', 'g') x from regexp_matches(snap ->> 'body', '(\d{4}\s*-\s*\d{4})', 'g') h) z), '{}') else w.refs end,
              links = case when snap ? 'links' then (select array_agg(x) from jsonb_array_elements_text(snap -> 'links') x) else w.links end,
              att_meta = case when snap ? 'att' then snap -> 'att' else w.att_meta end,
              att_text = case when snap ? 'att' and (snap -> 'att') is distinct from w.att_meta then case when jsonb_array_length(snap -> 'att') = 0 then '' end else w.att_text end,
              synced_at = now()
           where w.id = r.doc_id;
        else
          insert into public.watheqa_docs(id, no, doc_date, to_whom, subj, body, signer, status, action_state, created, last_action, sender, actions, act_ok, approval, links, att_meta, dept, synced_at)
          values (r.doc_id, snap ->> 'no', snap ->> 'doc_date', snap ->> 'to_whom', snap ->> 'subj', snap ->> 'body', snap ->> 'signer', snap ->> 'status', snap ->> 'action_state',
                  snap ->> 'created', snap ->> 'last_action', snap ->> 'sender', snap ->> 'actions',
                  case when snap ? 'actions' then (snap ->> 'actions') ~ act_re and (snap ->> 'actions') !~ no_re end,
                  case when snap ? 'body' then ((snap ->> 'body') ~ ok_re and (snap ->> 'body') !~ no_re or public.wq_scope(snap ->> 'body') is not null) end,
                  (select array_agg(x) from jsonb_array_elements_text(coalesce(snap -> 'links', '[]')) x), snap -> 'att', r.dept, now());
          get diagnostics rc = row_count;
          if rc = 0 then   -- رفضه wq_filter: يبقى أثره مع السبب بدل الضياع الصامت (ض2)
            update public.wqx_raw set status = 'skipped', processed_at = now(), last_error = 'filtered:wq_is_jaliyat' where id = r.id; c_skip := c_skip + 1; continue;
          end if;
        end if;
        select * into cur from public.watheqa_docs where id = r.doc_id;
      else  -- shadow: مقارنة للقراءة فقط مع ما كتبه المسار القديم
        for k in select unnest(array['subj', 'body', 'status', 'last_action', 'actions', 'att']) loop
          if snap ? k and cur.id is not null then
            if (case k when 'subj' then cur.subj when 'body' then md5(coalesce(cur.body, '')) when 'status' then cur.status when 'last_action' then cur.last_action
                       when 'actions' then md5(coalesce(cur.actions, '')) else coalesce(jsonb_array_length(cur.att_meta), -1)::text end)
               is distinct from
               (case k when 'subj' then snap ->> 'subj' when 'body' then md5(snap ->> 'body') when 'actions' then md5(snap ->> 'actions')
                       when 'att' then jsonb_array_length(snap -> 'att')::text else snap ->> k end) then
              insert into public.wqx_compare(doc_id, field, legacy, shadow) values (r.doc_id, k,
                case k when 'body' then 'md5:' || left(md5(coalesce(cur.body, '')), 8) when 'actions' then 'md5:' || left(md5(coalesce(cur.actions, '')), 8) when 'subj' then left(cur.subj, 80) when 'att' then coalesce(jsonb_array_length(cur.att_meta), -1)::text else left(case k when 'status' then cur.status else cur.last_action end, 80) end,
                case k when 'body' then 'md5:' || left(md5(snap ->> 'body'), 8) when 'actions' then 'md5:' || left(md5(snap ->> 'actions'), 8) when 'att' then jsonb_array_length(snap -> 'att')::text else left(snap ->> k, 80) end)
              on conflict (doc_id, field) do update set legacy = excluded.legacy, shadow = excluded.shadow, at = now();
            else delete from public.wqx_compare where doc_id = r.doc_id and field = k; end if;
          elsif cur.id is null and r.source <> 'backfill' then
            insert into public.wqx_compare(doc_id, field, legacy, shadow) values (r.doc_id, 'missing', null, 'new') on conflict (doc_id, field) do update set at = now();
          end if;
        end loop;
      end if;

      -- الاستخراج (من آخر صورة مدمجة + نص المرفقات المحفوظ)
      v_dir := coalesce(cur.dir, public.wqx_dir(snap ->> 'signer', snap ->> 'to_whom'));
      att_txt := cur.att_text;
      ex := public.wqx_outcome(concat_ws(' ', snap ->> 'body', snap ->> 'actions', att_txt), v_dir);
      fl := public.wqx_fields(snap ->> 'subj', snap ->> 'body', snap ->> 'actions', att_txt, snap ->> 'doc_date')
            || jsonb_strip_nulls(jsonb_build_object('letter_no', case when snap ? 'no' then jsonb_build_object('v', snap ->> 'no', 'src', 'structured') end,
                 'letter_date', case when snap ? 'doc_date' then jsonb_build_object('v', snap ->> 'doc_date', 'src', 'structured') end,
                 'entity', case when coalesce(snap ->> 'sender', snap ->> 'signer') is not null then jsonb_build_object('v', left(coalesce(snap ->> 'sender', snap ->> 'signer'), 160), 'src', 'structured') end,
                 'rules', ex -> 'rules'));
      prev_oc := (select x.outcome from public.wqx_extract x where x.doc_id = r.doc_id order by x.ver desc limit 1);
      insert into public.wqx_extract(doc_id, ver, dept, dir, outcome, confidence, basis, fields, engine)
        values (r.doc_id, v_ver, r.dept, v_dir, ex ->> 'outcome', (ex ->> 'confidence')::numeric, 'text', fl, 'wqx-rules-1')
        on conflict (doc_id, ver) do update set outcome = excluded.outcome, confidence = excluded.confidence, fields = excluded.fields, dir = excluded.dir, engine = excluded.engine;
      oc := ex ->> 'outcome';
      if v_dir = 'in' and coalesce(snap ->> 'body', '') <> '' and ((ex ->> 'confidence')::numeric < 0.7) and public.wq_is_jaliyat(snap ->> 'subj', snap ->> 'body') then
        insert into public.wqx_review(kind, doc_id, ref, dept, reason, score, payload)
          values ('outcome', r.doc_id, '', r.dept, case when oc = 'غير حاسم' then 'لم تُحسم نتيجة الرد آليًا' else 'نتيجة الرد غير مؤكدة' end, (ex ->> 'confidence')::numeric, jsonb_build_object('outcome', oc))
          on conflict (kind, doc_id, ref) do update set score = excluded.score, payload = excluded.payload where wqx_review.state = 'open';
      end if;
      insert into public.wqx_tokens(doc_id, dept, dir, d, toks)
        values (r.doc_id, r.dept, v_dir, case when (snap ->> 'doc_date') ~ '^\d{2}/\d{2}/\d{4}' then to_date(substring(snap ->> 'doc_date' from '^\d{2}/\d{2}/\d{4}'), 'DD/MM/YYYY') end, public.wq_tok(snap ->> 'subj'))
        on conflict (doc_id) do update set dir = excluded.dir, d = excluded.d, toks = excluded.toks;
      perform public.wqx_link_doc(snap || jsonb_build_object('id', r.doc_id), r.dept);

      if r.source <> 'backfill' then
        if st.doc_id is null then perform public.wqx_event('doc_new', 'doc_new:' || r.doc_id, r.doc_id, r.dept, jsonb_build_object('no', snap ->> 'no', 'dir', v_dir)); end if;
        if v_dir = 'in' and oc is distinct from prev_oc and oc not in ('غير حاسم', 'طلب', 'داخلي') then
          perform public.wqx_event(case oc when 'موافقة' then 'approval' when 'عدم موافقة' then 'refusal' when 'مشروطة' then 'conditional' when 'موافقة جزئية' then 'conditional' when 'استكمال' then 'needs_completion'
                                           when 'تعديل' then 'needs_change' when 'إلغاء' then 'cancelled' when 'تمديد' then 'extension' else 'referral' end,
                                   'outcome:' || r.doc_id || ':' || oc, r.doc_id, r.dept, jsonb_build_object('no', snap ->> 'no', 'outcome', oc, 'confidence', ex -> 'confidence', 'basis', 'text'));
        end if;
        if jsonb_array_length(coalesce(r.payload -> 'att', '[]')) > 0 and (prev -> 'att') is distinct from (r.payload -> 'att') then
          perform public.wqx_event('att_new', 'att:' || r.doc_id || ':' || md5((r.payload -> 'att')::text), r.doc_id, r.dept, jsonb_build_object('no', snap ->> 'no', 'n', jsonb_array_length(r.payload -> 'att')));
        end if;
        if r.payload ? 'status' and (prev ->> 'status') is distinct from (r.payload ->> 'status') and prev <> '{}' then
          perform public.wqx_event('status_change', 'status:' || r.doc_id || ':' || md5(coalesce(r.payload ->> 'status', '') || coalesce(r.payload ->> 'last_action', '')), r.doc_id, r.dept,
                                   jsonb_build_object('no', snap ->> 'no', 'status', left(r.payload ->> 'status', 60)));
        end if;
      end if;

      insert into public.wqx_state(doc_id, dept, ver, last_sha, last_event_at, last_raw_id, updated_at)
        values (r.doc_id, r.dept, v_ver, r.sha256, r.event_at, r.id, now())
        on conflict (doc_id) do update set ver = greatest(wqx_state.ver, excluded.ver), last_sha = excluded.last_sha,
          last_event_at = greatest(wqx_state.last_event_at, excluded.last_event_at), last_raw_id = excluded.last_raw_id, updated_at = now();
      update public.wqx_raw set status = 'done', processed_at = now(), last_error = null where id = r.id;
      c_done := c_done + 1;
    exception when others then
      -- بلا نص كتاب: رمز الخطأ ورسالته المختصرة فقط
      update public.wqx_raw set attempts = attempts + 1,
          status = case when attempts + 1 >= maxa then 'dead' else 'retry' end,
          next_at = now() + make_interval(mins => least(power(2, attempts + 1)::int, 360)),
          last_error = sqlstate || ': ' || left(sqlerrm, 200)
       where id = r.id;
      if (select status from public.wqx_raw where id = r.id) = 'dead' then
        c_dead := c_dead + 1;
        perform public.wqx_event('alert_dead', 'alert_dead:' || r.id, r.doc_id, r.dept, jsonb_build_object('msg',
          case when public.wqx_doc_visible(r.doc_id) then 'كتاب ' || r.doc_id || ' في طابور الفشل' else 'كتاب غير متعلق بالجاليات في طابور الفشل' end));
      else c_retry := c_retry + 1; end if;
    end;
  end loop;
  perform set_config('wqx.hold_bookings', '', true);
  update public.wqx_runs set finished_at = clock_timestamp(), taken = c_taken, done = c_done, retried = c_retry, dead = c_dead, stale = c_stale, skipped = c_skip,
         note = case when c_held > 0 then 'held=' || c_held else note end,
         ms = (extract(epoch from clock_timestamp() - t0) * 1000)::int where id = run_id;
  return jsonb_build_object('taken', c_taken, 'done', c_done, 'retry', c_retry, 'dead', c_dead, 'stale', c_stale, 'skipped', c_skip, 'held', c_held, 'mode', v_mode,
                            'ms', (extract(epoch from clock_timestamp() - t0) * 1000)::int);
end $function$;
CREATE OR REPLACE FUNCTION public.wqx_rows(p_dept text)
 RETURNS TABLE(id text, no text, doc_date text, d date, subj text, dir text, kind text, status text, outcome text, confidence numeric, confirmed text, att integer, parent text, replies integer, expires text, review boolean, acts integer, track text, synced_at timestamp with time zone, last_action text, att_text_ok boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select w.id, w.no, w.doc_date,
         case when w.doc_date ~ '^\d{2}/\d{2}/\d{4}' then to_date(substring(w.doc_date from '^\d{2}/\d{2}/\d{4}'), 'DD/MM/YYYY') end,
         left(w.subj, 220), w.dir, w.kind, left(w.status, 60), x.outcome, x.confidence, x.confirmed_outcome,
         coalesce(jsonb_array_length(case when jsonb_typeof(w.att_meta) = 'array' then w.att_meta end), 0),
         w.parent,
         (select count(*)::int from public.watheqa_docs c where c.parent = w.id and c.dept = w.dept)
           + (select count(*)::int from public.wqx_links l where l.parent_id = w.id and l.state in ('confirmed', 'confirmed_auto')
                and not exists (select 1 from public.watheqa_docs c2 where c2.id = l.child_id and c2.parent = w.id)),
         x.fields -> 'expires' ->> 'v',
         exists (select 1 from public.wqx_review r where r.doc_id = w.id and r.state = 'open'),
         (select count(*)::int from public.acts a where a.dept = w.dept and a.data ->> 'doc' = w.no),
         (select t.state from public.wq_track t where t.wq_id = w.id),
         w.synced_at, left(w.last_action, 40), w.att_text is not null
    from public.watheqa_docs w left join public.wqx_latest x on x.doc_id = w.id
   where w.dept = p_dept and public.wq_is_jaliyat(w.subj, w.body) $function$;

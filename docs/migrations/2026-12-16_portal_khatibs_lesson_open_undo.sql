-- v389: المساجد والخطباء عند المنسق، وفتح تسجيل الدرس حسب الموافقة والتصريح أو بموافقة القسم على طلب، والتراجع عن تسجيل لم يطّلع عليه القسم (لا حذف). مطبّق على الإنتاج 16/12/2026.
alter table public.rec_requests add column if not exists asked_by uuid, add column if not exists reason text, add column if not exists decided_by uuid, add column if not exists decided_at timestamptz;

CREATE OR REPLACE FUNCTION public.act_exec(p_ids text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with ev as (
    select p.act_id id, c.day, 'checkin' src from permit_checkins c join permits p on p.id = c.permit_id
      where c.held and p.act_id is not null and (p_ids is null or p.act_id = any(p_ids))
    union all
    select r.act_id, coalesce((r.recorded_at at time zone 'Asia/Kuwait')::date, r.fri), 'rec' from sermon_recs r
      where r.kind = 'lesson' and r.act_id is not null and not coalesce(r.proof ? 'withdrawn', false) and coalesce(r.proof->>'check', '') <> 'low' and (r.status = 'done' or coalesce(r.secs, 0) > 0) and (p_ids is null or r.act_id = any(p_ids)))
  select coalesce(jsonb_object_agg(id, jsonb_build_object('n', n, 'last', last, 'src', src)), '{}'::jsonb)
  from (select id, count(distinct day)::int n, max(day) last, jsonb_agg(distinct src) src from ev where day is not null group by id) s $function$
;

CREATE OR REPLACE FUNCTION public.jl_rec_full(p_secs integer, p_proof jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
  select coalesce(p_secs, 0) >= 300 and coalesce(p_proof->>'check', '') = '' and not coalesce(p_proof ? 'withdrawn', false) $function$
;

CREATE OR REPLACE FUNCTION public.jlm_portal_lesson_start(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s, true); ac acts; t date := (now() at time zone 'Asia/Kuwait')::date; dw int := extract(dow from (now() at time zone 'Asia/Kuwait'))::int; tid uuid; mos text; rs jsonb;
begin
  select * into ac from acts where id = p->>'act' and (data->>'comm' = a.comm or (a.role = 'شيخ' and data->>'comm' = pa_family(a.comm))) and coalesce(data->>'status','') not in ('ملغى','موقوف','مكتمل');
  if not pa_rec_ok(a, 'lesson', null, p->>'act') then return jsonb_build_object('ok',false,'msg','رابط التسجيل لدرس آخر'); end if;
  if ac.id is null or (a.role = 'شيخ' and not pa_lect_match(ac.data->>'lect', a.name)) then return jsonb_build_object('ok',false,'msg','اختر الدرس من قائمة دروسك'); end if;
  rs := public.lesson_rec_state(ac.id);
  if not coalesce((rs->>'ok')::boolean, false) then return jsonb_build_object('ok', false, 'need_open', true, 'msg', case rs->>'why' when 'ended' then 'انتهت موافقة هذا الدرس' when 'permit' then 'لم يصدر تصريح هذا الدرس بعد' when 'soon' then 'لم تبدأ مدة موافقة هذا الدرس' else 'لا توجد موافقة مسجلة لهذا الدرس' end || '، ويمكنك طلب فتح التسجيل من القسم'); end if;
  if not coalesce((rs->>'any_day')::boolean, false) and not (coalesce((ac.data->>'daily')::boolean, false) or (ac.data->'days') @> to_jsonb(dw)) then
    return jsonb_build_object('ok',false,'msg','التسجيل متاح في يوم هذا الدرس فقط'); end if;
  if exists (select 1 from sermon_recs where act_id = ac.id and kind = 'lesson' and fri = t and jl_rec_full(secs, proof)) then
    return jsonb_build_object('ok',false,'msg','سُجّل هذا الدرس اليوم، ولا يمكن تسجيله مرة ثانية'); end if;
  if (select count(*) from sermon_tickets where account_id = a.id and kind = 'lesson' and fri = t) >= 10 then
    return jsonb_build_object('ok',false,'msg','تجاوزت عدد المحاولات اليوم'); end if;
  mos := coalesce((select m->>'name' from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'id' = ac.data->>'mosque'), ac.data->>'mosRaw', '');
  insert into sermon_tickets(account_id, comm, mosque, fri, closes, kind, act_id) values (a.id, a.comm, mos, t, now() + interval '75 minutes', 'lesson', ac.id) returning id into tid;
  return jsonb_build_object('ok', true, 'ticket', tid, 'now', now(), 'closes', now() + interval '75 minutes', 'mosque', mos);
end $function$
;

CREATE OR REPLACE FUNCTION public.jlm_portal_me_recreqs(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s);
begin return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', label, 'due', due) order by created_at), '[]') from rec_requests where comm = a.comm and status = 'open' and asked_by is null); end $function$
;

CREATE OR REPLACE FUNCTION public.jlm_portal_me_sermons(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s, true);
begin return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'withdrawn', coalesce(proof ? 'withdrawn', false), 'undo', reviewed_at is null and not coalesce(proof ? 'withdrawn', false) and (account_id = a.id or a.role in ('منسق', 'نائب')), 'khatib', khatib, 'mosque', mosque, 'fri', fri, 'at', created_at, 'kind', kind, 'started', coalesce(proof->>'started', recorded_at::text), 'secs', secs, 'reviewed', reviewed_at is not null, 'note', review_note, 'noted_at', reviewed_at) order by created_at desc), '[]')
  from (select * from sermon_recs where comm = a.comm and (a.role <> 'شيخ' or account_id = a.id) order by created_at desc limit 20) x); end $function$
;

CREATE OR REPLACE FUNCTION public.lesson_rec_state(p_act text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare ac public.acts; t date := (now() at time zone 'Asia/Kuwait')::date; st text; ap date; pm boolean; q public.rec_requests;
begin
  select * into ac from public.acts where id = p_act; if ac.id is null then return jsonb_build_object('ok', false, 'why', 'none'); end if;
  select * into q from public.rec_requests where act_id = p_act and status in ('open', 'asked') and asked_by is not null and (status = 'asked' or due is null or due >= t) order by (status = 'open') desc, created_at desc limit 1;
  if q.status = 'open' then return jsonb_build_object('ok', true, 'any_day', true, 'due', q.due); end if;
  st := public.act_effective_status(ac.data, ac.dept); ap := public.permit_appr_date(ac.data->>'doc');
  pm := exists (select 1 from public.permits p where p.act_id = p_act and not coalesce(p.revoked, false) and p.until >= t and coalesce(nullif(p.data->>'date', '')::date, t) <= t);
  return case when st in ('ملغى', 'مؤجل', 'منتهٍ', 'مكتمل') then jsonb_build_object('ok', false, 'why', 'ended')
    when pm then jsonb_build_object('ok', true)
    when coalesce(ac.data->>'doc', '') = '' or ap is null then jsonb_build_object('ok', false, 'why', 'approval')
    when st = 'قادم' then jsonb_build_object('ok', false, 'why', 'soon')
    /* ما وُوفق عليه قبل بداية احتساب التصاريح لا يُطلب له تصريح */
    when ap >= coalesce(public.permit_epoch_day(), '2000-01-01') then jsonb_build_object('ok', false, 'why', 'permit')
    else jsonb_build_object('ok', true) end || jsonb_build_object('asked', q.id is not null);
end $function$
;

CREATE OR REPLACE FUNCTION public.portal_me_khatibs(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.portal_accounts := public.pa_acc(p_s); fam text;
begin
  if a.dept <> 'com_m' or a.role not in ('منسق', 'نائب', 'القسم') then return jsonb_build_object('ok', false); end if;
  fam := nullif(public.pa_family(a.comm), '');
  return jsonb_build_object('ok', true, 'items', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'mosque', k.data->>'mosque', 'area', k.data->>'area', 'gov', k.data->>'gov', 'pri', nullif(btrim(coalesce(k.data->>'pri', '')), ''), 'bak', nullif(btrim(coalesce(k.data->>'bak', '')), ''),
      'shared', k.data->>'comm' is distinct from a.comm, 'pph', case when k.data->>'comm' = a.comm then nullif(k.data->>'pph', '') end, 'bph', case when k.data->>'comm' = a.comm then nullif(k.data->>'bph', '') end,
      'swaps', (select coalesce(jsonb_agg(jsonb_build_object('fri', s.fri, 'name', s.sub_name) order by s.fri), '[]') from public.khatib_swaps s where s.kh_id = k.id::text and s.fri >= (now() at time zone 'Asia/Kuwait')::date)) order by (k.data->>'comm' = a.comm) desc, k.data->>'gov', k.data->>'mosque'), '[]')
    from public.khatibs k where k.dept = a.dept and k.data->>'comm' in (a.comm, fam) and coalesce(k.data->>'status', '') not in ('موقوف', 'ملغى')));
end $function$
;

CREATE OR REPLACE FUNCTION public.portal_me_lesson_rec(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.portal_accounts := public.pa_acc(p_s, true);
begin
  if a.dept <> 'com_m' then return '{}'::jsonb; end if;
  return (select coalesce(jsonb_object_agg(x->>'id', public.lesson_rec_state(x->>'id')), '{}') from jsonb_array_elements(coalesce(public.portal_me(p_s)->'acts', '[]')) x);
end $function$
;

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
end $function$
;

CREATE OR REPLACE FUNCTION public.portal_me_sermon_undo(p_s text, p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.portal_accounts := public.pa_acc(p_s, true); r public.sermon_recs;
begin
  select * into r from public.sermon_recs where id = p_id for update;
  if r.id is null or r.comm is distinct from a.comm or (r.account_id is distinct from a.id and a.role not in ('منسق', 'نائب')) then return jsonb_build_object('ok', false, 'msg', 'التسجيل غير موجود'); end if;
  if r.reviewed_at is not null then return jsonb_build_object('ok', false, 'msg', 'اطّلع القسم على التسجيل، ولا يمكن التراجع عنه'); end if;
  if r.proof ? 'withdrawn' then return jsonb_build_object('ok', true); end if;
  update public.sermon_recs set proof = coalesce(proof, '{}') || jsonb_build_object('withdrawn', now(), 'withdrawn_by', a.name) where id = p_id;
  perform public.notify_team('sermon_rec', 'تراجع المنسق عن تسجيل', a.comm || '، ' || coalesce(r.khatib, '') || ' · ' || coalesce(r.mosque, ''), '#sermrec', null);
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.rec_open_decide(p_id uuid, p_ok boolean, p_due date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.rec_requests; t date := (now() at time zone 'Asia/Kuwait')::date; d date;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into r from public.rec_requests where id = p_id and status = 'asked' and asked_by is not null for update;
  if r.id is null or r.dept is distinct from public.cur_dept() or not coalesce(public.dept_ok(r.dept), false) then raise exception 'الطلب غير موجود أو تمت معالجته'; end if;
  d := greatest(coalesce(p_due, r.due, t), t); if d > t + 31 then raise exception 'اختر يومًا خلال شهر'; end if;
  update public.rec_requests set status = case when p_ok then 'open' else 'rejected' end, due = d, decided_by = auth.uid(), decided_at = now() where id = p_id;
  perform public.portal_notify(r.comm, case when p_ok then 'فُتح تسجيل الدرس' else 'لم يُوافق على فتح التسجيل' end, r.label || case when p_ok then ' · متاح حتى ' || to_char(d, 'DD/MM/YYYY') else '' end);
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.rec_open_done_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin if new.act_id is not null then update public.rec_requests set status = 'done', rec_id = new.id where act_id = new.act_id and status = 'open' and asked_by is not null; end if; return new; end $function$
;

CREATE OR REPLACE FUNCTION public.rec_open_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if public.my_role() is null then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'comm', r.comm, 'label', r.label, 'due', r.due, 'reason', r.reason, 'status', r.status, 'at', r.created_at, 'by', (select name from public.portal_accounts p where p.id = r.asked_by), 'act', r.act_id, 'why', public.lesson_rec_state(r.act_id)->>'why') order by r.created_at desc), '[]')
    from public.rec_requests r where r.dept = public.cur_dept() and public.dept_ok(r.dept) and r.asked_by is not null and r.status = 'asked');
end $function$
;

drop trigger if exists rec_open_done on public.sermon_recs;
create trigger rec_open_done after insert on public.sermon_recs for each row execute function public.rec_open_done_trg();
revoke all on function public.portal_me_khatibs(text), public.lesson_rec_state(text), public.portal_me_lesson_rec(text), public.portal_me_rec_ask(text, text, date, text), public.rec_open_list(), public.rec_open_decide(uuid, boolean, date), public.rec_open_done_trg(), public.portal_me_sermon_undo(text, uuid), public.jlm_portal_me_sermons(text), public.jlm_portal_me_recreqs(text), public.jlm_portal_lesson_start(text, jsonb) from public, anon;
grant execute on function public.portal_me_khatibs(text), public.portal_me_lesson_rec(text), public.portal_me_rec_ask(text, text, date, text), public.portal_me_sermon_undo(text, uuid) to anon, authenticated, jl_portal;
grant execute on function public.rec_open_list(), public.rec_open_decide(uuid, boolean, date) to authenticated;

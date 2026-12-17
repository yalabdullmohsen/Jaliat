-- استرجاع تقرير الخطبة كما كان لحظة حذفه (18/12/2026): الجدول (كان فارغًا) ودواله وصلاحياتها، والدالتان العامتان بسطر التقرير.
-- الإرسال كان مغلقًا في portal_me_sreport منذ v409؛ نصها المفتوح في 2026-12-02_women_section.sql. والواجهة في سجل git قبل v409 (portal-sreport.js وadd186).
set check_function_bodies = off;
create table public.sermon_reports (
  id bigint generated always as identity constraint sermon_reports_pkey primary key,
  client_key text not null constraint sermon_reports_client_key_key unique constraint sermon_reports_client_key_check check (client_key ~ '^[A-Za-z0-9-]{16,64}$'),
  account_id uuid not null constraint sermon_reports_account_id_fkey references public.portal_accounts(id),
  comm text not null, lang text, coord text,
  kind text not null constraint sermon_reports_kind_check check (kind in ('خطبة جمعة', 'نشاط')),
  khatib text not null constraint sermon_reports_khatib_check check (length(btrim(khatib)) between 3 and 120),
  civil text not null constraint sermon_reports_civil_check check (civil ~ '^[1-3][0-9]{11}$'),
  mosque text not null constraint sermon_reports_mosque_check check (length(btrim(mosque)) between 2 and 160),
  area text, gov text, day date not null,
  title text not null constraint sermon_reports_title_check check (length(btrim(title)) between 3 and 200),
  data jsonb not null default '{}', status text not null default 'جديد' constraint sermon_reports_status_check check (status in ('جديد', 'معتمد', 'ملاحظة')),
  review jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create unique index sermon_reports_one_friday on public.sermon_reports (comm, mosque, day) where kind = 'خطبة جمعة';
create index sermon_reports_day on public.sermon_reports (day desc);
create index sermon_reports_account_id_idx on public.sermon_reports (account_id);
alter table public.sermon_reports enable row level security;
revoke all on public.sermon_reports from public, anon, authenticated;
grant select on public.sermon_reports to jl_portal; grant all on public.sermon_reports to service_role;
create policy jl_portal_all on public.sermon_reports to jl_portal using (true) with check (true);
create policy jl_portal_no_insert on public.sermon_reports as restrictive for insert to jl_portal with check (false);
create policy jl_portal_no_update on public.sermon_reports as restrictive for update to jl_portal using (false);
create policy jl_portal_no_delete on public.sermon_reports as restrictive for delete to jl_portal using (false);

-- sr_civil_ok(text) owner=postgres md5=6fd4ee38a631cd774140037256ec39ac
CREATE OR REPLACE FUNCTION public.sr_civil_ok(c text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
begin
  if c is null or c !~ '^[1-3][0-9]{11}$' then return false; end if;
  perform make_date((case left(c, 1) when '1' then 1800 when '2' then 1900 else 2000 end) + substr(c, 2, 2)::int, substr(c, 4, 2)::int, substr(c, 6, 2)::int);
  return true;
exception when others then return false;
end $function$
;
revoke all on function public.sr_civil_ok(text) from public, anon, authenticated;
grant execute on function public.sr_civil_ok(text) to service_role;

-- sr_int(jsonb,text,integer,integer,text) owner=postgres md5=248cd81fb5d294fe96c2215e31421e28
CREATE OR REPLACE FUNCTION public.sr_int(j jsonb, k text, lo integer, hi integer, msg text)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare v text := nullif(btrim(coalesce(j->>k, '')), ''); n int;
begin
  if v is null then return null; end if;
  if v !~ '^[0-9]{1,7}$' then raise exception '%', msg; end if;
  n := v::int; if n < lo or n > hi then raise exception '%', msg; end if; return n;
end $function$
;
revoke all on function public.sr_int(jsonb,text,integer,integer,text) from public, anon, authenticated;
grant execute on function public.sr_int(jsonb,text,integer,integer,text) to service_role;

-- sr_items(jsonb) owner=postgres md5=5f1ac4ac8a2ca674408663e379b046f7
CREATE OR REPLACE FUNCTION public.sr_items(j jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(left(btrim(x), 300)), '[]'::jsonb) from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) x where btrim(x) <> '' $function$
;
revoke all on function public.sr_items(jsonb) from public, anon, authenticated;
grant execute on function public.sr_items(jsonb) to service_role;

-- sr_media(portal_accounts,jsonb,jsonb) owner=postgres md5=bd25142805f9cbf50366f07bc8fd5d60
CREATE OR REPLACE FUNCTION public.sr_media(a portal_accounts, j jsonb, cur jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m jsonb; x text; k text; pst text; tg text; d int; out jsonb := coalesce(cur, '[]'::jsonb); who text := case when a.role = 'شيخ' then 'خطيب' else 'منسق' end;
begin
  for m in select v from jsonb_array_elements(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) v loop
    if jsonb_typeof(m) = 'string' then m := jsonb_build_object('path', m #>> '{}'); end if;
    x := m->>'path'; pst := nullif(m->>'poster', ''); tg := nullif(m->>'tag', '');
    k := case when x ~ '\.(jpg|jpeg|png|webp|heic)$' then 'image' when x ~ '\.(mp4|mov)$' then 'video' end;
    if x is null or k is null or not sr_path_ok(a, x) then raise exception 'صورة أو مقطع غير صالح، أعيدوا رفعه'; end if;
    if pst is not null and (pst !~ '\.(jpg|jpeg|png|webp)$' or not sr_path_ok(a, pst)) then raise exception 'صورة المقطع غير صالحة'; end if;
    if tg is not null and tg not in ('خطيب', 'حضور', 'درس', 'أخرى') then raise exception 'الوسم غير صحيح'; end if;
    d := case when (m->>'dur') ~ '^[0-9]{1,5}$' and (m->>'dur')::int <= 10800 then (m->>'dur')::int end;
    if not exists (select 1 from jsonb_array_elements(out) e where e->>'path' = x) then
      out := out || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('path', x, 'kind', k, 'tag', tg, 'dur', case when k = 'video' then d end,
        'poster', case when k = 'video' then pst end, 'by', who, 'name', a.name, 'at', now())));
    end if;
  end loop;
  if jsonb_array_length(out) > 30 then raise exception 'الصور والمقاطع أكثر من المسموح (30)'; end if;
  return out;
end $function$
;
revoke all on function public.sr_media(portal_accounts,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.sr_media(portal_accounts,jsonb,jsonb) to service_role;

-- sr_notify() owner=postgres md5=92de411395c7498e69e2694fb0406665
CREATE OR REPLACE FUNCTION public.sr_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform notify_team('sermon_report', 'تقرير ' || coalesce(new.kind, 'خطبة') || ' جديد من بوابة إنجاز', coalesce(new.comm, '') || ' · ' || coalesce(new.khatib, '') || ' · ' || coalesce(new.mosque, ''), '#portal', null);
  return null;
end $function$
;
revoke all on function public.sr_notify() from public, anon, authenticated;
grant execute on function public.sr_notify() to service_role;

-- sr_path_ok(portal_accounts,text) owner=postgres md5=98fbe420706c2e00ad4cdb0f31fd59fc
CREATE OR REPLACE FUNCTION public.sr_path_ok(a portal_accounts, x text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(x ~ '^portal/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{2,4}$'
    and exists (select 1 from portal_accounts o where o.id::text = split_part(x, '/', 2) and o.comm = a.comm and (o.active or o.id = a.id)), false) $function$
;
revoke all on function public.sr_path_ok(portal_accounts,text) from public, anon, authenticated;
grant execute on function public.sr_path_ok(portal_accounts,text) to service_role;

-- jlm_portal_me_sreport_ctx(text) owner=postgres md5=d403a05a3fef1077cec1b24109207a0b
CREATE OR REPLACE FUNCTION public.jlm_portal_me_sreport_ctx(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); sh boolean := a.role = 'شيخ'; fam text := nullif(pa_family(a.comm), '');
begin
  return jsonb_build_object('ok', true, 'comm', a.comm,
    'coord', case when sh then (select c.name from portal_accounts c where c.comm = a.comm and c.dept = a.dept and c.role = 'منسق' and c.active order by c.created_at limit 1) else a.name end,
    'self', sh and sr_civil_ok(a.civil),
    'lang', (select x->>'lang' from refs r, jsonb_array_elements(r.data->'list') x where r.id = public.jl_ref('comms') and x->>'name' = a.comm limit 1),
    'mosques', (select coalesce(jsonb_agg(m order by m->>'name'), '[]') from (
        select distinct on (name) jsonb_build_object('name', name, 'area', area, 'gov', gov) m, name from (
          select k.data->>'mosque' name, k.data->>'area' area, k.data->>'gov' gov, 1 o from khatibs k where k.dept = a.dept and coalesce(k.data->>'mosque', '') <> ''
            and case when sh then a.civil in (k.data->>'pid', k.data->>'bid') or pa_lect_match(k.data->>'pri', a.name) or pa_lect_match(k.data->>'bak', a.name)
              or exists (select 1 from khatib_swaps w where w.kh_id = k.id and w.sub_cid = a.civil and w.fri >= (now() at time zone 'Asia/Kuwait')::date - 120) else k.data->>'comm' in (a.comm, fam) end
          union all select s.mosque, s.area, s.gov, 2 from sermon_reports s where s.comm = a.comm and (not sh or s.civil = a.civil)) u order by name, o) q),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'day', s.day, 'mosque', s.mosque, 'area', s.area, 'gov', s.gov,
        'khatib', s.khatib, 'civil_tail', right(s.civil, 4), 'title', s.title, 'status', s.status, 'note', s.review->>'note', 'data', s.data - 'files' - 'media', 'media_n', jsonb_array_length(coalesce(s.data->'media', '[]')), 'files_n', jsonb_array_length(coalesce(s.data->'files', '[]'))) order by s.day desc, s.id desc), '[]')
      from (select * from sermon_reports x where x.comm = a.comm and (not sh or x.civil = a.civil) order by x.day desc, x.id desc limit 20) s));
end $function$
;
revoke all on function public.jlm_portal_me_sreport_ctx(text) from public, anon, authenticated;
grant execute on function public.jlm_portal_me_sreport_ctx(text) to service_role;

-- jlm_portal_me_sreport_media(text,bigint,jsonb) owner=postgres md5=658869e254b2551500c3b2172732fd7f
CREATE OR REPLACE FUNCTION public.jlm_portal_me_sreport_media(p_s text, p_id bigint, p_media jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); r sermon_reports; ph jsonb;
begin
  select * into r from sermon_reports where id = p_id and comm = a.comm for update;
  if not found then raise exception 'التقرير غير موجود'; end if;
  if a.role = 'شيخ' and not pa_lect_match(r.khatib, a.name) then raise exception 'هذا التقرير لخطيب آخر'; end if;
  if r.status = 'معتمد' then raise exception 'اعتُمد التقرير، فلا تُضاف إليه صور'; end if;
  if jsonb_typeof(p_media) <> 'array' or jsonb_array_length(p_media) = 0 then raise exception 'اختر صورة أو مقطعًا واحدًا على الأقل'; end if;
  ph := sr_media(a, p_media, r.data->'media');
  update sermon_reports set data = jsonb_set(data, '{media}', ph), updated_at = now() where id = r.id;
  return jsonb_build_object('ok', true, 'media_n', jsonb_array_length(ph));
end $function$
;
revoke all on function public.jlm_portal_me_sreport_media(text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.jlm_portal_me_sreport_media(text,bigint,jsonb) to service_role;

-- jlm_portal_me_sreport(text,jsonb) owner=postgres md5=4f96be3d5acca0fbfd844ccb0b0c4a94
CREATE OR REPLACE FUNCTION public.jlm_portal_me_sreport(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); ex sermon_reports; k text := btrim(coalesce(p->>'key', '')); knd text := p->>'kind';
  civ text := regexp_replace(coalesce(p->>'civil', ''), '\D', '', 'g'); d date; f1 jsonb := sr_items(p->'first'); f2 jsonb := sr_items(p->'second');
  fl jsonb; ph jsonb; tr text := coalesce(nullif(p->>'trans', ''), 'لا'); dt jsonb; nid bigint;
begin
  if k !~ '^[A-Za-z0-9-]{16,64}$' then raise exception 'تعذّر تجهيز الإرسال، أعد فتح النموذج'; end if;
  /* v409: الخطيب يرسل تقريره باسمه ورقمه المدني من حسابه، لا باسم غيره */
  if a.role = 'شيخ' then
    p := p || jsonb_build_object('khatib', a.name, 'copy_of', null);
    if sr_civil_ok(a.civil) then civ := a.civil; end if;
  end if;
  select * into ex from sermon_reports where client_key = k;
  if found then
    if ex.comm <> a.comm or (a.role = 'شيخ' and ex.account_id is distinct from a.id) then raise exception 'تعذّر الإرسال'; end if;
    return jsonb_build_object('ok', true, 'id', ex.id, 'dup', true);
  end if;
  if knd is null or knd not in ('خطبة جمعة', 'نشاط') then raise exception 'اختر نوع التقرير'; end if;
  if length(btrim(coalesce(p->>'khatib', ''))) < 3 then raise exception 'اكتب اسم الخطيب كاملًا'; end if;
  if civ = '' and (p->>'copy_of') ~ '^[0-9]+$' then
    select s.civil into civ from sermon_reports s where s.id = (p->>'copy_of')::bigint and s.comm = a.comm and s.khatib = btrim(p->>'khatib');
    civ := coalesce(civ, '');
  end if;
  if not sr_civil_ok(civ) then raise exception 'الرقم المدني للخطيب غير صحيح: 12 رقمًا'; end if;
  if length(btrim(coalesce(p->>'mosque', ''))) < 2 then raise exception 'اختر المسجد'; end if;
  begin d := (p->>'day')::date; exception when others then d := null; end;
  if d is null then raise exception 'اختر تاريخ الخطبة'; end if;
  if d > (now() at time zone 'Asia/Kuwait')::date or d < (now() at time zone 'Asia/Kuwait')::date - 120 then raise exception 'تاريخ الخطبة خارج المدة المسموحة'; end if;
  if knd = 'خطبة جمعة' and extract(isodow from d) <> 5 then raise exception 'تاريخ خطبة الجمعة يجب أن يوافق يوم جمعة'; end if;
  if length(btrim(coalesce(p->>'title', ''))) < 3 then raise exception 'اكتب عنوان الخطبة'; end if;
  if jsonb_array_length(f1) = 0 then raise exception 'أضف عنصرًا واحدًا على الأقل في الخطبة الأولى'; end if;
  if knd = 'خطبة جمعة' and jsonb_array_length(f2) = 0 then raise exception 'أضف عنصرًا واحدًا على الأقل في الخطبة الثانية'; end if;
  if tr not in ('كاملة', 'ملخص', 'لا') then raise exception 'اختر حالة الترجمة'; end if;
  select coalesce(jsonb_agg(x), '[]') into fl from jsonb_array_elements_text(case when jsonb_typeof(p->'files') = 'array' then p->'files' else '[]' end) x;
  if exists (select 1 from jsonb_array_elements_text(fl) x where not sr_path_ok(a, x)) then raise exception 'مرفق غير صالح، أعد رفعه'; end if;
  if jsonb_array_length(fl) > 30 then raise exception 'المرفقات أكثر من المسموح (30)'; end if;
  ph := sr_media(a, p->'media', '[]'::jsonb);
  dt := jsonb_strip_nulls(jsonb_build_object(
    'axis', left(nullif(btrim(p->>'axis'), ''), 60), 'goal', left(nullif(btrim(p->>'goal'), ''), 300),
    'first', f1, 'second', f2, 'evidence', left(nullif(btrim(p->>'evidence'), ''), 2000),
    'attend', sr_int(p, 'attend', 0, 20000, 'عدد المصلين غير صحيح'), 'lang_pct', sr_int(p, 'lang_pct', 0, 100, 'النسبة من 0 إلى 100'),
    'minutes', sr_int(p, 'minutes', 1, 180, 'مدة الخطبة بالدقائق من 1 إلى 180'), 'trans', tr,
    'trans_lang', case when tr <> 'لا' then left(nullif(btrim(p->>'trans_lang'), ''), 60) end,
    'converts', sr_int(p, 'converts', 0, 1000, 'عدد المهتدين غير صحيح'), 'questions', left(nullif(btrim(p->>'questions'), ''), 1500),
    'r_time', sr_int(p, 'r_time', 1, 5, 'التقييم من 1 إلى 5'), 'r_prep', sr_int(p, 'r_prep', 1, 5, 'التقييم من 1 إلى 5'), 'r_inter', sr_int(p, 'r_inter', 1, 5, 'التقييم من 1 إلى 5'),
    'issues', left(nullif(btrim(p->>'issues'), ''), 1500), 'needs', left(nullif(btrim(p->>'needs'), ''), 1500),
    'rec', case when p->>'rec' in ('نعم', 'لا') then p->>'rec' end, 'files', fl, 'media', ph,
    'copy_of', case when (p->>'copy_of') ~ '^[0-9]+$' then (p->>'copy_of')::bigint end,
    'by', jsonb_build_object('name', a.name, 'role', a.role)));
  begin
    insert into sermon_reports(client_key, account_id, comm, lang, coord, kind, khatib, civil, mosque, area, gov, day, title, data)
    values (k, a.id, a.comm,
      (select x->>'lang' from refs r, jsonb_array_elements(r.data->'list') x where r.id = public.jl_ref('comms') and x->>'name' = a.comm limit 1),
      case when a.role = 'شيخ' then (select c.name from portal_accounts c where c.comm = a.comm and c.dept = a.dept and c.role = 'منسق' and c.active order by c.created_at limit 1) else a.name end, knd, left(btrim(p->>'khatib'), 120), civ, left(btrim(p->>'mosque'), 160), left(nullif(btrim(p->>'area'), ''), 80), left(nullif(btrim(p->>'gov'), ''), 80),
      d, left(btrim(p->>'title'), 200), dt)
    returning id into nid;
  exception when unique_violation then
    select * into ex from sermon_reports where client_key = k;
    if found and ex.comm = a.comm then return jsonb_build_object('ok', true, 'id', ex.id, 'dup', true); end if;
    raise exception 'سبق إرسال تقرير خطبة الجمعة لهذا المسجد في هذا التاريخ';
  end;
  return jsonb_build_object('ok', true, 'id', nid, 'dup', false);
end $function$
;
revoke all on function public.jlm_portal_me_sreport(text,jsonb) from public, anon, authenticated;
grant execute on function public.jlm_portal_me_sreport(text,jsonb) to service_role;

-- jlm_portal_me_sreports_mine(text) owner=postgres md5=54db44a5868e6cc3d15bd15c1b85db93
CREATE OR REPLACE FUNCTION public.jlm_portal_me_sreports_mine(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s);
begin
  return jsonb_build_object('ok', true, 'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'day', s.day, 'mosque', s.mosque, 'title', s.title,
      'status', s.status, 'note', s.review->>'note', 'media_n', jsonb_array_length(coalesce(s.data->'media', '[]'))) order by s.day desc, s.id desc), '[]')
    from (select * from sermon_reports x where x.comm = a.comm and (a.role <> 'شيخ' or pa_lect_match(x.khatib, a.name)) order by x.day desc, x.id desc limit 20) s));
end $function$
;
revoke all on function public.jlm_portal_me_sreports_mine(text) from public, anon, authenticated;
grant execute on function public.jlm_portal_me_sreports_mine(text) to service_role;

-- jlm_staff_portal_inbox() owner=jl_portal md5=59d0d8a2765c868506c9c004c9873583
CREATE OR REPLACE FUNCTION public.jlm_staff_portal_inbox()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare td date := (now() at time zone 'Asia/Kuwait')::date; early text[];
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح'; end if;
  early := public.docs_not_due(public.cur_dept(), (select coalesce(array_agg(ra.doc_no), '{}') from renew_answers ra where ra.answer = 'نعم' and pa_renew_req(ra.doc_no) is null));
  return (select coalesce(jsonb_agg(x order by x->>'at'), '[]') from (
    select jsonb_build_object('k', 'signup', 'id', g.id, 'comm', coalesce(g.comm, g.comm_new), 'who', g.name, 'pk', coalesce(md5(nullif(g.civil, '')), 'id:' || g.id), 'at', g.created_at,
      'sum', jsonb_build_object('kind', coalesce(g.kind, 'new'), 'new_comm', g.comm is null, 'lang', g.lang)) x
      from portal_signups g where g.status = 'pending'
    union all
    select jsonb_build_object('k', 'profile', 'id', q.id, 'comm', q.comm, 'who', a.name, 'pk', coalesce(md5(nullif(a.civil, '')), 'id:' || a.id), 'at', q.created_at,
      'sum', jsonb_build_object('khatib', q.khatib, 'ch', (select coalesce(jsonb_agg(jsonb_build_object('f', k,
        'from', case when k in ('civil', 'iban') then pa_mask(q.old_data->>k) else q.old_data->>k end,
        'to', case when k in ('civil', 'iban') then pa_mask(q.new_data->>k) else q.new_data->>k end)), '[]') from jsonb_object_keys(q.new_data) k)))
      from portal_profile_requests q join portal_accounts a on a.id = q.account_id where q.status = 'pending'
    union all
    select jsonb_build_object('k', 'request', 'id', r.id, 'no', r.no, 'comm', r.data->>'comm', 'who', coalesce(r.data->'by'->>'name', r.data->>'coord'),
      'pk', coalesce((select md5(pa.civil) from portal_accounts pa where pa.id::text = r.data->'by'->>'id'), 'c:' || coalesce(r.data->>'comm', '')), 'at', r.created_at,
      'sum', jsonb_build_object('kind', r.data->>'kind', 'subj', r.data->>'subj', 'status', r.status, 'renew_of', nullif(r.data->>'renew_of', '')))
      from requests r where r.data->>'src' = 'portal' and r.status not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى')
    union all
    select jsonb_build_object('k', 'renew', 'id', ra.doc_no, 'comm', ra.comm, 'who', null, 'pk', 'c:' || coalesce(ra.comm, ''), 'at', ra.at, 'due', d->>'end',
      'sum', jsonb_build_object('doc', ra.doc_no, 'end', d->>'end'))
      from renew_answers ra join lateral (select x d from refs rf, jsonb_array_elements(rf.data->'list') x where rf.id = public.jl_ref('docs') and x->>'no' = ra.doc_no limit 1) dd on true
      where ra.answer = 'نعم' and coalesce(d->>'end', '9999') >= to_char(td - 90, 'YYYY-MM-DD') and pa_renew_req(ra.doc_no) is null and ra.doc_no <> all (early)
    union all
    select jsonb_build_object('k', 'sreport', 'id', s.id, 'comm', s.comm, 'who', s.coord, 'pk', 'c:' || coalesce(s.comm, ''), 'at', s.created_at,
      'sum', jsonb_build_object('kind', s.kind, 'khatib', s.khatib, 'mosque', s.mosque, 'day', s.day, 'title', s.title))
      from sermon_reports s where s.status = 'جديد'
    union all
    select jsonb_build_object('k', 'creport', 'id', c.id, 'comm', c.comm, 'who', c.coord, 'pk', 'c:' || coalesce(c.comm, ''), 'at', c.created_at,
      'sum', jsonb_build_object('period', c.period))
      from coord_reports c where c.seen_at is null and c.created_at > now() - interval '120 days'
    union all
    select jsonb_build_object('k', 'pin', 'id', r.id, 'aid', r.account_id, 'comm', a.comm, 'who', a.name, 'pk', coalesce(md5(nullif(a.civil, '')), 'id:' || a.id), 'at', r.created_at,
      'sum', jsonb_build_object('role', a.role, 'ready', a.pin_hash is not null))
      from portal_pin_requests r join portal_accounts a on a.id = r.account_id where r.status = 'pending'
  ) t);
end $function$
;
revoke all on function public.jlm_staff_portal_inbox() from public, anon, authenticated;
grant execute on function public.jlm_staff_portal_inbox() to service_role;

-- jlm_staff_sreport_review(bigint,text,text) owner=postgres md5=2a8e60b88267a6dd679cfcf19fa7d803
CREATE OR REPLACE FUNCTION public.jlm_staff_sreport_review(p_id bigint, p_status text, p_opinion text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb;
begin
  if not (coalesce(my_role() in ('admin', 'editor'), false) and dept_ok('com_m')) then raise exception 'رأي المشرف لرئيس القسم أو المحرر'; end if;
  if p_status not in ('معتمد', 'ملاحظة') then raise exception 'اختر: اعتماد أو ملاحظة'; end if;
  if p_status = 'ملاحظة' and length(btrim(coalesce(p_opinion, ''))) < 3 then raise exception 'اكتب الملاحظة'; end if;
  update sermon_reports set status = p_status, updated_at = now(),
    review = jsonb_build_object('opinion', left(btrim(coalesce(p_opinion, '')), 1500), 'note', case when p_status = 'ملاحظة' then left(btrim(p_opinion), 1500) end,
      'by', auth.uid(), 'name', (select name from profiles where id = auth.uid()), 'at', now())
  where id = p_id returning review into r;
  if not found then raise exception 'التقرير غير موجود'; end if;
  return r;
end $function$
;
revoke all on function public.jlm_staff_sreport_review(bigint,text,text) from public, anon, authenticated;
grant execute on function public.jlm_staff_sreport_review(bigint,text,text) to service_role;

-- jlm_staff_sreports(text) owner=postgres md5=65542cd5887a7f53c8568d2c25363b03
CREATE OR REPLACE FUNCTION public.jlm_staff_sreports(p_month text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d0 date; sup boolean := coalesce(my_role() in ('admin', 'editor'), false) and dept_ok('com_m');
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرّح'; end if;
  if p_month !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'الشهر غير صحيح'; end if;
  d0 := (p_month || '-01')::date;
  return jsonb_build_object('sup', sup,
    'expected', (select coalesce(jsonb_agg(distinct k.data->>'comm'), '[]') from khatibs k where coalesce(k.data->>'comm', '') <> ''),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'comm', s.comm, 'lang', s.lang, 'coord', s.coord, 'kind', s.kind, 'khatib', s.khatib,
        'civil', case when sup then s.civil else '••••••••' || right(s.civil, 4) end, 'mosque', s.mosque, 'area', s.area, 'gov', s.gov, 'day', s.day,
        'title', s.title, 'data', s.data, 'status', s.status, 'review', s.review, 'created_at', s.created_at) order by s.day desc, s.id desc), '[]')
      from sermon_reports s where s.day >= d0 and s.day < (d0 + interval '1 month')::date));
end $function$
;
revoke all on function public.jlm_staff_sreports(text) from public, anon, authenticated;
grant execute on function public.jlm_staff_sreports(text) to service_role;

-- jln_portal_sreport_remind() owner=jl_portal md5=8c642d9d8df6ada3bbbebbfe1aa3da0e
CREATE OR REPLACE FUNCTION public.jln_portal_sreport_remind()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t date := (now() at time zone 'Asia/Kuwait')::date; c text; n int := 0;
begin
  if t < public.trk_since('rewards', date '2027-01-01') then return jsonb_build_object('skip', 'before start'); end if;
  if extract(isodow from t) <> 5 then return jsonb_build_object('skip', 'not friday'); end if;
  for c in select distinct k.data->>'comm' from khatibs k join portal_accounts a on a.comm = k.data->>'comm' and a.active join portal_push p on p.account_id = a.id
           where coalesce(k.data->>'comm', '') <> '' and not exists (select 1 from sermon_reports s where s.comm = k.data->>'comm' and s.day = t and s.kind = 'خطبة جمعة') loop
    perform portal_notify(c, 'تقرير خطبة الجمعة', 'أرسل تقرير خطبة اليوم من «المراسلات» ثم «التقرير».'); n := n + 1;
  end loop;
  return jsonb_build_object('comms', n);
end $function$
;
revoke all on function public.jln_portal_sreport_remind() from public, anon, authenticated;
grant execute on function public.jln_portal_sreport_remind() to service_role;

-- portal_me_requests(text) owner=jl_portal md5=0372335d30696c573c4cb2a9ef908117
CREATE OR REPLACE FUNCTION public.portal_me_requests(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); co boolean;
begin
  co := a.role in ('منسق', 'نائب');
  return jsonb_build_object('ok', true, 'items', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (
    select jsonb_build_object('k', 'profile', 'id', q.id, 'at', q.created_at, 'done_at', q.decided_at, 'reason', q.reason,
      'st', case q.status when 'pending' then 'w' when 'approved' then 'ok' when 'rejected' then 'no' else 'mu' end,
      'fields', (select coalesce(jsonb_agg(k), '[]') from jsonb_object_keys(q.new_data) k)) x
      from portal_profile_requests q where q.account_id = a.id and q.created_at > now() - interval '180 days'
    union all
    select jsonb_build_object('k', 'renew', 'id', ra.doc_no, 'at', ra.at, 'answer', ra.answer, 'staff', ra.staff_state, 'no', pa_renew_req(ra.doc_no),
      'st', case when ra.answer <> 'نعم' then 'ok' when pa_renew_req(ra.doc_no) is not null then 'ok' else 'w' end)
      from renew_answers ra where co and ra.comm = a.comm and ra.at > now() - interval '180 days'
    union all
    select jsonb_build_object('k', 'sreport', 'id', s.id, 'at', s.created_at, 'kind', s.kind, 'title', s.title, 'day', s.day, 'mosque', s.mosque,
      'st', case s.status when 'جديد' then 'w' when 'ملاحظة' then 'note' else 'ok' end, 'reason', case when s.status = 'ملاحظة' then s.review->>'note' end)
      from sermon_reports s where s.comm = a.comm and (co or s.account_id = a.id) and s.created_at > now() - interval '180 days'
    union all
    select jsonb_build_object('k', 'creport', 'id', c.id, 'at', c.created_at, 'period', c.period, 'st', case when c.seen_at is null then 'w' else 'ok' end)
      from coord_reports c where co and c.comm = a.comm and c.created_at > now() - interval '180 days'
  ) t));
end $function$
;
revoke all on function public.portal_me_requests(text) from public, anon, authenticated;
grant execute on function public.portal_me_requests(text) to authenticated;
grant execute on function public.portal_me_requests(text) to service_role;
grant execute on function public.portal_me_requests(text) to anon;

-- portal_me_sreport_ctx(text) owner=postgres md5=3699c5dc60e4cfc77f3b028d1b59bee2
CREATE OR REPLACE FUNCTION public.portal_me_sreport_ctx(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if public.jl_acc_dept($1) <> 'com_m' then return jsonb_build_object('ok', false); end if; return public.jlm_portal_me_sreport_ctx($1); end $function$
;
revoke all on function public.portal_me_sreport_ctx(text) from public, anon, authenticated;
grant execute on function public.portal_me_sreport_ctx(text) to authenticated;
grant execute on function public.portal_me_sreport_ctx(text) to service_role;
grant execute on function public.portal_me_sreport_ctx(text) to jl_portal;
grant execute on function public.portal_me_sreport_ctx(text) to anon;

-- portal_me_sreport_media(text,bigint,jsonb) owner=postgres md5=a05568551b71731bda449e5a4c15e086
CREATE OR REPLACE FUNCTION public.portal_me_sreport_media(p_s text, p_id bigint, p_media jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if public.jl_acc_dept($1) <> 'com_m' then return jsonb_build_object('ok', false); end if; return public.jlm_portal_me_sreport_media($1, $2, $3); end $function$
;
revoke all on function public.portal_me_sreport_media(text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.portal_me_sreport_media(text,bigint,jsonb) to authenticated;
grant execute on function public.portal_me_sreport_media(text,bigint,jsonb) to service_role;
grant execute on function public.portal_me_sreport_media(text,bigint,jsonb) to jl_portal;
grant execute on function public.portal_me_sreport_media(text,bigint,jsonb) to anon;

-- portal_me_sreport(text,jsonb) owner=postgres md5=cca2ad68d5dbd68e833c57e645305859
CREATE OR REPLACE FUNCTION public.portal_me_sreport(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin raise exception 'أُلغي تقرير الخطبة، ولا يلزمك إرساله'; end $function$
;
revoke all on function public.portal_me_sreport(text,jsonb) from public, anon, authenticated;
grant execute on function public.portal_me_sreport(text,jsonb) to authenticated;
grant execute on function public.portal_me_sreport(text,jsonb) to service_role;
grant execute on function public.portal_me_sreport(text,jsonb) to jl_portal;
grant execute on function public.portal_me_sreport(text,jsonb) to anon;

-- portal_me_sreports_mine(text) owner=postgres md5=1035264cfe5864781acccb4a6e4f05ca
CREATE OR REPLACE FUNCTION public.portal_me_sreports_mine(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if public.jl_acc_dept($1) <> 'com_m' then return '[]'::jsonb; end if; return public.jlm_portal_me_sreports_mine($1); end $function$
;
revoke all on function public.portal_me_sreports_mine(text) from public, anon, authenticated;
grant execute on function public.portal_me_sreports_mine(text) to authenticated;
grant execute on function public.portal_me_sreports_mine(text) to service_role;
grant execute on function public.portal_me_sreports_mine(text) to jl_portal;
grant execute on function public.portal_me_sreports_mine(text) to anon;

-- portal_sreport_remind() owner=postgres md5=11a3ae03f445326c8d0489dd3142e6c9
CREATE OR REPLACE FUNCTION public.portal_sreport_remind()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ declare d text; begin foreach d in array array['com_m'] loop perform set_config('app.dept', d, true); perform public.jln_portal_sreport_remind(); end loop; perform set_config('app.dept', '', true); end $function$
;
revoke all on function public.portal_sreport_remind() from public, anon, authenticated;
grant execute on function public.portal_sreport_remind() to service_role;

-- staff_sreport_review(bigint,text,text) owner=postgres md5=ca7a5b80407e1a5c8c1f07d448e56749
CREATE OR REPLACE FUNCTION public.staff_sreport_review(p_id bigint, p_status text, p_opinion text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if not public.jl_is_men() then return null; end if; return public.jlm_staff_sreport_review($1, $2, $3); end $function$
;
revoke all on function public.staff_sreport_review(bigint,text,text) from public, anon, authenticated;
grant execute on function public.staff_sreport_review(bigint,text,text) to authenticated;
grant execute on function public.staff_sreport_review(bigint,text,text) to service_role;
grant execute on function public.staff_sreport_review(bigint,text,text) to jl_portal;

-- staff_sreports(text) owner=postgres md5=8a9c845cd98a04b2f1a03f3597d1cc8a
CREATE OR REPLACE FUNCTION public.staff_sreports(p_month text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if not public.jl_is_men() then return null; end if; return public.jlm_staff_sreports($1); end $function$
;
revoke all on function public.staff_sreports(text) from public, anon, authenticated;
grant execute on function public.staff_sreports(text) to authenticated;
grant execute on function public.staff_sreports(text) to service_role;
grant execute on function public.staff_sreports(text) to jl_portal;

create trigger sr_notify after insert on public.sermon_reports for each row execute function public.sr_notify();
alter function public.jlm_staff_portal_inbox() owner to jl_portal;
alter function public.jln_portal_sreport_remind() owner to jl_portal;
alter function public.portal_me_requests(text) owner to jl_portal;

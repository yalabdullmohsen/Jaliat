-- v384 (طلب يوسف 16/12/2026): طلب المنسق «تعديل/إيقاف نشاط» أو «ليس تابعًا لي/تابع لي» يُطبَّق على النشاط في عملية اعتماد الموظف نفسها (act_edit_approve).
-- لا تطبيق مع بيانات غامضة؛ نشاط منسق آخر لا يُعدَّل؛ النسخة السابقة في private.act_edit_log. والطلبات القديمة بالنص الحر تبقى يدوية.
-- ومعه مطابقة جالية طلب الحساب بعائلتها (pa_family) لا بتهجئتها، واقتراحها للموظف (guess).
create table if not exists private.act_edit_log (id bigint generated always as identity primary key, req_id uuid not null, act_id text not null, before jsonb not null, after jsonb not null, doc_before text, by uuid, at timestamptz not null default now());

CREATE OR REPLACE FUNCTION public.act_edit_take()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a jsonb := new.data->'acts'->0; e jsonb;
begin
  if new.data->>'kind' is distinct from 'تعديل' or jsonb_typeof(a) is distinct from 'object' or coalesce(a->>'ed', '') not in ('edit', 'notmine', 'mine') then return new; end if;
  e := jsonb_build_object('ed', a->>'ed');
  if a->>'ed' = 'edit' then
    if nullif(btrim(a->>'lect'), '') is not null then e := e || jsonb_build_object('lect', left(btrim(a->>'lect'), 200)); end if;
    if nullif(btrim(a->>'mosque'), '') is not null then e := e || jsonb_build_object('mosque', left(btrim(a->>'mosque'), 120)); end if;
    if nullif(btrim(a->>'time'), '') is not null then e := e || jsonb_build_object('time', left(btrim(a->>'time'), 80)); end if;
    if jsonb_typeof(a->'days') = 'array' then e := e || jsonb_build_object('days', (select coalesce(jsonb_agg(distinct d order by d), '[]') from jsonb_array_elements(a->'days') d where d::text ~ '^[0-6]$')); end if;
  end if;
  new.data := new.data || jsonb_build_object('acts', '[]'::jsonb, 'edit', e);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION private.act_edit_match(r requests)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare e jsonb := r.data->'edit'; k text := r.data->>'kind'; c text := r.data->>'comm'; pre text := case when r.dept = 'com_m' then '' else r.dept || ':' end; a public.acts; iss text[] := '{}'; ch jsonb := '[]'; patch jsonb := '{}';
  mos jsonb; m jsonb; n int; mk text; cur text; tc text; nm boolean := false; ncm boolean := false;
begin
  if k = 'إيقاف' then e := jsonb_build_object('ed', 'stop'); end if;
  if e is null then return null; end if;
  select * into a from public.acts x where x.id = r.data->>'act_ref' and x.dept = r.dept;
  if a.id is null then return jsonb_build_object('ed', e->>'ed', 'changes', '[]'::jsonb, 'issues', jsonb_build_array('النشاط لم يعد موجودًا في النظام')); end if;
  select data->'list' into mos from public.refs where id = pre || 'mosques';
  select coalesce((select x->>'name' from jsonb_array_elements(mos) x where x->>'id' = a.data->>'mosque' limit 1), a.data->>'mosRaw', '') into cur;
  if a.data->>'comm' is distinct from c and a.data->>'comm' is distinct from nullif(public.pa_family(c), '') then iss := iss || ('النشاط مسجل لمنسق آخر: ' || coalesce(a.data->>'comm', '—')); end if;
  if e->>'ed' = 'stop' then
    if a.data->>'status' = 'ملغى' then iss := iss || 'النشاط موقوف من قبل'::text; else patch := jsonb_build_object('status', 'ملغى'); ch := ch || jsonb_build_object('k', 'الحالة', 'from', coalesce(a.data->>'status', ''), 'to', 'ملغى'); end if;
  elsif e->>'ed' = 'notmine' then
    tc := nullif(e->>'to_comm', '');
    if tc is null or tc = c or not exists (select 1 from public.refs f, jsonb_array_elements(f.data->'list') x where f.id = pre || 'comms' and x->>'name' = tc) then ncm := true; tc := null; iss := iss || 'اختر المنسق الذي يتبع له النشاط'::text; end if;
    ch := ch || jsonb_build_object('k', 'المنسق', 'from', coalesce(a.data->>'comm', ''), 'to', coalesce(tc, '؟')); if tc is not null then patch := jsonb_build_object('comm', tc); end if;
  else
    if a.data->>'comm' is distinct from c then patch := patch || jsonb_build_object('comm', c); ch := ch || jsonb_build_object('k', 'المنسق', 'from', coalesce(a.data->>'comm', ''), 'to', c); end if;
    if e ? 'lect' and e->>'lect' is distinct from a.data->>'lect' then patch := patch || jsonb_build_object('lect', e->>'lect'); ch := ch || jsonb_build_object('k', 'المحاضر', 'from', coalesce(a.data->>'lect', ''), 'to', e->>'lect'); end if;
    if e ? 'mosque' or e ? 'mosque_id' then
      mk := regexp_replace(replace(coalesce(public.norm_ar(e->>'mosque'), ''), ' ', ''), '^مسجد', '');
      if e ? 'mosque_id' then select x into m from jsonb_array_elements(mos) x where x->>'id' = e->>'mosque_id' limit 1;
      else select count(*) into n from jsonb_array_elements(mos) x where regexp_replace(replace(coalesce(public.norm_ar(x->>'name'), ''), ' ', ''), '^مسجد', '') = mk;
        if n = 1 then select x into m from jsonb_array_elements(mos) x where regexp_replace(replace(coalesce(public.norm_ar(x->>'name'), ''), ' ', ''), '^مسجد', '') = mk; end if; end if;
      if m is null then nm := true; iss := iss || (case when n > 1 then 'أكثر من مسجد باسم «' || (e->>'mosque') || '»، اختر المسجد' else 'المسجد «' || coalesce(e->>'mosque', '') || '» غير مسجل، اختر المسجد' end);
        ch := ch || jsonb_build_object('k', 'المسجد', 'from', cur, 'to', e->>'mosque');
      elsif m->>'id' is distinct from a.data->>'mosque' then patch := patch || jsonb_build_object('mosque', m->>'id', 'gov', coalesce(nullif(m->>'gov', ''), a.data->>'gov', ''));
        ch := ch || jsonb_build_object('k', 'المسجد', 'from', cur, 'to', (m->>'name') || coalesce(' (' || nullif(m->>'area', '') || ')', '')); end if; end if;
    if e ? 'days' then
      if jsonb_array_length(e->'days') = 0 then iss := iss || 'لم يُحدد يوم للنشاط'::text;
      elsif coalesce((a.data->>'daily')::boolean, false) or (select coalesce(jsonb_agg(d order by d), '[]') from jsonb_array_elements(coalesce(nullif(a.data->'days', 'null'), '[]')) d) <> e->'days' then
        patch := patch || jsonb_build_object('days', e->'days', 'daily', false); ch := ch || jsonb_build_object('k', 'الأيام', 'days', true, 'from', case when coalesce((a.data->>'daily')::boolean, false) then 'يوميًا'::text else coalesce(a.data->>'days', '[]') end, 'to', (e->'days')::text); end if; end if;
    if e ? 'time' and e->>'time' is distinct from a.data->>'time' then patch := patch || jsonb_build_object('time', e->>'time'); ch := ch || jsonb_build_object('k', 'الوقت', 'from', coalesce(a.data->>'time', ''), 'to', e->>'time'); end if;
    if jsonb_array_length(ch) = 0 then iss := iss || 'النشاط مسجل بهذه البيانات أصلًا، لا تغيير'::text; end if;
  end if;
  return jsonb_build_object('ed', e->>'ed', 'act', a.id, 'n', a.data->>'n', 'type', a.data->>'type', 'title', a.data->>'title', 'mosque', cur, 'lect', a.data->>'lect', 'doc', a.data->>'doc', 'comm', a.data->>'comm', 'doc_comm', (select d->>'comm' from public.refs f, jsonb_array_elements(f.data->'list') d where f.id = pre || 'docs' and d->>'no' = a.data->>'doc' limit 1),
    'changes', ch, 'patch', patch, 'need_mosque', nm, 'need_comm', ncm, 'issues', to_jsonb(iss),
    'permits', (select count(*) from public.permits p where p.act_id::text = a.id and not coalesce(p.revoked, false) and (p.until is null or p.until >= (now() at time zone 'Asia/Kuwait')::date)));
end $function$
;

CREATE OR REPLACE FUNCTION public.act_edit_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare m jsonb; b jsonb; dref text := case when new.dept = 'com_m' then 'docs' else new.dept || ':docs' end; dn text; dc text; nc text; only_c text; k int;
begin
  if new.status is not distinct from old.status or new.status <> 'معتمد' or new.data->>'kind' not in ('تعديل', 'إيقاف') or new.data->>'src' is distinct from 'portal' or coalesce(new.data->>'act_ref', '') = '' then return null; end if;
  m := private.act_edit_match(new); if m is null then return null; end if;   -- طلب قديم بنص حر: يطبّقه الموظف بيده
  if jsonb_array_length(m->'issues') > 0 then raise exception 'لا يُعتمد الطلب قبل إكمال بياناته: %', (select string_agg(i, '؛ ') from jsonb_array_elements_text(m->'issues') i); end if;
  select data into b from public.acts where id = m->>'act' for update;
  update public.acts set data = data || (m->'patch') where id = m->>'act';
  dn := nullif(b->>'doc', ''); nc := m->'patch'->>'comm';
  -- موافقة مسجلة باسم الجالية العام صارت كل أنشطتها لمنسق واحد: تُنسب إليه معها
  if nc is not null and dn is not null then
    select d->>'comm' into dc from public.refs r, jsonb_array_elements(r.data->'list') d where r.id = dref and d->>'no' = dn limit 1;
    select min(a.data->>'comm'), count(distinct a.data->>'comm') into only_c, k from public.acts a where a.dept = new.dept and a.data->>'doc' = dn and coalesce(a.data->>'status', '') <> 'ملغى';
    if k = 1 and only_c = nc and dc is not null and dc = nullif(public.pa_family(nc), '') then
      update public.refs set data = jsonb_set(data, '{list}', (select jsonb_agg(case when d->>'no' = dn then d || jsonb_build_object('comm', nc) else d end order by o) from jsonb_array_elements(data->'list') with ordinality t(d, o))) where id = dref;
    else dc := null; end if;
  else dc := null; end if;
  insert into private.act_edit_log (req_id, act_id, before, after, doc_before, by) values (new.id, m->>'act', b, b || (m->'patch'), dc, auth.uid());
  return null;
end $function$
;

CREATE OR REPLACE FUNCTION private.req_staff(p_req uuid, p_kinds text[])
 RETURNS requests
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_req;
  if r.id is null or r.dept is distinct from public.cur_dept() or not coalesce(public.dept_ok(r.dept), false) or not coalesce(r.data->>'kind' = any (p_kinds), false) then raise exception 'الطلب غير موجود' using errcode = '42501'; end if;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.act_edit_preview(p_req uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select private.act_edit_match(private.req_staff(p_req, array['تعديل', 'إيقاف'])) $function$
;

CREATE OR REPLACE FUNCTION public.act_edit_approve(p_req uuid, p_mosque text DEFAULT NULL::text, p_comm text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests := private.req_staff(p_req, array['تعديل', 'إيقاف']); d jsonb := r.data; ed text;
begin
  if not coalesce(public.perm_area_can('requests', 'edit'), false) or not coalesce(public.perm_area_can('acts', 'edit'), false) then raise exception 'لا تملك صلاحية تعديل الأنشطة' using errcode = '42501'; end if;
  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;
  if nullif(p_mosque, '') is not null then d := jsonb_set(d, '{edit,mosque_id}', to_jsonb(p_mosque)); end if;
  if nullif(p_comm, '') is not null then d := jsonb_set(d, '{edit,to_comm}', to_jsonb(p_comm)); end if;
  ed := case when d->>'kind' = 'إيقاف' then 'stop' else d->'edit'->>'ed' end;
  d := d || jsonb_build_object('reply', case ed when 'stop' then 'تم إيقاف النشاط في النظام.' when 'notmine' then 'تم تصحيح النشاط، ولم يعد مسجلًا ضمن أنشطتكم.' when 'mine' then 'تم تسجيل النشاط ضمن أنشطتكم.' else 'تم تعديل النشاط بالبيانات المطلوبة.' end, 'done', jsonb_build_object('at', now(), 'by', auth.uid()));
  if jsonb_typeof(d->'ack') is distinct from 'object' then d := d || jsonb_build_object('ack', jsonb_build_object('at', now(), 'by', auth.uid(), 'via', 'done')); end if;
  update public.requests set data = d, status = 'معتمد', updated_at = now() where id = r.id;
  return jsonb_build_object('req', (select to_jsonb(q) from public.requests q where q.id = r.id), 'act', (select to_jsonb(a) from public.acts a where a.id = r.data->>'act_ref'));
end $function$
;

CREATE OR REPLACE FUNCTION private.signup_comm_ok(p_comm text, p_kh text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select coalesce(p_comm = p_kh or public.pa_family(p_comm) = p_kh or position(trim(split_part(p_comm, ' - ', 1)) in p_kh) > 0, false) $function$
;

CREATE OR REPLACE FUNCTION private.signup_comm_guess(p_civil text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  with k as (select x.data from public.khatibs x where length(coalesce(p_civil, '')) = 12 and p_civil in (x.data->>'pid', x.data->>'bid')),
  mates as (select distinct a.comm c from k join public.portal_accounts a on a.active and a.role <> 'القسم' and a.civil <> p_civil and length(a.civil) = 12 and a.civil in (k.data->>'pid', k.data->>'bid') where private.signup_comm_ok(a.comm, k.data->>'comm')),
  fam as (select distinct l.comm c from k join public.coord_links l on l.active and private.signup_comm_ok(l.comm, k.data->>'comm'))
  select case when (select count(*) from mates) = 1 then (select c from mates) when (select count(*) from mates) = 0 and (select count(*) from fam) = 1 then (select c from fam) end $function$
;

drop trigger if exists act_edit_take on public.requests;
create trigger act_edit_take before insert on public.requests for each row execute function public.act_edit_take();
drop trigger if exists act_edit_sync on public.requests;
create trigger act_edit_sync after update of status on public.requests for each row execute function public.act_edit_sync();
revoke all on function public.act_edit_take(), public.act_edit_sync() from public, anon, authenticated;
revoke all on function public.act_edit_preview(uuid), public.act_edit_approve(uuid, text, text) from public, anon;
grant execute on function public.act_edit_preview(uuid), public.act_edit_approve(uuid, text, text) to authenticated;
revoke all on function private.act_edit_match(public.requests), private.req_staff(uuid, text[]), private.signup_comm_ok(text, text), private.signup_comm_guess(text) from public;
do $do$ declare s text; a text;
begin
  s := pg_get_functiondef('public.req_portal_push_trg()'::regprocedure); a := $q$      case when new.data->>'kind' = 'استبدال خطيب'$q$;
  if position('إيقاف' in s) = 0 then execute replace(s, a, $q$      case when new.data->>'kind' in ('تعديل', 'إيقاف') and new.status = 'معتمد' and coalesce(new.data->>'reply','') <> '' then n || ': ' || left(new.data->>'reply', 200) when new.data->>'kind' = 'استبدال خطيب'$q$); end if;
  s := pg_get_functiondef('public.portal_me(text)'::regprocedure); a := $q$'exec', ex->(x->>'id')) order by o$q$;
  if position('shared' in s) = 0 then execute replace(s, a, $q$'exec', ex->(x->>'id'), 'shared', exists (select 1 from acts sa where sa.id = x->>'id' and sa.data->>'comm' is distinct from r->>'comm')) order by o$q$); end if;
  s := pg_get_functiondef('public.portal_auto_decide(uuid)'::regprocedure); a := $q$if cm <> k.cm and position(trim(split_part(cm, ' - ', 1)) in k.cm) = 0 and not (cm ~ 'مالايالم|مليبار|كيرلا' and k.cm ~ 'مالايالم|مليبار|كيرلا') then$q$;
  if position('signup_comm_ok' in s) = 0 then execute replace(s, a, 'if not private.signup_comm_ok(cm, k.cm) then'); end if;
  s := pg_get_functiondef('public.jlm_staff_portal_signups()'::regprocedure); a := $q$'reason', reason, 'at', created_at)$q$;
  if position('guess' in s) = 0 then execute replace(s, a, $q$'reason', reason, 'at', created_at, 'guess', case when status = 'pending' and kind = 'sheikh' and comm is null then private.signup_comm_guess(civil) end)$q$); end if;
end $do$;

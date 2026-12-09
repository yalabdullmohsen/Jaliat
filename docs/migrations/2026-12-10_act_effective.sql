-- 2026-12-10 (v219، DATA-10): حالة النشاط المشتقة في الخادم مطابقة لـ effAct في الواجهة (src/base/index.html).
-- المشكلة: دوال الخادم كانت تقرأ acts.data->>'status' المخزنة («مجدول» لكل النشاط تقريبًا) فيظهر المنتهي كأنه مستمر في البوابة وتقويمها.
-- الحل: act_effective_core (منطق صرف) + act_effective/act_effective_status (تجلب الموافقة من refs بحسب قسم النشاط)،
-- وتستخدمها 9 دوال. لا تعديل لبيانات acts، ولا تغيير لصلاحيات أو RLS في الدوال القائمة (CREATE OR REPLACE يحفظ المنح).
-- الدوال الجديدة داخلية: تُسحب منها صلاحية التنفيذ العامة فلا تصير نقطة RPC جديدة (تستدعيها دوال SECURITY DEFINER بصفة المالك).
-- لم تُعدَّل (عن قصد): portal_renew (تسرد أنشطة الموافقة عند التجديد ولو انتهت)، portal_me_permits وjl_permit_fill_links (تقرآن حالة التصريح/المنسق لا النشاط).

-- ======================= التطبيق =======================

-- منطق effAct حرفيًا: البداية/النهاية من النشاط ثم من الموافقة؛ ملغى/مؤجل/مكتمل كما هي؛ بلا تاريخ؛ قادم؛ منتهٍ؛ ينتهي قريباً (<= 30 يومًا)؛ جارٍ.
-- المقارنة نصية بترتيب C كما في JavaScript، واليوم بتوقيت الكويت.
create or replace function public.act_effective_core(p_data jsonb, p_doc jsonb, p_today date)
returns jsonb language sql immutable set search_path = public as $$
  with v as (
    select coalesce(nullif(p_data->>'start', ''), nullif(p_doc->>'start', ''), '') collate "C" s,
           coalesce(nullif(p_data->>'end', ''), nullif(p_doc->>'end', ''), '') collate "C" e,
           to_char(p_today, 'YYYY-MM-DD') collate "C" t,
           coalesce(p_data->>'status', '') st0)
  select jsonb_build_object('start', s, 'end', e,
    'status', case when st0 in ('ملغى', 'مؤجل', 'مكتمل') then st0
                   when s = '' or e = '' then 'بلا تاريخ'
                   when s > t then 'قادم'
                   when e < t then 'منتهٍ'
                   when e ~ '^\d{4}-\d{1,2}-\d{1,2}$' and to_date(e, 'YYYY-MM-DD') - p_today <= 30 then 'ينتهي قريباً'
                   else 'جارٍ' end,
    'live', st0 not in ('ملغى', 'مؤجل') and s <> '' and e <> '' and e >= s)
  from v $$;

create or replace function public.act_effective(p_data jsonb, p_dept text default 'com_m', p_today date default null)
returns jsonb language sql stable set search_path = public as $$
  select public.act_effective_core(p_data,
    (select x from refs r, jsonb_array_elements(r.data->'list') x
      where r.id = case when coalesce(p_dept, 'com_m') = 'com_m' then 'docs' else p_dept || ':docs' end
        and x->>'no' = p_data->>'doc' limit 1),
    coalesce(p_today, (now() at time zone 'Asia/Kuwait')::date)) $$;

create or replace function public.act_effective_status(p_data jsonb, p_dept text default 'com_m', p_today date default null)
returns text language sql stable set search_path = public as $$
  select public.act_effective(p_data, p_dept, p_today)->>'status' $$;

revoke execute on function public.act_effective_core(jsonb, jsonb, date) from public, anon, authenticated;
revoke execute on function public.act_effective(jsonb, text, date) from public, anon, authenticated;
revoke execute on function public.act_effective_status(jsonb, text, date) from public, anon, authenticated;

-- 1) تقويم البوابة: الحالة المشتقة والبداية/النهاية الفعلية (من الموافقة عند غيابها) فلا يظهر المنتهي في الأيام الحالية والقادمة.
CREATE OR REPLACE FUNCTION public.portal_me_calendar(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); me jsonb := portal_me(p_s); ids text[];
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;
  return jsonb_build_object('ok', true, 'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', ac.id, 'n', ac.data->>'n', 'type', ac.data->>'type', 'title', ac.data->>'title',
      'mosque', coalesce(mm.m->>'name', ac.data->>'mosRaw', ''), 'area', mm.m->>'area', 'gov', coalesce(nullif(mm.m->>'gov', ''), ac.data->>'gov'),
      'days', ac.data->'days', 'daily', ac.data->'daily', 'time', ac.data->>'time', 'lect', ac.data->>'lect',
      'start', nullif(ef.e->>'start', ''), 'end', nullif(ef.e->>'end', ''), 'status', ef.e->>'status', 'doc', ac.data->>'doc') order by ef.e->>'start', ac.id), '[]')
    from acts ac cross join lateral (select public.act_effective(ac.data, ac.dept) e) ef
    left join lateral (select x m from refs r, jsonb_array_elements(r.data->'list') x where r.id = public.jl_ref('mosques') and x->>'id' = ac.data->>'mosque' limit 1) mm on true
    where ac.id = any(ids)));
end $function$;

-- 2) portal_info: الحالة المشتقة، والنهاية من الموافقة ثم من النشاط (لتصنيف «السابقة» في أنشطتي).
CREATE OR REPLACE FUNCTION public.portal_info(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with l as (select * from coord_links where token = p_token and active),
  docs as (select d from refs r, jsonb_array_elements(r.data->'list') d where r.id = public.jl_ref('docs')),
  mos as (select m from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques'))
  select case when (select comm from l) is null then jsonb_build_object('ok', false) else jsonb_build_object('ok', true, 'comm', (select comm from l),
    'mosques', (select coalesce(jsonb_agg(jsonb_build_object('id', m->>'id', 'name', m->>'name', 'area', m->>'area', 'gov', m->>'gov') order by m->>'gov', m->>'name'), '[]') from mos),
    'approvals', (select coalesce(jsonb_agg(jsonb_build_object('no', d->>'no', 'end', d->>'end', 'start', coalesce(d->>'start', d->>'date'), 'answer', ra.answer, 'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'type', a.data->>'type', 'title', a.data->>'title', 'mosque', coalesce((select m->>'name' from mos where m->>'id' = a.data->>'mosque'), a.data->>'mosRaw', ''), 'days', a.data->'days', 'time', a.data->>'time', 'lect', a.data->>'lect') order by a.data->>'mosque'), '[]') from acts a where a.data->>'doc' = d->>'no' and coalesce(a.data->>'status','') not in ('ملغى'))) order by d->>'end'), '[]') from docs left join renew_answers ra on ra.doc_no = d->>'no' where d->>'comm' in ((select comm from l), nullif(pa_family((select comm from l)), '')) and d->>'end' >= to_char(now(), 'YYYY-MM-DD')),
    'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.data->>'n', 'type', a.data->>'type', 'mosque', coalesce((select m->>'name' from mos where m->>'id' = a.data->>'mosque'), a.data->>'mosRaw', ''), 'area', (select m->>'area' from mos where m->>'id' = a.data->>'mosque'),
        'days', a.data->'days', 'daily', a.data->'daily', 'time', a.data->>'time', 'lect', a.data->>'lect', 'doc', a.data->>'doc', 'end', coalesce((select d->>'end' from docs where d->>'no' = a.data->>'doc'), nullif(a.data->>'end', '')), 'status', public.act_effective_status(a.data, a.dept)) order by a.data->>'mosque'), '[]')
      from acts a where a.data->>'comm' in ((select comm from l), pa_family((select comm from l))) and coalesce(a.data->>'status','') not in ('ملغى')),
    'team', (select coalesce(jsonb_agg(jsonb_build_object('name', c->>'name', 'role', c->>'role', 'phone', c->>'phone', 'email', c->>'email')), '[]') from refs r, jsonb_array_elements(r.data->'list') c where r.id = public.jl_ref('coords') and c->>'comm' = (select comm from l)),
    'circulars', (select coalesce(jsonb_agg(jsonb_build_object('no', d.no, 'kind', d.kind, 'title', d.title, 'body', d.body, 'at', d.issued_at) order by d.issued_at desc), '[]') from (select * from decisions where not coalesce(cancelled,false) and kind in ('تعميم','توجيه') order by issued_at desc limit 15) d),
    'requests', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (select jsonb_build_object('no', q.no, 'at', q.created_at, 'date', q.data->>'date', 'kind', coalesce(q.data->>'kind','جديد'), 'status', q.status, 'reply', q.data->>'reply', 'subj', coalesce(nullif(q.data->>'subj',''), nullif(q.data->>'org',''), 'طلب'),
        'stage', case when q.status = 'معتمد' then 'تم اعتماد الطلب' when q.status = 'مرفوض' then 'لم يُعتمد' when q.status = 'مكتمل' then 'تم' when exists (select 1 from watheqa_outbox o where o.req_id = q.id and o.status in ('pending','working','drafted')) then 'أُرسل إلى إدارة المساجد في وثيقة، بانتظار الرد' else 'وصل القسم وقيد الدراسة' end) || jsonb_build_object('doc', nullif(q.data->>'doc',''),
          'done', q.status in ('معتمد','مكتمل') or nullif(q.data->>'doc','') is not null,
          'permits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'no', p.no, 'code', p.code, 'mosque', p.data->>'mosque', 'sheikh', p.data->>'sheikh', 'date', p.data->>'date', 'until', p.until) order by p.issued_at), '[]')
             from permits p join acts ac on ac.id = p.act_id where nullif(q.data->>'doc','') is not null and ac.data->>'doc' = q.data->>'doc' and not coalesce(p.revoked,false))) x
      from requests q where q.data->>'comm' = (select comm from l) and q.created_at > now() - interval '180 days' order by q.created_at desc limit 30) s),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('period', period, 'at', created_at) order by created_at desc), '[]') from (select * from coord_reports where comm = (select comm from l) order by created_at desc limit 12) cr)) end $function$;

-- 3) jlp_portal_me: حساب «مسجّل» يرى حالة درسه المشتقة.
CREATE OR REPLACE FUNCTION public.jlp_portal_me(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s, true); i jsonb; L jsonb; ids text[];
begin
  i := portal_info(pa_link(a));
  if a.role = 'مسجّل' then
    return (select jsonb_build_object('ok', true, 'comm', a.comm, 'rec_only', true, 'me', jsonb_build_object('name', a.name, 'role', a.role),
      'rec', jsonb_build_object('kind', l.kind, 'khatib', l.khatib, 'mosque', l.mosque, 'act', l.act_id),
      'mosques', case when l.mosque is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('name', l.mosque)) end,
      'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', ac.id, 'type', ac.data->>'type', 'title', ac.data->>'title', 'mosque', ac.data->>'mosque', 'days', ac.data->'days', 'daily', ac.data->'daily', 'time', ac.data->>'time', 'lect', ac.data->>'lect', 'status', public.act_effective_status(ac.data, ac.dept))), '[]') from acts ac where ac.id = l.act_id))
      from rec_links l where l.account_id = a.id);
  end if;
  if a.role = 'شيخ' then
    if not coalesce((i->>'ok')::boolean, false) then return i; end if;
    select coalesce(jsonb_agg(x), '[]'), coalesce(array_agg(x->>'id'), '{}') into L, ids from jsonb_array_elements(i->'acts') x where pa_lect_match(x->>'lect', a.name);
    return jsonb_build_object('ok', true, 'comm', a.comm, 'mosques', i->'mosques', 'acts', L,
      'starts', (select coalesce(jsonb_object_agg(ac.id, ac.data->>'start'), '{}') from acts ac where ac.id = any(ids) and coalesce(ac.data->>'start','') <> ''),
      'permits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'no', p.no, 'code', p.code, 'act', p.act_id, 'mosque', p.data->>'mosque', 'topic', p.data->>'topic', 'date', p.data->>'date', 'time', p.data->>'time', 'until', p.until) order by p.until desc), '[]') from permits p where not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date - 365 and (p.act_id = any(ids) or (coalesce(p.act_id,'') = '' and pa_lect_match(p.data->>'sheikh', a.name)))),
      'me', jsonb_build_object('name', a.name, 'role', a.role, 'phone', a.phone));
  end if;
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(i->'acts','[]')) x;
  return i || jsonb_build_object('me', jsonb_build_object('name', a.name, 'role', a.role, 'phone', a.phone, 'email', a.email),
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'role', x.role, 'phone', x.phone, 'email', x.email, 'ready', x.pin_hash is not null, 'last', x.last_login) order by x.role desc, x.created_at), '[]') from portal_accounts x where x.comm = a.comm and x.active and x.role not in ('القسم','شيخ','مسجّل')),
    'requests', (select coalesce(jsonb_agg(r || jsonb_build_object('by', (select q.data->'by' from requests q where q.no = (r->>'no')::bigint))), '[]') from jsonb_array_elements(i->'requests') r),
    'starts', (select coalesce(jsonb_object_agg(ac.id, ac.data->>'start'), '{}') from acts ac where ac.id = any(ids) and coalesce(ac.data->>'start','') <> ''),
    'permits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'no', p.no, 'code', p.code, 'act', p.act_id, 'mosque', p.data->>'mosque', 'sheikh', p.data->>'sheikh', 'date', p.data->>'date', 'time', p.data->>'time', 'until', p.until) order by p.until desc), '[]') from permits p where not coalesce(p.revoked, false) and p.act_id = any(ids) and p.until >= (now() at time zone 'Asia/Kuwait')::date - 365));
end $function$;

-- 4) jlm_portal_lesson_start: لا يُسجَّل درس منتهٍ أو مؤجل.
CREATE OR REPLACE FUNCTION public.jlm_portal_lesson_start(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s, true); ac acts; t date := (now() at time zone 'Asia/Kuwait')::date; dw int := extract(dow from (now() at time zone 'Asia/Kuwait'))::int; tid uuid; mos text;
begin
  select * into ac from acts where id = p->>'act' and (data->>'comm' = a.comm or (a.role = 'شيخ' and data->>'comm' = pa_family(a.comm))) and coalesce(data->>'status','') not in ('ملغى','موقوف','مكتمل')
    and public.act_effective_status(data, dept) not in ('منتهٍ','مؤجل');
  if not pa_rec_ok(a, 'lesson', null, p->>'act') then return jsonb_build_object('ok',false,'msg','رابط التسجيل لدرس آخر'); end if;
  if ac.id is null or (a.role = 'شيخ' and not pa_lect_match(ac.data->>'lect', a.name)) then return jsonb_build_object('ok',false,'msg','اختر الدرس من قائمة دروسك'); end if;
  if not (coalesce((ac.data->>'daily')::boolean, false) or (ac.data->'days') @> to_jsonb(dw)) then
    return jsonb_build_object('ok',false,'msg','التسجيل متاح في يوم هذا الدرس فقط'); end if;
  if exists (select 1 from sermon_recs where act_id = ac.id and kind = 'lesson' and fri = t) then
    return jsonb_build_object('ok',false,'msg','سُجّل هذا الدرس اليوم، ولا يمكن تسجيله مرة ثانية'); end if;
  if (select count(*) from sermon_tickets where account_id = a.id and kind = 'lesson' and fri = t) >= 10 then
    return jsonb_build_object('ok',false,'msg','تجاوزت عدد المحاولات اليوم'); end if;
  mos := coalesce((select m->>'name' from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'id' = ac.data->>'mosque'), ac.data->>'mosRaw', '');
  insert into sermon_tickets(account_id, comm, mosque, fri, closes, kind, act_id) values (a.id, a.comm, mos, t, now() + interval '75 minutes', 'lesson', ac.id) returning id into tid;
  return jsonb_build_object('ok', true, 'ticket', tid, 'now', now(), 'closes', now() + interval '75 minutes', 'mosque', mos);
end $function$;

-- 5) jlm_portal_me_reclink: لا رابط تسجيل لدرس منتهٍ أو مؤجل.
CREATE OR REPLACE FUNCTION public.jlm_portal_me_reclink(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare a portal_accounts := pa_acc(p_s); k text := case when p->>'kind' = 'lesson' then 'lesson' else 'sermon' end;
  nm text := left(trim(coalesce(p->>'khatib','')),80); mos text := left(trim(coalesce(p->>'mosque','')),120); ac acts; rid uuid; t text;
  ex timestamptz := now() + make_interval(days => least(greatest(coalesce((p->>'days')::int,30),1),90));
begin
  if a.role not in ('منسق','نائب','القسم') then return jsonb_build_object('ok',false,'msg','رابط التسجيل للمنسق فقط'); end if;
  if nm = '' then return jsonb_build_object('ok',false,'msg', case when k='lesson' then 'اكتب اسم المحاضر' else 'اكتب اسم الخطيب' end); end if;
  if k = 'sermon' then
    if mos = '' or not exists (select 1 from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'name' = mos) then return jsonb_build_object('ok',false,'msg','اختر المسجد من القائمة'); end if;
  else
    select * into ac from acts where id = p->>'act' and data->>'comm' = a.comm and coalesce(data->>'status','') not in ('ملغى','موقوف','مكتمل')
      and public.act_effective_status(data, dept) not in ('منتهٍ','مؤجل');
    if ac.id is null then return jsonb_build_object('ok',false,'msg','اختر الدرس من قائمة دروس الجالية'); end if;
    mos := coalesce(ac.data->>'mosque','');
  end if;
  if (select count(*) from rec_links l join portal_accounts x on x.id = l.account_id where l.comm = a.comm and x.active) >= 60 then return jsonb_build_object('ok',false,'msg','الحد 60 رابطًا فعّالًا، أوقف القديم أولًا'); end if;
  insert into portal_accounts(comm, civil, name, role, added_by) values (a.comm, 'rec:' || gen_random_uuid(), nm, 'مسجّل', a.id) returning id into rid;
  insert into rec_links(account_id, comm, kind, khatib, mosque, act_id, created_by) values (rid, a.comm, k, nm, nullif(mos,''), ac.id, a.id);
  t := encode(gen_random_bytes(24), 'hex');
  insert into portal_sessions(token, account_id, expires) values (t, rid, ex);
  return jsonb_build_object('ok', true, 'id', rid, 'token', t, 'expires', ex);
end $function$;

-- 6) jlm_portal_me_rec_ctx: قائمة الدروس للتسجيل بلا المنتهي والمؤجل.
CREATE OR REPLACE FUNCTION public.jlm_portal_me_rec_ctx(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me portal_accounts := pa_acc(p_s);
begin
  if me.role not in ('منسق','نائب','القسم') then return jsonb_build_object('ok',false,'msg','للمنسق فقط'); end if;
  return jsonb_build_object('ok', true, 'mosques', (
    with mm as (select m->>'id' id, m->>'name' name, coalesce(m->>'area','') area from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques')),
    aa as (select ac.id, ac.data->>'type' typ, ac.data->>'title' title, ac.data->>'lect' lect, ac.data->>'time' tm, ac.data->'days' days, coalesce((ac.data->>'daily')::boolean,false) daily,
                 coalesce(mm.name, nullif(ac.data->>'mosque','')) mos, mm.area
          from acts ac left join mm on mm.id = ac.data->>'mosque'
          where ac.data->>'comm' = me.comm and coalesce(ac.data->>'status','') not in ('ملغى','موقوف','مكتمل')
            and public.act_effective_status(ac.data, ac.dept) not in ('منتهٍ','مؤجل')),
    kk as (select k.data->>'mosque' mos, coalesce(k.data->>'area','') area, array_remove(array[nullif(k.data->>'pri',''), nullif(k.data->>'bak','')], null) names
          from khatibs k where k.data->>'comm' = me.comm and coalesce(k.data->>'status','') not in ('موقوف','ملغى')),
    uu as (select mos, max(area) area from (select mos, area from aa union all select mos, area from kk) z where coalesce(mos,'') <> '' group by mos)
    select coalesce(jsonb_agg(jsonb_build_object('name', uu.mos, 'area', uu.area,
      'khatibs', (select coalesce(jsonb_agg(distinct n), '[]') from kk, unnest(kk.names) n where kk.mos = uu.mos),
      'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', aa.id, 'type', aa.typ, 'title', aa.title, 'lect', aa.lect, 'time', aa.tm, 'days', aa.days, 'daily', aa.daily)), '[]') from aa where aa.mos = uu.mos)
    ) order by uu.mos), '[]') from uu),
    'all', (select coalesce(jsonb_agg(m->>'name' order by m->>'name'), '[]') from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques')));
end $function$;

-- 7) jlm_acts_no_approval: الأنشطة القائمة بلا موافقة سارية (كان يستثني «منتهي» بإملاء لا يطابق أي قيمة).
CREATE OR REPLACE FUNCTION public.jlm_acts_no_approval()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select count(*)::int from acts a where public.act_effective_status(a.data, a.dept) not in ('ملغى','مؤجل','منتهٍ')
    and not exists (select 1 from refs r, jsonb_array_elements(r.data->'list') d where r.id = public.jl_ref('docs') and d->>'no' = a.data->>'doc' and coalesce(d->>'end','9999') >= to_char(now() at time zone 'Asia/Kuwait', 'YYYY-MM-DD')) $function$;

-- 8) jln_daily_notify: عدّ الأنشطة المرتبطة بموافقة توشك على الانتهاء بلا المنتهي فعلًا.
CREATE OR REPLACE FUNCTION public.jln_daily_notify()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare td date := (now() at time zone 'Asia/Kuwait')::date; d record; n int; b record; r record;
begin
  for d in select x->>'no' no, x->>'subj' subj, x->>'comm' comm, (x->>'end')::date e from refs, jsonb_array_elements(data->'list') x where refs.id = public.jl_ref('docs') and coalesce(x->>'end','') ~ '^\d{4}-\d{2}-\d{2}$' loop
    if d.e - td in (14, 7, 3, 1, 0) then
      select count(*) into n from acts where data->>'doc' = d.no and public.act_effective_status(data, dept, td) not in ('ملغى','مؤجل','منتهٍ');
      if n > 0 then perform notify_team('doc_expiring', case when d.e = td then 'تنتهي اليوم الموافقة ' || d.no else 'الموافقة ' || d.no || ' تنتهي بعد ' || (d.e - td) || ' يوم' end, coalesce(d.comm,'') || ' — ' || n || ' نشاط مرتبط بها — جدّد قبل الانتهاء', '#doc:' || d.no, null); end if;
    end if;
  end loop;
  for b in select * from bookings where day = td and status <> 'ملغى' loop
    perform notify(b.created_by, 'booking_today', 'تذكير: حجز اليوم ' || to_char(b.t_from, 'HH12:MI'), coalesce(nullif(b.data->>'title',''), b.data->>'comm', ''), '#bk:' || b.id);
  end loop;
  for b in select * from bookings where status = 'مبدئي' and day between td and td + 3 loop
    perform notify(b.created_by, 'booking_today', 'حجز مبدئي يحتاج تأكيد', to_char(b.day, 'DD/MM/YYYY') || ' — ' || coalesce(b.data->>'title',''), '#bk:' || b.id);
  end loop;
  if extract(dow from td) = 6 then
    select count(*) into n from khatibs k where not exists (select 1 from sermons s where s.kh_id = k.id::text and s.fri = td - 1);
    if n > 0 then perform notify_admins('sermon_missing', n || ' خطبة غير مسجلة لجمعة أمس', 'سجّلها من صفحة مكافآت الخطباء', '#rewards', null); end if;
  end if;
  select count(*) into n from requests where status = 'جديد' and created_at < now() - interval '2 days';
  if n > 0 then perform notify_admins('request_waiting', n || ' طلب وارد بانتظار المراجعة', 'أكثر من يومين بدون إجراء', '#inbox', null); end if;
  for r in select * from requests where data->'ack' is null and status not in ('مرفوض') and created_at < now() - interval '1 day' and created_at > now() - interval '10 days' loop
    perform notify(r.created_by, 'request_ack', 'لم يُؤكد استلام الطلب ط-' || r.no || ' للمنسق', coalesce(r.data->>'org', r.data->>'comm', ''), '#req:' || r.id);
  end loop;
end $function$;

-- 9) permit_check_act: لا إشعار نقص بيانات لنشاط ملغى أو مكتمل أو منتهٍ (النهاية الفعلية تشمل نهاية الموافقة).
CREATE OR REPLACE FUNCTION public.permit_check_act(p_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a jsonb; dp text; ep date := permit_epoch_day(); ad date; miss text[]; h text; u record; nm text;
begin
  if ep is null then return; end if;
  select data, dept into a, dp from acts where id = p_id; if not found then return; end if;
  if btrim(coalesce(a->>'doc', '')) = '' or public.act_effective_status(a, dp) in ('ملغى', 'مكتمل', 'منتهٍ') then return; end if;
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
end $function$;

-- ======================= التراجع =======================
-- النصوص الأصلية للدوال التسع قبل v219 (من pg_get_functiondef)، ثم حذف الدوال المساعدة. لا بيانات للتراجع عنها (acts لم تُمس).
/*
CREATE OR REPLACE FUNCTION public.portal_me_calendar(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); me jsonb := portal_me(p_s); ids text[];
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;
  return jsonb_build_object('ok', true, 'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', ac.id, 'n', ac.data->>'n', 'type', ac.data->>'type', 'title', ac.data->>'title',
      'mosque', coalesce(mm.m->>'name', ac.data->>'mosRaw', ''), 'area', mm.m->>'area', 'gov', coalesce(nullif(mm.m->>'gov', ''), ac.data->>'gov'),
      'days', ac.data->'days', 'daily', ac.data->'daily', 'time', ac.data->>'time', 'lect', ac.data->>'lect',
      'start', ac.data->>'start', 'end', ac.data->>'end', 'status', ac.data->>'status', 'doc', ac.data->>'doc') order by ac.data->>'start', ac.id), '[]')
    from acts ac left join lateral (select x m from refs r, jsonb_array_elements(r.data->'list') x where r.id = public.jl_ref('mosques') and x->>'id' = ac.data->>'mosque' limit 1) mm on true
    where ac.id = any(ids)));
end $function$;

CREATE OR REPLACE FUNCTION public.portal_info(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with l as (select * from coord_links where token = p_token and active),
  docs as (select d from refs r, jsonb_array_elements(r.data->'list') d where r.id = public.jl_ref('docs')),
  mos as (select m from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques'))
  select case when (select comm from l) is null then jsonb_build_object('ok', false) else jsonb_build_object('ok', true, 'comm', (select comm from l),
    'mosques', (select coalesce(jsonb_agg(jsonb_build_object('id', m->>'id', 'name', m->>'name', 'area', m->>'area', 'gov', m->>'gov') order by m->>'gov', m->>'name'), '[]') from mos),
    'approvals', (select coalesce(jsonb_agg(jsonb_build_object('no', d->>'no', 'end', d->>'end', 'start', coalesce(d->>'start', d->>'date'), 'answer', ra.answer, 'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'type', a.data->>'type', 'title', a.data->>'title', 'mosque', coalesce((select m->>'name' from mos where m->>'id' = a.data->>'mosque'), a.data->>'mosRaw', ''), 'days', a.data->'days', 'time', a.data->>'time', 'lect', a.data->>'lect') order by a.data->>'mosque'), '[]') from acts a where a.data->>'doc' = d->>'no' and coalesce(a.data->>'status','') not in ('ملغى'))) order by d->>'end'), '[]') from docs left join renew_answers ra on ra.doc_no = d->>'no' where d->>'comm' in ((select comm from l), nullif(pa_family((select comm from l)), '')) and d->>'end' >= to_char(now(), 'YYYY-MM-DD')),
    'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.data->>'n', 'type', a.data->>'type', 'mosque', coalesce((select m->>'name' from mos where m->>'id' = a.data->>'mosque'), a.data->>'mosRaw', ''), 'area', (select m->>'area' from mos where m->>'id' = a.data->>'mosque'),
        'days', a.data->'days', 'daily', a.data->'daily', 'time', a.data->>'time', 'lect', a.data->>'lect', 'doc', a.data->>'doc', 'end', (select d->>'end' from docs where d->>'no' = a.data->>'doc'), 'status', a.data->>'status') order by a.data->>'mosque'), '[]')
      from acts a where a.data->>'comm' in ((select comm from l), pa_family((select comm from l))) and coalesce(a.data->>'status','') not in ('ملغى')),
    'team', (select coalesce(jsonb_agg(jsonb_build_object('name', c->>'name', 'role', c->>'role', 'phone', c->>'phone', 'email', c->>'email')), '[]') from refs r, jsonb_array_elements(r.data->'list') c where r.id = public.jl_ref('coords') and c->>'comm' = (select comm from l)),
    'circulars', (select coalesce(jsonb_agg(jsonb_build_object('no', d.no, 'kind', d.kind, 'title', d.title, 'body', d.body, 'at', d.issued_at) order by d.issued_at desc), '[]') from (select * from decisions where not coalesce(cancelled,false) and kind in ('تعميم','توجيه') order by issued_at desc limit 15) d),
    'requests', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (select jsonb_build_object('no', q.no, 'at', q.created_at, 'date', q.data->>'date', 'kind', coalesce(q.data->>'kind','جديد'), 'status', q.status, 'reply', q.data->>'reply', 'subj', coalesce(nullif(q.data->>'subj',''), nullif(q.data->>'org',''), 'طلب'),
        'stage', case when q.status = 'معتمد' then 'تم اعتماد الطلب' when q.status = 'مرفوض' then 'لم يُعتمد' when q.status = 'مكتمل' then 'تم' when exists (select 1 from watheqa_outbox o where o.req_id = q.id and o.status in ('pending','working','drafted')) then 'أُرسل إلى إدارة المساجد في وثيقة، بانتظار الرد' else 'وصل القسم وقيد الدراسة' end) || jsonb_build_object('doc', nullif(q.data->>'doc',''),
          'done', q.status in ('معتمد','مكتمل') or nullif(q.data->>'doc','') is not null,
          'permits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'no', p.no, 'code', p.code, 'mosque', p.data->>'mosque', 'sheikh', p.data->>'sheikh', 'date', p.data->>'date', 'until', p.until) order by p.issued_at), '[]')
             from permits p join acts ac on ac.id = p.act_id where nullif(q.data->>'doc','') is not null and ac.data->>'doc' = q.data->>'doc' and not coalesce(p.revoked,false))) x
      from requests q where q.data->>'comm' = (select comm from l) and q.created_at > now() - interval '180 days' order by q.created_at desc limit 30) s),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('period', period, 'at', created_at) order by created_at desc), '[]') from (select * from coord_reports where comm = (select comm from l) order by created_at desc limit 12) cr)) end $function$;

CREATE OR REPLACE FUNCTION public.jlp_portal_me(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s, true); i jsonb; L jsonb; ids text[];
begin
  i := portal_info(pa_link(a));
  if a.role = 'مسجّل' then
    return (select jsonb_build_object('ok', true, 'comm', a.comm, 'rec_only', true, 'me', jsonb_build_object('name', a.name, 'role', a.role),
      'rec', jsonb_build_object('kind', l.kind, 'khatib', l.khatib, 'mosque', l.mosque, 'act', l.act_id),
      'mosques', case when l.mosque is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('name', l.mosque)) end,
      'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', ac.id, 'type', ac.data->>'type', 'title', ac.data->>'title', 'mosque', ac.data->>'mosque', 'days', ac.data->'days', 'daily', ac.data->'daily', 'time', ac.data->>'time', 'lect', ac.data->>'lect', 'status', ac.data->>'status')), '[]') from acts ac where ac.id = l.act_id))
      from rec_links l where l.account_id = a.id);
  end if;
  if a.role = 'شيخ' then
    if not coalesce((i->>'ok')::boolean, false) then return i; end if;
    select coalesce(jsonb_agg(x), '[]'), coalesce(array_agg(x->>'id'), '{}') into L, ids from jsonb_array_elements(i->'acts') x where pa_lect_match(x->>'lect', a.name);
    return jsonb_build_object('ok', true, 'comm', a.comm, 'mosques', i->'mosques', 'acts', L,
      'starts', (select coalesce(jsonb_object_agg(ac.id, ac.data->>'start'), '{}') from acts ac where ac.id = any(ids) and coalesce(ac.data->>'start','') <> ''),
      'permits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'no', p.no, 'code', p.code, 'act', p.act_id, 'mosque', p.data->>'mosque', 'topic', p.data->>'topic', 'date', p.data->>'date', 'time', p.data->>'time', 'until', p.until) order by p.until desc), '[]') from permits p where not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date - 365 and (p.act_id = any(ids) or (coalesce(p.act_id,'') = '' and pa_lect_match(p.data->>'sheikh', a.name)))),
      'me', jsonb_build_object('name', a.name, 'role', a.role, 'phone', a.phone));
  end if;
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(i->'acts','[]')) x;
  return i || jsonb_build_object('me', jsonb_build_object('name', a.name, 'role', a.role, 'phone', a.phone, 'email', a.email),
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'role', x.role, 'phone', x.phone, 'email', x.email, 'ready', x.pin_hash is not null, 'last', x.last_login) order by x.role desc, x.created_at), '[]') from portal_accounts x where x.comm = a.comm and x.active and x.role not in ('القسم','شيخ','مسجّل')),
    'requests', (select coalesce(jsonb_agg(r || jsonb_build_object('by', (select q.data->'by' from requests q where q.no = (r->>'no')::bigint))), '[]') from jsonb_array_elements(i->'requests') r),
    'starts', (select coalesce(jsonb_object_agg(ac.id, ac.data->>'start'), '{}') from acts ac where ac.id = any(ids) and coalesce(ac.data->>'start','') <> ''),
    'permits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'no', p.no, 'code', p.code, 'act', p.act_id, 'mosque', p.data->>'mosque', 'sheikh', p.data->>'sheikh', 'date', p.data->>'date', 'time', p.data->>'time', 'until', p.until) order by p.until desc), '[]') from permits p where not coalesce(p.revoked, false) and p.act_id = any(ids) and p.until >= (now() at time zone 'Asia/Kuwait')::date - 365));
end $function$;

CREATE OR REPLACE FUNCTION public.jlm_portal_lesson_start(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s, true); ac acts; t date := (now() at time zone 'Asia/Kuwait')::date; dw int := extract(dow from (now() at time zone 'Asia/Kuwait'))::int; tid uuid; mos text;
begin
  select * into ac from acts where id = p->>'act' and (data->>'comm' = a.comm or (a.role = 'شيخ' and data->>'comm' = pa_family(a.comm))) and coalesce(data->>'status','') not in ('ملغى','موقوف','مكتمل');
  if not pa_rec_ok(a, 'lesson', null, p->>'act') then return jsonb_build_object('ok',false,'msg','رابط التسجيل لدرس آخر'); end if;
  if ac.id is null or (a.role = 'شيخ' and not pa_lect_match(ac.data->>'lect', a.name)) then return jsonb_build_object('ok',false,'msg','اختر الدرس من قائمة دروسك'); end if;
  if not (coalesce((ac.data->>'daily')::boolean, false) or (ac.data->'days') @> to_jsonb(dw)) then
    return jsonb_build_object('ok',false,'msg','التسجيل متاح في يوم هذا الدرس فقط'); end if;
  if exists (select 1 from sermon_recs where act_id = ac.id and kind = 'lesson' and fri = t) then
    return jsonb_build_object('ok',false,'msg','سُجّل هذا الدرس اليوم، ولا يمكن تسجيله مرة ثانية'); end if;
  if (select count(*) from sermon_tickets where account_id = a.id and kind = 'lesson' and fri = t) >= 10 then
    return jsonb_build_object('ok',false,'msg','تجاوزت عدد المحاولات اليوم'); end if;
  mos := coalesce((select m->>'name' from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'id' = ac.data->>'mosque'), ac.data->>'mosRaw', '');
  insert into sermon_tickets(account_id, comm, mosque, fri, closes, kind, act_id) values (a.id, a.comm, mos, t, now() + interval '75 minutes', 'lesson', ac.id) returning id into tid;
  return jsonb_build_object('ok', true, 'ticket', tid, 'now', now(), 'closes', now() + interval '75 minutes', 'mosque', mos);
end $function$;

CREATE OR REPLACE FUNCTION public.jlm_portal_me_reclink(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare a portal_accounts := pa_acc(p_s); k text := case when p->>'kind' = 'lesson' then 'lesson' else 'sermon' end;
  nm text := left(trim(coalesce(p->>'khatib','')),80); mos text := left(trim(coalesce(p->>'mosque','')),120); ac acts; rid uuid; t text;
  ex timestamptz := now() + make_interval(days => least(greatest(coalesce((p->>'days')::int,30),1),90));
begin
  if a.role not in ('منسق','نائب','القسم') then return jsonb_build_object('ok',false,'msg','رابط التسجيل للمنسق فقط'); end if;
  if nm = '' then return jsonb_build_object('ok',false,'msg', case when k='lesson' then 'اكتب اسم المحاضر' else 'اكتب اسم الخطيب' end); end if;
  if k = 'sermon' then
    if mos = '' or not exists (select 1 from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'name' = mos) then return jsonb_build_object('ok',false,'msg','اختر المسجد من القائمة'); end if;
  else
    select * into ac from acts where id = p->>'act' and data->>'comm' = a.comm and coalesce(data->>'status','') not in ('ملغى','موقوف','مكتمل');
    if ac.id is null then return jsonb_build_object('ok',false,'msg','اختر الدرس من قائمة دروس الجالية'); end if;
    mos := coalesce(ac.data->>'mosque','');
  end if;
  if (select count(*) from rec_links l join portal_accounts x on x.id = l.account_id where l.comm = a.comm and x.active) >= 60 then return jsonb_build_object('ok',false,'msg','الحد 60 رابطًا فعّالًا، أوقف القديم أولًا'); end if;
  insert into portal_accounts(comm, civil, name, role, added_by) values (a.comm, 'rec:' || gen_random_uuid(), nm, 'مسجّل', a.id) returning id into rid;
  insert into rec_links(account_id, comm, kind, khatib, mosque, act_id, created_by) values (rid, a.comm, k, nm, nullif(mos,''), ac.id, a.id);
  t := encode(gen_random_bytes(24), 'hex');
  insert into portal_sessions(token, account_id, expires) values (t, rid, ex);
  return jsonb_build_object('ok', true, 'id', rid, 'token', t, 'expires', ex);
end $function$;

CREATE OR REPLACE FUNCTION public.jlm_portal_me_rec_ctx(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me portal_accounts := pa_acc(p_s);
begin
  if me.role not in ('منسق','نائب','القسم') then return jsonb_build_object('ok',false,'msg','للمنسق فقط'); end if;
  return jsonb_build_object('ok', true, 'mosques', (
    with mm as (select m->>'id' id, m->>'name' name, coalesce(m->>'area','') area from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques')),
    aa as (select ac.id, ac.data->>'type' typ, ac.data->>'title' title, ac.data->>'lect' lect, ac.data->>'time' tm, ac.data->'days' days, coalesce((ac.data->>'daily')::boolean,false) daily,
                 coalesce(mm.name, nullif(ac.data->>'mosque','')) mos, mm.area
          from acts ac left join mm on mm.id = ac.data->>'mosque'
          where ac.data->>'comm' = me.comm and coalesce(ac.data->>'status','') not in ('ملغى','موقوف','مكتمل')),
    kk as (select k.data->>'mosque' mos, coalesce(k.data->>'area','') area, array_remove(array[nullif(k.data->>'pri',''), nullif(k.data->>'bak','')], null) names
          from khatibs k where k.data->>'comm' = me.comm and coalesce(k.data->>'status','') not in ('موقوف','ملغى')),
    uu as (select mos, max(area) area from (select mos, area from aa union all select mos, area from kk) z where coalesce(mos,'') <> '' group by mos)
    select coalesce(jsonb_agg(jsonb_build_object('name', uu.mos, 'area', uu.area,
      'khatibs', (select coalesce(jsonb_agg(distinct n), '[]') from kk, unnest(kk.names) n where kk.mos = uu.mos),
      'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', aa.id, 'type', aa.typ, 'title', aa.title, 'lect', aa.lect, 'time', aa.tm, 'days', aa.days, 'daily', aa.daily)), '[]') from aa where aa.mos = uu.mos)
    ) order by uu.mos), '[]') from uu),
    'all', (select coalesce(jsonb_agg(m->>'name' order by m->>'name'), '[]') from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques')));
end $function$;

CREATE OR REPLACE FUNCTION public.jlm_acts_no_approval()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select count(*)::int from acts a where coalesce(a.data->>'status','') not in ('ملغى','مؤجل','منتهي')
    and not exists (select 1 from refs r, jsonb_array_elements(r.data->'list') d where r.id = public.jl_ref('docs') and d->>'no' = a.data->>'doc' and coalesce(d->>'end','9999') >= to_char(now() at time zone 'Asia/Kuwait', 'YYYY-MM-DD')) $function$;

CREATE OR REPLACE FUNCTION public.jln_daily_notify()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare td date := (now() at time zone 'Asia/Kuwait')::date; d record; n int; b record; r record;
begin
  for d in select x->>'no' no, x->>'subj' subj, x->>'comm' comm, (x->>'end')::date e from refs, jsonb_array_elements(data->'list') x where refs.id = public.jl_ref('docs') and coalesce(x->>'end','') ~ '^\d{4}-\d{2}-\d{2}$' loop
    if d.e - td in (14, 7, 3, 1, 0) then
      select count(*) into n from acts where data->>'doc' = d.no and coalesce(data->>'status','') not in ('ملغى','مؤجل');
      if n > 0 then perform notify_team('doc_expiring', case when d.e = td then 'تنتهي اليوم الموافقة ' || d.no else 'الموافقة ' || d.no || ' تنتهي بعد ' || (d.e - td) || ' يوم' end, coalesce(d.comm,'') || ' — ' || n || ' نشاط مرتبط بها — جدّد قبل الانتهاء', '#doc:' || d.no, null); end if;
    end if;
  end loop;
  for b in select * from bookings where day = td and status <> 'ملغى' loop
    perform notify(b.created_by, 'booking_today', 'تذكير: حجز اليوم ' || to_char(b.t_from, 'HH12:MI'), coalesce(nullif(b.data->>'title',''), b.data->>'comm', ''), '#bk:' || b.id);
  end loop;
  for b in select * from bookings where status = 'مبدئي' and day between td and td + 3 loop
    perform notify(b.created_by, 'booking_today', 'حجز مبدئي يحتاج تأكيد', to_char(b.day, 'DD/MM/YYYY') || ' — ' || coalesce(b.data->>'title',''), '#bk:' || b.id);
  end loop;
  if extract(dow from td) = 6 then
    select count(*) into n from khatibs k where not exists (select 1 from sermons s where s.kh_id = k.id::text and s.fri = td - 1);
    if n > 0 then perform notify_admins('sermon_missing', n || ' خطبة غير مسجلة لجمعة أمس', 'سجّلها من صفحة مكافآت الخطباء', '#rewards', null); end if;
  end if;
  select count(*) into n from requests where status = 'جديد' and created_at < now() - interval '2 days';
  if n > 0 then perform notify_admins('request_waiting', n || ' طلب وارد بانتظار المراجعة', 'أكثر من يومين بدون إجراء', '#inbox', null); end if;
  for r in select * from requests where data->'ack' is null and status not in ('مرفوض') and created_at < now() - interval '1 day' and created_at > now() - interval '10 days' loop
    perform notify(r.created_by, 'request_ack', 'لم يُؤكد استلام الطلب ط-' || r.no || ' للمنسق', coalesce(r.data->>'org', r.data->>'comm', ''), '#req:' || r.id);
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION public.permit_check_act(p_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$;

drop function if exists public.act_effective_status(jsonb, text, date);
drop function if exists public.act_effective(jsonb, text, date);
drop function if exists public.act_effective_core(jsonb, jsonb, date);
*/

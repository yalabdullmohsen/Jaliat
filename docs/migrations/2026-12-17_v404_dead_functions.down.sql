-- استرجاع الدوال المحذوفة في v404 كما كانت، بملكيتها وصلاحياتها.
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION public.tx_links(p_no text, p_wid text, p_rq uuid, p_comm text, p_at date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
with w as (select * from watheqa_docs where id = p_wid),
ap as (select e->>'no' no, e->>'comm' comm, tx_d(e->>'date') dt
       from refs r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.data->'list') = 'array' then r.data->'list' else '[]'::jsonb end) e
       where r.id ~ '(^|:)docs$' and coalesce(e->>'no', '') <> ''),
rq as (select * from requests where id = p_rq),
ano as (select coalesce(nullif(p_no, ''), (select nullif(data->>'doc', '') from rq)) no),
acts1 as (select a.id, a.data, 'رقم الموافقة في النشاط'::text via from acts a, ano where ano.no is not null and a.data->>'doc' = ano.no
          union select a.id, a.data, 'النشاط مربوط في الكتاب' from acts a, w where a.id = any(w.links)),
perm1 as (select p.*, 'تصريح النشاط'::text via from permits p where p.act_id in (select id from acts1)),
c as (
  select 'act' t, a.id, concat_ws(' · ', coalesce(nullif(a.data->>'title', ''), nullif(a.data->>'type', ''), 'نشاط'), nullif(split_part(a.data->>'mosque', '،', 1), ''), nullif(a.data->>'lect', '')) label, 'مؤكد' st, a.via from acts1 a
  union all select 'permit', p.id::text, 'تصريح ' || coalesce(p.no, '') || case when coalesce(p.revoked, false) then ' (ملغى)' else ' حتى ' || coalesce(p.until::text, '') end, 'مؤكد', p.via from perm1 p
  union all select 'booking', b.id::text, coalesce(nullif(b.data->>'title', ''), 'حجز قاعة') || ' · ' || b.day || ' · ' || coalesce(b.status, ''), 'مؤكد', 'الحجز مربوط بالكتاب'
    from bookings b, ano where b.data->>'watheqa_id' = p_wid or (ano.no is not null and (b.data->>'watheqa_no' = ano.no or b.data->'watheqa_docs' ? ano.no))
  union all select 'task', k.id::text, 'مهمة ' || coalesce(k.no::text, '') || ': ' || left(coalesce(k.title, ''), 70), 'مؤكد', 'مهمة الكتاب' from tasks k where p_wid is not null and k.link = '#wq:' || p_wid
  union all select 'task', k.id::text, 'مهمة ' || coalesce(k.no::text, '') || ': ' || left(coalesce(k.title, ''), 70), 'مؤكد', 'مهمة إصدار التصريح'
    from tasks k where k.id in (select g.task_id from permit_grants g where g.permit_id in (select id from perm1) or g.preset->>'act_id' in (select id from acts1))
  union all select 'wq', v.id, coalesce(v.kind, 'كتاب') || ' ' || coalesce(v.no, ''), 'مؤكد', x.via from (
      select w.parent id, 'الكتاب الأصل' via from w where w.parent is not null
      union all select v.id, 'كتاب لاحق (رد أو متابعة)' from watheqa_docs v where p_wid is not null and v.parent = p_wid
      union all select l, 'مربوط في الكتاب' from w, unnest(w.links) l
      union all select v.id, 'يذكر رقم الموافقة مرجعًا' from watheqa_docs v, ano where ano.no is not null and ano.no = any(v.refs)
      union all select v.id, 'مرجع في الكتاب' from watheqa_docs v, w where v.no = any(w.refs)
      union all select v.id, 'كتاب الموافقة في وثيقة' from watheqa_docs v, ano where p_rq is not null and ano.no is not null and v.no = ano.no) x
    join watheqa_docs v on v.id = x.id where v.id is distinct from p_wid
  union all select 'approval', ap.no, 'موافقة ' || ap.no || coalesce(' · ' || nullif(ap.comm, ''), ''), 'مؤكد', x.via from (
      select r2 no, 'مرجع في الكتاب' via from w, unnest(w.refs) r2
      union all select ano.no, 'رقم الموافقة في الطلب' from ano where p_rq is not null) x
    join ap on ap.no = x.no where ap.no is distinct from p_no
  union all select 'request', q.id::text, 'طلب منسق ط-' || coalesce(q.no::text, ''), 'مؤكد', 'رقم الموافقة في الطلب' from requests q, ano where ano.no is not null and q.data->>'doc' = ano.no and q.id is distinct from p_rq
  union all select 'wq', v.id, coalesce(v.kind, 'كتاب') || ' ' || coalesce(v.no, ''), 'مقترح', 'رقم المرجع بترتيب معكوس'
    from w, unnest(w.refs) r2 join watheqa_docs v on v.no = split_part(r2, '-', 2) || '-' || split_part(r2, '-', 1) where r2 ~ '^\d+-\d+$' and v.id <> w.id
  union all select * from (select 'act', a.id, concat_ws(' · ', coalesce(nullif(a.data->>'title', ''), 'نشاط'), nullif(split_part(a.data->>'mosque', '،', 1), ''), nullif(a.data->>'lect', '')), 'مقترح', 'نفس الجالية بلا رقم موافقة'
    from acts a where p_no is not null and p_rq is null and nullif(trim(split_part(p_comm, ' - ', 1)), '') is not null and coalesce(a.data->>'doc', '') = ''
      and a.data->>'comm' = trim(split_part(p_comm, ' - ', 1)) and not exists (select 1 from acts1) order by a.id limit 5) s1
  union all select * from (select 'approval', ap.no, 'موافقة ' || ap.no || coalesce(' · ' || nullif(ap.comm, ''), ''), 'مقترح', 'موافقة لاحقة لنفس الجالية'
    from ap, rq where (select no from ano) is null and nullif(rq.data->>'comm', '') is not null and split_part(ap.comm, ' - ', 1) = rq.data->>'comm'
      and ap.dt >= p_at and ap.dt <= p_at + 60 order by ap.dt limit 3) s2
)
select coalesce(jsonb_agg(jsonb_build_object('t', t, 'id', id, 'label', label, 'st', st, 'via', via)
         order by case st when 'مؤكد' then 0 else 1 end, array_position(array['approval','wq','request','act','permit','booking','task'], t), label), '[]'::jsonb)
from (select distinct on (t, id) * from c where id is not null order by t, id, case st when 'مؤكد' then 0 else 1 end) d
$function$;
alter function public.tx_links(p_no text, p_wid text, p_rq uuid, p_comm text, p_at date) owner to postgres;
revoke all on function public.tx_links(p_no text, p_wid text, p_rq uuid, p_comm text, p_at date) from public, anon, authenticated;
grant execute on function public.tx_links(p_no text, p_wid text, p_rq uuid, p_comm text, p_at date) to authenticated;
grant execute on function public.tx_links(p_no text, p_wid text, p_rq uuid, p_comm text, p_at date) to service_role;
grant execute on function public.tx_links(p_no text, p_wid text, p_rq uuid, p_comm text, p_at date) to jl_portal;
CREATE OR REPLACE FUNCTION public.portal_me_report(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s); r jsonb;
begin r := portal_report(pa_link(a), p || jsonb_build_object('coord', a.name, 'phone', coalesce(a.phone,'')));
  update coord_reports set data = data || jsonb_build_object('by', jsonb_build_object('name', a.name, 'role', a.role)), coord = a.name || case when a.role = 'نائب' then ' (نائب المنسق)' else '' end where comm = a.comm and created_at = now();
  return r; end $function$;
alter function public.portal_me_report(p_s text, p jsonb) owner to jl_portal;
revoke all on function public.portal_me_report(p_s text, p jsonb) from public, anon, authenticated;
grant execute on function public.portal_me_report(p_s text, p jsonb) to anon;
grant execute on function public.portal_me_report(p_s text, p jsonb) to authenticated;
grant execute on function public.portal_me_report(p_s text, p jsonb) to service_role;
CREATE OR REPLACE FUNCTION public.portal_report(p_token text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare l coord_links;
begin
  select * into l from coord_links where token = p_token and active; if not found then raise exception 'الرابط غير صالح'; end if;
  if coalesce(trim(p->>'coord'),'') = '' then raise exception 'اكتب اسمك'; end if;
  if (select count(*) from coord_reports where comm = l.comm and created_at > now() - interval '1 hour') >= 3 then raise exception 'حاول بعد قليل'; end if;
  insert into coord_reports(comm, period, coord, phone, data) values (l.comm, left(coalesce(p->>'period',''), 20), left(trim(p->>'coord'), 80), left(coalesce(p->>'phone',''), 20),
    jsonb_build_object('attend', p->'attend', 'converts', p->'converts', 'lessons', p->'lessons', 'notes', left(coalesce(p->>'notes',''), 3000), 'needs', left(coalesce(p->>'needs',''), 1500)));
  perform notify_team('coord_report', 'تقرير شهري من منسق ' || l.comm, left(coalesce(p->>'notes',''), 140), '#portal', null);
  return jsonb_build_object('ok', true);
end $function$;
alter function public.portal_report(p_token text, p jsonb) owner to postgres;
revoke all on function public.portal_report(p_token text, p jsonb) from public, anon, authenticated;
grant execute on function public.portal_report(p_token text, p jsonb) to service_role;
grant execute on function public.portal_report(p_token text, p jsonb) to jl_portal;
CREATE OR REPLACE FUNCTION public.portal_me_khatib_links(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if public.jl_acc_dept($1) <> 'com_m' then return '[]'::jsonb; end if; return public.jlm_portal_me_khatib_links($1); end $function$;
alter function public.portal_me_khatib_links(p_s text) owner to postgres;
revoke all on function public.portal_me_khatib_links(p_s text) from public, anon, authenticated;
grant execute on function public.portal_me_khatib_links(p_s text) to service_role;
CREATE OR REPLACE FUNCTION public.jlm_portal_me_khatib_links(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s); l coord_links; k record; w text; nm text; tk text; out jsonb := '[]'::jsonb;
begin
  select * into l from coord_links where token = pa_link(a);
  if not found then raise exception 'الرابط غير صالح'; end if;
  for k in select id, data from khatibs where data->>'comm' in (l.comm, pa_family(l.comm)) order by data->>'gov', data->>'mosque' loop
    foreach w in array array['pri','bak'] loop
      nm := nullif(trim(k.data->>w), ''); continue when nm is null;
      select token into tk from khatib_links where kh_id = k.id::text and who = w and active limit 1;
      if tk is null then tk := substr(md5(random()::text || clock_timestamp()::text || k.id::text || w), 1, 16); insert into khatib_links(token, kh_id, who, active) values (tk, k.id::text, w, true); end if;
      out := out || jsonb_build_object('mosque', k.data->>'mosque', 'area', k.data->>'area', 'who', w, 'name', nm, 'token', tk);
    end loop;
  end loop;
  return out;
end $function$;
alter function public.jlm_portal_me_khatib_links(p_s text) owner to postgres;
revoke all on function public.jlm_portal_me_khatib_links(p_s text) from public, anon, authenticated;
grant execute on function public.jlm_portal_me_khatib_links(p_s text) to service_role;
CREATE OR REPLACE FUNCTION public.sermon_import_commit(p_rows jsonb, p_dry boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin perform public.sermon_import_guard(); return public.jlm_sermon_import_commit(p_rows, p_dry); end $function$;
alter function public.sermon_import_commit(p_rows jsonb, p_dry boolean) owner to postgres;
revoke all on function public.sermon_import_commit(p_rows jsonb, p_dry boolean) from public, anon, authenticated;
grant execute on function public.sermon_import_commit(p_rows jsonb, p_dry boolean) to authenticated;
grant execute on function public.sermon_import_commit(p_rows jsonb, p_dry boolean) to service_role;
CREATE OR REPLACE FUNCTION public.sermon_import_promote(p_dry boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin perform public.sermon_import_guard(); return public.jlm_sermon_import_promote(p_dry); end $function$;
alter function public.sermon_import_promote(p_dry boolean) owner to postgres;
revoke all on function public.sermon_import_promote(p_dry boolean) from public, anon, authenticated;
grant execute on function public.sermon_import_promote(p_dry boolean) to authenticated;
grant execute on function public.sermon_import_promote(p_dry boolean) to service_role;
CREATE OR REPLACE FUNCTION public.sermon_import_promote_other(p_dry boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin perform public.sermon_import_guard(); return public.jlm_sermon_import_promote_other(p_dry); end $function$;
alter function public.sermon_import_promote_other(p_dry boolean) owner to postgres;
revoke all on function public.sermon_import_promote_other(p_dry boolean) from public, anon, authenticated;
grant execute on function public.sermon_import_promote_other(p_dry boolean) to authenticated;
grant execute on function public.sermon_import_promote_other(p_dry boolean) to service_role;
CREATE OR REPLACE FUNCTION public.jlm_sermon_import_commit(p_rows jsonb, p_dry boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb; d date; cid text; nm text; st text; notes text[]; info text[]; rs text; h text; ocr numeric; pg int; sf text;
  mc int; mk text; mw text; dn text; kmos text; ins int := 0; dup int := 0; rej jsonb := '[]'; rev int := 0; seen text[] := '{}'; mosq text; cnt_new int;
  rm text; ismeta boolean;
begin
  if not (session_user in ('postgres','supabase_admin') or (select my_role()) in ('admin','editor')) then raise exception 'غير مصرّح'; end if;
  if jsonb_typeof(p_rows) <> 'array' then raise exception 'الصيغة غير صحيحة'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    sf := btrim(coalesce(r->>'source_file','')); pg := nullif(r->>'source_page','')::int; h := btrim(coalesce(r->>'record_hash',''));
    begin d := nullif(r->>'sermon_date','')::date; exception when others then d := null; end;
    if sf = '' or pg is null or pg < 1 then rej := rej || jsonb_build_object('hash',h,'why','بلا ملف/صفحة مصدر'); continue; end if;
    if d is null or d not between date '2026-10-01' and date '2026-10-31' then rej := rej || jsonb_build_object('hash',h,'file',sf,'page',pg,'why','تاريخ خارج أكتوبر 2026 أو غير صالح','raw',r->>'sermon_date','civil',r->>'civil_id'); continue; end if;
    if h = '' then rej := rej || jsonb_build_object('file',sf,'page',pg,'why','بلا record_hash'); continue; end if;
    if h = any(seen) then dup := dup + 1; continue; end if; seen := seen || h;
    nm := btrim(regexp_replace(coalesce(r->>'preacher_name',''), '\s+', ' ', 'g')); cid := regexp_replace(translate(coalesce(r->>'civil_id',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g'); mosq := btrim(coalesce(r->>'mosque',''));
    rm := coalesce(nullif(r->>'read_method',''),'copilot'); ismeta := (rm = 'copilot');
    ocr := coalesce(nullif(r->>'ocr_confidence','')::numeric, 100);
    st := 'UNVERIFIED'; mk := null; mw := null; dn := '';
    notes := '{}'; info := '{}';
    if length(cid) = 12 then
      select count(*), min(c.id), min(c.who) into mc, mk, mw from (
        select k.id, 'pri' who, k.data from khatibs k where k.data->>'pid' = cid
        union all select k.id, 'bak', k.data from khatibs k where k.data->>'bid' = cid) c;
      if mc > 1 and mosq <> '' then
        select count(*), min(c.id), min(c.who) into mc, mk, mw from (
          select k.id, 'pri' who, k.data from khatibs k where k.data->>'pid' = cid
          union all select k.id, 'bak', k.data from khatibs k where k.data->>'bid' = cid) c
        where si_tok(c.data->>'mosque') @> si_tok(mosq) or si_tok(mosq) @> si_tok(c.data->>'mosque');
      end if;
      if mc = 1 then
        st := case mw when 'pri' then 'BASIC' else 'RESERVE' end;
        select case mw when 'pri' then data->>'pri' else data->>'bak' end, data->>'mosque' into dn, kmos from khatibs where id = mk;
        if mosq = '' then mosq := kmos;
        elsif not (si_tok(kmos) @> si_tok(mosq) or si_tok(mosq) @> si_tok(kmos)) then info := array_append(info, 'المسجد في التقرير يختلف عن جدول الخطباء'); end if;
        if nm <> '' and not si_nameok(nm, dn) then notes := array_append(notes, 'الاسم لا يطابق جدول الخطباء'); end if;
      else mk := null; mw := null;
        notes := array_append(notes, case when mc = 0 then 'الرقم المدني غير موجود في جدول الخطباء' else 'الرقم يخص أكثر من مسجد والمسجد لا يحسم' end);
      end if;
    end if;
    if extract(dow from d) <> 5 then notes := array_append(notes, 'التاريخ ليس يوم جمعة'); end if;
    if ismeta and (nm = '' or array_length(string_to_array(nm,' '),1) < 2) then notes := array_append(notes, 'اسم ناقص'); end if;
    if length(cid) <> 12 then notes := array_append(notes, 'رقم مدني غير صالح أو غير مقروء'); end if;
    if mosq = '' then notes := array_append(notes, 'مسجد ناقص'); end if;
    if ismeta then
      if coalesce(r->>'area','') = '' then notes := array_append(notes, 'منطقة ناقصة'); end if;
      if coalesce(r->>'governorate','') = '' then notes := array_append(notes, 'محافظة ناقصة'); end if;
      if coalesce(r->>'community','') = '' then notes := array_append(notes, 'جالية ناقصة'); end if;
      if coalesce(r->>'language','') = '' then notes := array_append(notes, 'لغة ناقصة'); end if;
      if coalesce(r->>'sermon_title','') = '' then notes := array_append(notes, 'عنوان ناقص'); end if;
    end if;
    if ocr < 75 then notes := array_append(notes, 'ثقة OCR منخفضة'); end if;
    if st = 'UNVERIFIED' and length(cid) = 12 and not (mc = 0 or mc > 1) then notes := array_append(notes, 'الحالة غير مثبتة بالرقم المدني'); end if;
    if rm = 'pdf-title' then info := array_append(info, 'التاريخ مستنتج من عنوان الخطبة'); end if;
    rs := case when array_length(notes,1) is null then 'APPROVED' else 'REVIEW' end;
    if rs = 'APPROVED' and exists (select 1 from sermon_import where civil_id = cid and sermon_date = d and review_status = 'APPROVED' and not superseded) then dup := dup + 1; continue; end if;
    if p_dry then
      if exists (select 1 from sermon_import where record_hash = h) then dup := dup + 1; else ins := ins + 1; if rs = 'REVIEW' then rev := rev + 1; end if; end if;
      continue;
    end if;
    insert into sermon_import(record_hash, sermon_date, preacher_name, civil_id, preacher_status, mosque, area, governorate, community, language, coordinator, sermon_title, source_file, source_page, ocr_confidence, review_status, review_notes, kh_id, who, db_name, read_method)
    values (h, d, nm, cid, st, mosq, btrim(coalesce(r->>'area','')), btrim(coalesce(r->>'governorate','')), btrim(coalesce(r->>'community','')), btrim(coalesce(r->>'language','')), btrim(coalesce(r->>'coordinator','')), btrim(coalesce(r->>'sermon_title','')), sf, pg, ocr, rs, array_to_string(notes || info,'؛'), mk, mw, coalesce(dn,''), rm)
    on conflict (record_hash) do nothing;
    get diagnostics cnt_new = row_count;
    if cnt_new = 1 then ins := ins + 1; if rs = 'REVIEW' then rev := rev + 1; end if; else dup := dup + 1; end if;
  end loop;
  return jsonb_build_object('dry', p_dry, 'inserted', ins, 'duplicates', dup, 'rejected', jsonb_array_length(rej), 'rejected_rows', rej, 'inserted_review', rev);
end $function$;
alter function public.jlm_sermon_import_commit(p_rows jsonb, p_dry boolean) owner to postgres;
revoke all on function public.jlm_sermon_import_commit(p_rows jsonb, p_dry boolean) from public, anon, authenticated;
grant execute on function public.jlm_sermon_import_commit(p_rows jsonb, p_dry boolean) to service_role;
CREATE OR REPLACE FUNCTION public.jlm_sermon_import_promote(p_dry boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; rate numeric; n_ok int := 0; n_conf int := 0; conf jsonb := '[]'; dn text; ph text;
begin
  if not (session_user in ('postgres','supabase_admin') or (select my_role()) in ('admin','editor')) then raise exception 'غير مصرّح'; end if;
  select (value->>'kd')::numeric into rate from settings where key = 'sermon_rate';
  if rate is null or rate <= 0 then raise exception 'قيمة الخطبة غير محددة'; end if;
  for r in select * from sermon_import where review_status = 'APPROVED' and promoted_at is null and kh_id is not null and who in ('pri','bak') order by sermon_date, id loop
    if exists (select 1 from sermons where fri = r.sermon_date and kh_id = r.kh_id) then
      n_conf := n_conf + 1; conf := conf || jsonb_build_object('fri', r.sermon_date, 'kh', r.kh_id, 'file', r.source_file, 'page', r.source_page);
      if not p_dry then update sermon_import set promote_note = 'يوجد سجل قائم لهذه الجمعة والمسجد، لم يُكتب فوقه' where id = r.id; end if;
      continue;
    end if;
    select case r.who when 'pri' then data->>'pri' else data->>'bak' end into dn from khatibs where id = r.kh_id;
    if not p_dry then
      insert into sermons(fri, kh_id, who, name, pid, amount, note, src) values (r.sermon_date, r.kh_id, r.who, dn, r.civil_id, rate, 'تقرير مستورد: ' || r.source_file || ' ص' || r.source_page, 'import:oct2026:' || r.id);
      update sermon_import set promoted_at = now(), promote_note = '' where id = r.id;
    end if;
    n_ok := n_ok + 1;
  end loop;
  return jsonb_build_object('dry', p_dry, 'promoted', n_ok, 'conflicts', n_conf, 'conflict_rows', conf, 'rate', rate);
end $function$;
alter function public.jlm_sermon_import_promote(p_dry boolean) owner to postgres;
revoke all on function public.jlm_sermon_import_promote(p_dry boolean) from public, anon, authenticated;
grant execute on function public.jlm_sermon_import_promote(p_dry boolean) to service_role;
CREATE OR REPLACE FUNCTION public.jlm_sermon_import_promote_other(p_dry boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_variable
declare r record; rate numeric; nm text; pid text; nk text; kid text; w text; ins int := 0; dupc int := 0; skip jsonb := '[]'; cnt int; rows_out jsonb := '[]';
begin
  if not (session_user in ('postgres','supabase_admin') or (select my_role()) in ('admin','editor')) then raise exception 'غير مصرّح'; end if;
  select coalesce((value->>'kd')::numeric, 20) into rate from settings where key = 'sermon_rate'; rate := coalesce(rate, 20);
  for r in select * from sermon_import where not superseded and promoted_at is null and sermon_date between date '2026-10-01' and date '2026-10-31' and extract(dow from sermon_date) = 5 order by sermon_date, source_file, source_page loop
    pid := case when length(coalesce(r.civil_id,'')) = 12 then r.civil_id else '' end;
    nm := btrim(coalesce(r.preacher_name, ''));
    if nm = '' and pid <> '' then select max(si.preacher_name) into nm from sermon_import si where si.civil_id = pid and coalesce(si.preacher_name,'') <> ''; nm := coalesce(nm, ''); end if;
    if nm = '' and pid <> '' then select max(case when k.data->>'pid' = pid then k.data->>'pri' else k.data->>'bak' end) into nm from khatibs k where k.data->>'pid' = pid or k.data->>'bid' = pid; nm := coalesce(nm, ''); end if;
    if pid = '' and array_length(string_to_array(nm,' '),1) >= 3 then
      select max(q.p) into pid from (select k.data->>'pid' p, k.data->>'pri' n from khatibs k union select k.data->>'bid', k.data->>'bak' from khatibs k) q where q.p <> '' and si_nameok(nm, q.n);
      pid := coalesce(pid, '');
    end if;
    if pid = '' and coalesce(array_length(string_to_array(nm,' '),1),0) < 2 then skip := skip || jsonb_build_object('id', r.id, 'file', r.source_file, 'page', r.source_page, 'why', 'لا رقم مدني ولا اسم كافٍ'); continue; end if;
    if nm = '' then nm := '(اسم غير مقروء)'; end if;
    nk := regexp_replace(nm, '\s', '', 'g');
    if exists (select 1 from sermons s where s.fri = r.sermon_date and ((pid <> '' and s.pid = pid) or regexp_replace(s.name, '\s', '', 'g') = nk)) then
      dupc := dupc + 1;
      if not p_dry then update sermon_import set promoted_at = now(), promote_note = 'محتسب سابقاً لهذا الشخص في نفس الجمعة' where id = r.id; end if;
      continue;
    end if;
    if r.kh_id is not null and not exists (select 1 from sermons s where s.fri = r.sermon_date and s.kh_id = r.kh_id) then kid := r.kh_id; w := r.who;
    else kid := 'x-' || case when pid <> '' then pid else md5(nk) end; w := 'other'; end if;
    ins := ins + 1;
    rows_out := rows_out || jsonb_build_object('file', r.source_file, 'page', r.source_page, 'date', r.sermon_date, 'name', nm, 'pid', pid, 'who', w);
    if not p_dry then
      insert into sermons(fri, kh_id, who, name, pid, amount, note, src)
      values (r.sermon_date, kid, w, nm, pid, rate, 'تقرير مستورد: ' || r.source_file || ' ص' || r.source_page || case when w = 'other' then ' (خطيب فعلي خارج الخانة)' else '' end, 'import:oct2026:' || r.id)
      on conflict (fri, kh_id) do nothing;
      update sermon_import set promoted_at = now(), promote_note = case when w = 'other' then 'أُدخل بالاسم كخطيب فعلي' else 'أُدخل' end where id = r.id;
    end if;
  end loop;
  return jsonb_build_object('dry', p_dry, 'inserted', ins, 'already_counted', dupc, 'skipped', skip, 'rate', rate, 'sample', case when p_dry then rows_out else '[]'::jsonb end);
end $function$;
alter function public.jlm_sermon_import_promote_other(p_dry boolean) owner to postgres;
revoke all on function public.jlm_sermon_import_promote_other(p_dry boolean) from public, anon, authenticated;
grant execute on function public.jlm_sermon_import_promote_other(p_dry boolean) to service_role;
CREATE OR REPLACE FUNCTION public.sermon_import_guard()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if auth.uid() is null or coalesce(public.my_role(), '') not in ('admin', 'editor') then
    raise exception 'استيراد الخطب للمدير أو المحرر في قسم الجاليات' using errcode = '42501'; end if;
  if public.cur_dept_strict() is distinct from 'com_m' then
    raise exception 'استيراد الخطب لقسم الجاليات (رجال) فقط؛ حدّد القسم' using errcode = '42501'; end if;
end $function$;
alter function public.sermon_import_guard() owner to postgres;
revoke all on function public.sermon_import_guard() from public, anon, authenticated;
grant execute on function public.sermon_import_guard() to service_role;
CREATE OR REPLACE FUNCTION public.acts_no_approval()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin return public.jlm_acts_no_approval(); end $function$;
alter function public.acts_no_approval() owner to postgres;
revoke all on function public.acts_no_approval() from public, anon, authenticated;
grant execute on function public.acts_no_approval() to authenticated;
grant execute on function public.acts_no_approval() to service_role;
grant execute on function public.acts_no_approval() to jl_portal;
CREATE OR REPLACE FUNCTION public.jlm_acts_no_approval()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select count(*)::int from acts a where public.act_effective_status(a.data, a.dept) not in ('ملغى','مؤجل','منتهٍ')
    and not exists (select 1 from refs r, jsonb_array_elements(r.data->'list') d where r.id = public.jl_ref('docs') and d->>'no' = a.data->>'doc' and coalesce(d->>'end','9999') >= to_char(now() at time zone 'Asia/Kuwait', 'YYYY-MM-DD')) $function$;
alter function public.jlm_acts_no_approval() owner to jl_portal;
revoke all on function public.jlm_acts_no_approval() from public, anon, authenticated;
grant execute on function public.jlm_acts_no_approval() to service_role;
CREATE OR REPLACE FUNCTION public.wqx_rel(t text, p_dept text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select coalesce(t, '') ~ 'جالي|البنغال|الارد|الأرد|الاوردو|الأوردو|الفلبين|الهند|كيرل|مهتد|بعوث|علمني|البلاغ|النيبال|سيريلانك|الأفغان|الافغان|الصين|اندونيس|الاندونيس|الباكستان|التاميل|المالايالام|الفارسي|وافد|تحويل خطبة|غير الناطقين|ترجمة خطبة|خطبة الجمعة|حجز قاعة|حلقة|دروس|درس |التعريف بالإسلام|الإسلامي الكويتي|فصول'
      or public.wq_is_jaliyat(t, '')
      or (p_dept <> 'com_m' and coalesce(t, '') ~ 'التعريف بالإسلام|نسائ|نساء|مهتديات|داعيات|جالي') $function$;
alter function public.wqx_rel(t text, p_dept text) owner to postgres;
revoke all on function public.wqx_rel(t text, p_dept text) from public, anon, authenticated;
grant execute on function public.wqx_rel(t text, p_dept text) to service_role;
CREATE OR REPLACE FUNCTION public.wqx_backfill(p_limit integer DEFAULT 5000)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare w record; m jsonb; sha text; n int := 0;
begin
  -- ع1: معرّف وثيقة رقمي دائمًا (قيد wqx_raw_doc_id_check، والجسر يرفض غيره). ما سواه إدخال من خارج وثيقة (مثل m-2611-4813-02):
  -- لا يدخل السجل الخام، ويُسجَّل بند مراجعة bad_id يراه محرر القسم (لا إهمال صامت). الكتاب نفسه لا يتغير.
  insert into public.wqx_review(kind, doc_id, ref, dept, reason, payload)
    select 'bad_id', d.id, '', d.dept, 'كتاب بمعرّف غير رقمي (ليس من وثيقة): لم يدخل سجل التكامل، ويبقى كما هو في إنجاز',
           jsonb_build_object('no', d.no, 'dir', d.dir, 'parent', d.parent, 'parent_by', d.parent_by)
      from public.watheqa_docs d where d.id !~ '^\d{1,20}$'
    on conflict (kind, doc_id, ref) do nothing;
  for w in select * from public.watheqa_docs d where d.id ~ '^\d{1,20}$' and not exists (select 1 from public.wqx_state s where s.doc_id = d.id) order by d.id limit p_limit loop
    m := jsonb_strip_nulls(jsonb_build_object('id', w.id, 'no', nullif(w.no, ''), 'doc_date', nullif(w.doc_date, ''), 'to_whom', nullif(w.to_whom, ''), 'subj', nullif(w.subj, ''),
           'body', nullif(w.body, ''), 'signer', nullif(w.signer, ''), 'status', nullif(w.status, ''), 'action_state', nullif(w.action_state, ''), 'created', nullif(w.created, ''),
           'last_action', nullif(w.last_action, ''), 'sender', nullif(w.sender, ''), 'actions', nullif(w.actions, ''),
           'links', case when w.links is not null then to_jsonb(w.links) end, 'att', w.att_meta));
    sha := encode(sha256(convert_to(m::text, 'UTF8')), 'hex');
    insert into public.wqx_raw(source, dept, doc_id, sha256, idem_key, event_at, payload) values ('backfill', w.dept, w.id, sha, w.id || ':' || sha, public.wqx_ts(w.last_action), m)
      on conflict (idem_key) do nothing;
    n := n + 1;
  end loop;
  return n;
end $function$;
alter function public.wqx_backfill(p_limit integer) owner to postgres;
revoke all on function public.wqx_backfill(p_limit integer) from public, anon, authenticated;
grant execute on function public.wqx_backfill(p_limit integer) to service_role;
CREATE OR REPLACE FUNCTION private.wq_dir_fp_take(p_run text, p_phase text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare t text; n bigint; h text; c int := 0;
begin
  foreach t in array array['bookings','booking_reviews','permits','permit_grants','permit_checkins','permit_miss_log','acts','requests',
    'reward_history','reward_approvals','reward_adjustments','reward_month_status','reward_month_review','notifications','wq_notify','wq_track',
    'wqx_review','wqx_notified','watheqa_hall_review'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('select count(*), coalesce(md5(string_agg(md5(x::text), '''' order by md5(x::text))), '''') from public.%I x', t) into n, h;
    insert into private.wq_dir_fp(run, phase, tbl, n, h) values (p_run, p_phase, t, n, h)
      on conflict (run, phase, tbl) do update set n = excluded.n, h = excluded.h, at = now();
    c := c + 1;
  end loop;
  return c;
end $function$;
alter function private.wq_dir_fp_take(p_run text, p_phase text) owner to postgres;
revoke all on function private.wq_dir_fp_take(p_run text, p_phase text) from public, anon, authenticated;
CREATE OR REPLACE FUNCTION private.wq_kind_fp_take(p_run text, p_phase text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare t text; n bigint; h text; c int := 0;
begin
  foreach t in array array['bookings','booking_reviews','permits','permit_grants','permit_checkins','permit_miss_log','acts','requests',
    'reward_history','reward_approvals','reward_adjustments','reward_month_status','reward_month_review','notifications','wq_notify','wq_track',
    'wqx_review','wqx_notified','watheqa_hall_review'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('select count(*), coalesce(md5(string_agg(md5(x::text), '''' order by md5(x::text))), '''') from public.%I x', t) into n, h;
    insert into private.wq_kind_fp(run, phase, tbl, n, h) values (p_run, p_phase, t, n, h)
      on conflict (run, phase, tbl) do update set n = excluded.n, h = excluded.h, at = now();
    c := c + 1;
  end loop;
  select count(*), coalesce(md5(string_agg(md5(row(id, approval)::text), '' order by id)), '') into n, h from public.watheqa_docs;
  insert into private.wq_kind_fp(run, phase, tbl, n, h) values (p_run, p_phase, 'watheqa_docs#approval', n, h)
    on conflict (run, phase, tbl) do update set n = excluded.n, h = excluded.h, at = now();
  select count(*), coalesce(md5(string_agg(md5(row(id, no, dir, parent, parent_by, refs, links, att_meta, att_text)::text), '' order by id)), '') into n, h from public.watheqa_docs;
  insert into private.wq_kind_fp(run, phase, tbl, n, h) values (p_run, p_phase, 'watheqa_docs#identity', n, h)
    on conflict (run, phase, tbl) do update set n = excluded.n, h = excluded.h, at = now();
  return c + 2;
end $function$;
alter function private.wq_kind_fp_take(p_run text, p_phase text) owner to postgres;
revoke all on function private.wq_kind_fp_take(p_run text, p_phase text) from public, anon, authenticated;
CREATE OR REPLACE FUNCTION public.sla_span(p_key text, p_base date, p_fb integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ select public.sla_add(p_key, p_base, p_fb) - p_base $function$;
alter function public.sla_span(p_key text, p_base date, p_fb integer) owner to postgres;
revoke all on function public.sla_span(p_key text, p_base date, p_fb integer) from public, anon, authenticated;
grant execute on function public.sla_span(p_key text, p_base date, p_fb integer) to authenticated;
grant execute on function public.sla_span(p_key text, p_base date, p_fb integer) to service_role;
create index if not exists watheqa_docs_no_idx on public.watheqa_docs using btree (no);

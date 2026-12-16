-- v385: حذف التسجيلات باعتماد رئيس القسم، وإرفاق تصريح بالطلب، ورقم الطلب «ط-N». مطبّق على القاعدة في 16/12/2026
create table if not exists public.rec_deletions (id bigint generated always as identity primary key, rec_id uuid not null, dept text not null, kind text, khatib text, comm text, mosque text, fri date, path text not null, reason text not null,
  requested_by uuid not null, requested_at timestamptz not null default now(), status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')), decided_by uuid, decided_at timestamptz, note text, file_gone boolean not null default false);
create unique index if not exists rec_deletions_pending on public.rec_deletions (rec_id) where status = 'pending';
alter table public.rec_deletions enable row level security;
revoke all on public.rec_deletions from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.portal_info(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with l as (select * from coord_links where token = p_token and active),
  docs as (select distinct on (d->>'no') d from refs r, jsonb_array_elements(r.data->'list') d where r.id = public.jl_ref('docs') order by d->>'no'),
  mos as (select m from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques'))
  select case when (select comm from l) is null then jsonb_build_object('ok', false) else jsonb_build_object('ok', true, 'comm', (select comm from l),
    'mosques', (select coalesce(jsonb_agg(jsonb_build_object('id', m->>'id', 'name', m->>'name', 'area', m->>'area', 'gov', m->>'gov') order by m->>'gov', m->>'name'), '[]') from mos),
    'approvals', (select coalesce(jsonb_agg(jsonb_build_object('no', d->>'no', 'end', d->>'end', 'start', coalesce(d->>'start', d->>'date'), 'answer', ra.answer, 'staff', ra.staff_state, 'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'type', a.data->>'type', 'title', a.data->>'title', 'mosque', coalesce((select m->>'name' from mos where m->>'id' = a.data->>'mosque'), a.data->>'mosRaw', ''), 'days', a.data->'days', 'time', a.data->>'time', 'lect', a.data->>'lect') order by a.data->>'mosque'), '[]') from acts a where a.data->>'doc' = d->>'no' and coalesce(a.data->>'status','') not in ('ملغى'))) order by d->>'end'), '[]') from docs left join renew_answers ra on ra.doc_no = d->>'no' where d->>'comm' in ((select comm from l), nullif(pa_family((select comm from l)), '')) and (d->>'end' >= to_char(now(), 'YYYY-MM-DD') or (d->>'end' >= to_char(now() - interval '90 days', 'YYYY-MM-DD') and ra.answer is distinct from 'لا' and exists (select 1 from acts ax where ax.data->>'doc' = d->>'no' and coalesce(ax.data->>'status','') not in ('ملغى','مكتمل'))))),
    'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'n', a.data->>'n', 'type', a.data->>'type', 'mosque', coalesce((select m->>'name' from mos where m->>'id' = a.data->>'mosque'), a.data->>'mosRaw', ''), 'area', (select m->>'area' from mos where m->>'id' = a.data->>'mosque'),
        'days', a.data->'days', 'daily', a.data->'daily', 'time', a.data->>'time', 'lect', a.data->>'lect', 'doc', a.data->>'doc', 'end', coalesce((select d->>'end' from docs where d->>'no' = a.data->>'doc' limit 1), nullif(a.data->>'end', '')), 'status', public.act_effective_status(a.data, a.dept)) order by a.data->>'mosque'), '[]')
      from acts a where a.data->>'comm' in ((select comm from l), pa_family((select comm from l))) and coalesce(a.data->>'status','') not in ('ملغى')),
    'team', (select coalesce(jsonb_agg(jsonb_build_object('name', c->>'name', 'role', c->>'role', 'phone', c->>'phone', 'email', c->>'email')), '[]') from refs r, jsonb_array_elements(r.data->'list') c where r.id = public.jl_ref('coords') and c->>'comm' = (select comm from l)),
    'circulars', (select coalesce(jsonb_agg(jsonb_build_object('no', d.no, 'kind', d.kind, 'title', d.title, 'body', d.body, 'at', d.issued_at) order by d.issued_at desc), '[]') from (select * from decisions where not coalesce(cancelled,false) and kind in ('تعميم','توجيه') order by issued_at desc limit 15) d),
    'requests', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (select jsonb_build_object('no', q.no, 'at', q.created_at, 'date', q.data->>'date', 'kind', coalesce(q.data->>'kind','جديد'), 'status', q.status, 'reply', q.data->>'reply', 'subj', coalesce(nullif(q.data->>'subj',''), nullif(q.data->>'org',''), 'طلب'),
        'stage', case when q.status = 'معتمد' then 'تمت الموافقة' when q.status = 'مرفوض' then 'لم يُعتمد' when q.status = 'بانتظار الموافقة' then 'تم تأكيد الطلب، وجاري عمل اللازم' when q.status = 'مكتمل' then 'تم' when exists (select 1 from watheqa_outbox o where o.req_id = q.id and o.status in ('pending','working','drafted')) then 'أُرسل إلى إدارة المساجد في وثيقة، بانتظار الرد' when q.data ? 'ack' then 'تم استلام طلبكم، وجاري عمل اللازم' else 'وصل القسم وقيد الدراسة' end) || jsonb_build_object('doc', nullif(q.data->>'doc',''),
          'done', q.status in ('معتمد','مكتمل') or nullif(q.data->>'doc','') is not null,
          'permits', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'no', p.no, 'code', p.code, 'mosque', p.data->>'mosque', 'sheikh', p.data->>'sheikh', 'date', p.data->>'date', 'until', p.until) order by p.issued_at), '[]')
             from permits p join acts ac on ac.id = p.act_id where ((nullif(q.data->>'doc','') is not null and ac.data->>'doc' = q.data->>'doc') or coalesce(q.data->'permits' ? p.id::text, false)) and not coalesce(p.revoked,false))) x
      from requests q where q.data->>'comm' = (select comm from l) and q.created_at > now() - interval '180 days' order by q.created_at desc limit 30) s),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('period', period, 'at', created_at) order by created_at desc), '[]') from (select * from coord_reports where comm = (select comm from l) order by created_at desc limit 12) cr)) end $function$
;

CREATE OR REPLACE FUNCTION public.rec_del_decide(p_id bigint, p_ok boolean, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare d public.rec_deletions;
begin
  select * into d from public.rec_deletions where id = p_id and status = 'pending' for update;
  if d.id is null then raise exception 'الطلب غير موجود أو تمت معالجته'; end if;
  if not public.is_dept_head(d.dept) then raise exception 'الحذف النهائي لا يعتمده إلا رئيس القسم' using errcode = '42501'; end if;
  update public.rec_deletions set status = case when p_ok then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now(), note = nullif(left(btrim(coalesce(p_note, '')), 300), '') where id = p_id;
  if p_ok then
    delete from public.sermon_recs where id = d.rec_id and dept = d.dept;
    insert into public.audit (tbl, row_id, action, summary, dept) values ('sermon_recs', d.rec_id::text, 'DELETE', concat_ws(' · ', case when d.kind = 'lesson' then 'تسجيل درس' else 'تسجيل خطبة' end, d.khatib, d.mosque, d.reason), d.dept);
  end if;
  perform public.notify(d.requested_by, 'rec_delete', case when p_ok then 'اعتُمد حذف التسجيل' else 'رُفض حذف التسجيل' end, coalesce(d.khatib, '') || ' · ' || coalesce(d.mosque, ''), '#sermrec');
  return jsonb_build_object('ok', true, 'path', case when p_ok and not exists (select 1 from public.sermon_recs r where r.path = d.path) then d.path end);
end $function$
;

CREATE OR REPLACE FUNCTION public.rec_del_file_done(p_path text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if not public.rec_del_file_ok(p_path) or exists (select 1 from storage.objects o where o.bucket_id = 'requests' and o.name = p_path) then return false; end if;
  update public.rec_deletions set file_gone = true where path = p_path and status = 'approved'; return true;
end $function$
;

CREATE OR REPLACE FUNCTION public.rec_del_file_ok(p_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select exists (select 1 from public.rec_deletions d where d.path = p_name and d.status = 'approved' and public.is_dept_head(d.dept)) and not exists (select 1 from public.sermon_recs r where r.path = p_name)
     and not exists (select 1 from public.requests q where jsonb_typeof(q.files) = 'array' and q.files ? p_name) $function$
;

CREATE OR REPLACE FUNCTION public.rec_del_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if public.my_role() is null then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return jsonb_build_object('head', public.is_dept_head(public.cur_dept()), 'items', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'rec_id', d.rec_id, 'kind', d.kind, 'khatib', d.khatib, 'comm', d.comm, 'mosque', d.mosque, 'fri', d.fri, 'reason', d.reason,
      'by', public.who(d.requested_by), 'at', d.requested_at, 'status', d.status, 'decided', public.who(d.decided_by), 'decided_at', d.decided_at, 'note', d.note, 'path', case when d.status = 'approved' and not d.file_gone and public.is_dept_head(d.dept) then d.path end) order by d.requested_at desc), '[]')
    from public.rec_deletions d where d.dept = public.cur_dept() and public.dept_ok(d.dept) and (d.status = 'pending' or not d.file_gone and d.status = 'approved' or d.decided_at > now() - interval '30 days')));
end $function$
;

CREATE OR REPLACE FUNCTION public.rec_del_request(p_rec uuid, p_reason text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.sermon_recs; n bigint; h uuid;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into r from public.sermon_recs where id = p_rec;
  if r.id is null or r.dept is distinct from public.cur_dept() or not coalesce(public.dept_ok(r.dept), false) then raise exception 'التسجيل غير موجود' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'اكتب سبب الحذف'; end if;
  if exists (select 1 from public.rec_deletions d where d.rec_id = p_rec and d.status = 'pending') then raise exception 'طلب حذف هذا التسجيل مرفوع من قبل، بانتظار رئيس القسم'; end if;
  insert into public.rec_deletions (rec_id, dept, kind, khatib, comm, mosque, fri, path, reason, requested_by)
    values (r.id, r.dept, coalesce(r.kind, 'sermon'), r.khatib, r.comm, r.mosque, r.fri, r.path, left(btrim(p_reason), 300), auth.uid()) returning id into n;
  for h in select d.user_id from public.dept_heads d where d.dept = r.dept and d.ended_at is null and d.user_id is distinct from auth.uid() loop
    perform public.notify(h, 'rec_delete', 'طلب حذف تسجيل بانتظار اعتمادك', coalesce(r.khatib, '') || ' · ' || coalesce(r.mosque, '') || ' · ' || left(btrim(p_reason), 80), '#sermrec'); end loop;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.req_permit_link(p_req uuid, p_permit uuid, p_on boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests; p public.permits; l jsonb;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or not coalesce(public.perm_area_can('requests', 'edit'), false) then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_req for update; select * into p from public.permits where id = p_permit;
  if r.id is null or p.id is null or r.dept is distinct from public.cur_dept() or p.dept is distinct from r.dept or not coalesce(public.dept_ok(r.dept), false) then raise exception 'الطلب أو التصريح غير موجود' using errcode = '42501'; end if;
  l := case when jsonb_typeof(r.data->'permits') = 'array' then r.data->'permits' else '[]'::jsonb end;
  if p_on then if coalesce(p.revoked, false) then raise exception 'التصريح ملغى'; end if; if l ? p.id::text then return r.data; end if; l := l || to_jsonb(p.id::text); else l := l - p.id::text; end if;
  update public.requests set data = data || jsonb_build_object('permits', l), updated_at = now() where id = r.id returning data into r.data;
  if p_on and r.data->>'src' = 'portal' and r.data->>'comm' is not null then perform public.portal_notify(r.data->>'comm', 'صدر تصريح لطلبكم', 'طلب رقم ط-' || r.no || ': التصريح ' || p.no || ' متاح في «التصاريح» بالبوابة.'); end if;
  return r.data;
end $function$
;

CREATE OR REPLACE FUNCTION public.req_portal_push_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c text := new.data->>'comm'; n text := 'طلب رقم ط-' || new.no; pm int;
begin
  if coalesce(new.data->>'src','') <> 'portal' or c is null then return new; end if;
  if new.status is distinct from old.status then
    select count(*) into pm from permits p join acts a on a.id = p.act_id where (nullif(new.data->>'doc','') is not null and a.data->>'doc' = new.data->>'doc') or coalesce(new.data->'permits' ? p.id::text, false);
    perform portal_notify(c,
      case new.status when 'معتمد' then 'تمت الموافقة على طلبكم' when 'مرفوض' then 'لم يُعتمد طلبكم' when 'بانتظار الموافقة' then 'جارٍ اتخاذ اللازم' else 'تحديث على طلبكم' end,
      case when new.data->>'kind' in ('تعديل', 'إيقاف') and new.status = 'معتمد' and coalesce(new.data->>'reply','') <> '' then n || ': ' || left(new.data->>'reply', 200) when new.data->>'kind' = 'استبدال خطيب' and new.status = 'معتمد' then n || ': تم اعتماد استبدال الخطيب للجمع المطلوبة.' when new.data->>'kind' = 'حجز قاعة' and coalesce(new.data->>'reply','') <> '' then n || ': ' || left(new.data->>'reply', 200) else case new.status when 'بانتظار الموافقة' then n || ': اتخذ القسم اللازم ورفع الطلب للموافقة، ويصلكم إشعار عند صدورها.'
        when 'معتمد' then n || ': تمت الموافقة' || case when pm > 0 then '، والتصريح متاح في «التصاريح» بالبوابة.' else '، ويصلكم التصريح فور إصداره.' end
        else n || '، الحالة: ' || new.status end end);
  elsif coalesce(new.data->>'reply','') <> '' and new.data->>'reply' is distinct from old.data->>'reply' then
    perform portal_notify(c, 'ردّ جديد من قسم الجاليات', n || ': ' || left(new.data->>'reply', 120));
  end if;
  return new; end $function$
;

drop policy if exists "head deletes approved recordings" on storage.objects;
create policy "head deletes approved recordings" on storage.objects for delete to authenticated using (bucket_id = 'requests' and public.rec_del_file_ok(name));
revoke all on function public.rec_del_list(), public.rec_del_request(uuid, text), public.rec_del_decide(bigint, boolean, text), public.rec_del_file_ok(text), public.rec_del_file_done(text), public.req_permit_link(uuid, uuid, boolean) from public, anon;
grant execute on function public.rec_del_list(), public.rec_del_request(uuid, text), public.rec_del_decide(bigint, boolean, text), public.rec_del_file_ok(text), public.rec_del_file_done(text), public.req_permit_link(uuid, uuid, boolean) to authenticated;

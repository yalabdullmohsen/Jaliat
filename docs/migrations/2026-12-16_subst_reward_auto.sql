-- v383 (طلب يوسف 16/12/2026): اعتماد «استبدال خطيب» من البوابة يكتب البديل في جدول الجمعة (khatib_swaps)، وبعد كل جمعة تُسجَّل له الخطبة فيدخل كشف المكافآت بدل الأساسي.
-- لا اعتماد مع بيانات غامضة (المسجد، الرقم المدني، ازدواج الجمعة)؛ الرقم المدني الذي يكتبه المنسق يُحفظ في private خارج الطلب؛
-- ما سجّله الموظف بيده والشهر المقفل لا يُمسّان؛ كشف الشهر يبقى باعتماد المدير.
alter table public.khatib_swaps add column if not exists sub_cid text, add column if not exists req_id uuid;
create table if not exists private.subst_civil (req_id uuid primary key, cid text not null check (cid ~ '^\d{12}$'), by_staff boolean not null default false, at timestamptz not null default now());

CREATE OR REPLACE FUNCTION public.subst_civil_take()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare c text;
begin
  if new.data->>'kind' is distinct from 'استبدال خطيب' or jsonb_typeof(new.data->'acts'->0) is distinct from 'object' or not (new.data->'acts'->0 ? 'subCid') then return new; end if;
  c := translate(regexp_replace(coalesce(new.data->'acts'->0->>'subCid', ''), '\s', '', 'g'), '٠١٢٣٤٥٦٧٨٩', '0123456789');
  new.data := jsonb_set(new.data, '{acts,0}', (new.data->'acts'->0) - 'subCid');
  if c ~ '^\d{12}$' then insert into private.subst_civil(req_id, cid) values (new.id, c) on conflict (req_id) do update set cid = excluded.cid, at = now(); end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION private.subst_person(p_name text, p_phone text, p_cid text, p_dept text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare v_key text := replace(coalesce(public.norm_ar(p_name), ''), ' ', ''); v_first text := split_part(coalesce(public.norm_ar(p_name), ''), ' ', 1);
  v_ph text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 8); r record;
begin
  with b as (
      select btrim(k.data->>'pid') cid, k.data->>'pri' nm, k.data->>'pph' ph from public.khatibs k where k.dept = p_dept
      union all select btrim(k.data->>'bid'), k.data->>'bak', k.data->>'bph' from public.khatibs k where k.dept = p_dept
      union all select btrim(v.cid), v.name, v.phone from public.khatib_reserve v where v.dept = p_dept
      union all select btrim(a.civil), a.name, a.phone from public.portal_accounts a where a.dept = p_dept and a.active
      union all select btrim(x.cid), x.name, null from public.khatib_bank x where x.dept = p_dept),
    m as (select b.cid,
                 bool_or(split_part(coalesce(public.norm_ar(b.nm), ''), ' ', 1) = v_first) same1,
                 bool_or(replace(coalesce(public.norm_ar(b.nm), ''), ' ', '') = v_key) samen,
                 bool_or(length(v_ph) = 8 and right(regexp_replace(coalesce(b.ph, ''), '\D', '', 'g'), 8) = v_ph) samep
            from b where b.cid ~ '^\d{12}$' group by b.cid)
    select count(*) filter (where samen or (samep and same1)) c, max(m.cid) filter (where samen or (samep and same1)) cid,
           coalesce(bool_or(m.cid = p_cid), false) known, coalesce(bool_or(m.cid = p_cid and same1), false) okname into r from m;
  if p_cid is not null then
    if r.known and not r.okname then return jsonb_build_object('why', 'الرقم المدني المكتوب مسجل لخطيب باسم آخر'); end if;
    return jsonb_build_object('cid', p_cid, 'known', r.known); end if;
  if r.c = 1 then return jsonb_build_object('cid', r.cid, 'known', true); end if;
  return jsonb_build_object('why', case when r.c > 1 then 'أكثر من خطيب بهذا الاسم أو الهاتف، اكتب الرقم المدني للبديل' else 'البديل غير موجود في قاعدة الخطباء، اكتب رقمه المدني' end);
end $function$
;

CREATE OR REPLACE FUNCTION private.subst_match(r requests)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a jsonb := r.data->'acts'->0; mk text; k public.khatibs; n int; p jsonb; iss text[] := '{}'; nk boolean := false; nc boolean := false; f text; d date; fr date[] := '{}'; c text; t text;
begin
  if nullif(a->>'kh_id', '') is not null then select * into k from public.khatibs x where x.id = a->>'kh_id' and x.dept = r.dept; end if;
  if k.id is null then
    mk := regexp_replace(replace(coalesce(public.norm_ar(coalesce(nullif(a->>'mosque', ''), a->>'mosRaw')), ''), ' ', ''), '^مسجد', '');
    select count(*) into n from public.khatibs x where x.dept = r.dept and mk <> '' and regexp_replace(replace(coalesce(public.norm_ar(x.data->>'mosque'), ''), ' ', ''), '^مسجد', '') = mk;
    if n = 1 then select * into k from public.khatibs x where x.dept = r.dept and regexp_replace(replace(coalesce(public.norm_ar(x.data->>'mosque'), ''), ' ', ''), '^مسجد', '') = mk;
    else nk := true; iss := iss || case when n > 1 then 'أكثر من مسجد بهذا الاسم، اختر المسجد' else 'المسجد غير مطابق لكشف الخطباء، اختر المسجد' end; end if;
  end if;
  if coalesce(btrim(a->>'sub'), '') = '' then iss := iss || 'اسم البديل ناقص'::text; end if;
  p := private.subst_person(a->>'sub', a->>'subPhone', (select s.cid from private.subst_civil s where s.req_id = r.id), r.dept);
  c := p->>'cid'; if c is null then nc := true; iss := iss || (p->>'why'); end if;
  for f in select jsonb_array_elements_text(case when jsonb_typeof(a->'fridays') = 'array' then a->'fridays' else '[]' end) loop
    begin d := f::date; exception when others then d := null; end;
    if d is null or extract(dow from d) <> 5 then iss := iss || ('تاريخ ليس يوم جمعة: ' || left(f, 12)); else fr := fr || d; end if;
  end loop;
  if cardinality(fr) = 0 then iss := iss || 'لم تُحدَّد جمعة'::text; end if;
  if k.id is not null and c is not null then
    if btrim(coalesce(k.data->>'pid', '')) = c then iss := iss || 'البديل هو الخطيب الأساسي لهذا المسجد نفسه'::text; end if;
    select string_agg(distinct x.data->>'mosque', '، ') into t from public.khatibs x, unnest(fr) z
      where x.dept = r.dept and x.id <> k.id and btrim(coalesce(x.data->>'pid', '')) = c and not exists (select 1 from public.khatib_swaps s where s.kh_id = x.id and s.fri = z);
    if t is not null then iss := iss || ('البديل خطيب أساسي في مسجد آخر في الجمع نفسها: ' || t); end if;
    select string_agg(distinct to_char(s.fri, 'DD/MM/YYYY') || ' ' || coalesce(x.data->>'mosque', ''), '، ') into t from public.khatib_swaps s left join public.khatibs x on x.id = s.kh_id
      where s.dept = r.dept and s.fri = any (fr) and s.kh_id <> k.id and s.sub_cid = c;
    if t is not null then iss := iss || ('البديل مكلّف بمسجد آخر في الجمعة نفسها: ' || t); end if;
    select string_agg(to_char(s.fri, 'DD/MM/YYYY') || ' ' || s.sub_name, '، ') into t from public.khatib_swaps s
      where s.kh_id = k.id and s.fri = any (fr) and s.sub_name <> '' and s.req_id is distinct from r.id;
    if t is not null then iss := iss || ('للمسجد بديل مسجل في الجمعة نفسها: ' || t); end if;
  end if;
  return jsonb_build_object('kh_id', k.id, 'mosque', k.data->>'mosque', 'area', k.data->>'area', 'pri', k.data->>'pri', 'is_bak', k.id is not null and c is not null and btrim(coalesce(k.data->>'bid', '')) = c,
    'cid', c, 'known', coalesce((p->>'known')::boolean, false), 'bank', exists (select 1 from public.khatib_bank b where b.cid = c), 'fridays', to_jsonb(fr), 'need_kh', nk, 'need_cid', nc, 'issues', to_jsonb(iss));
end $function$
;

CREATE OR REPLACE FUNCTION public.subst_sermons_sync()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare s record; c text; n int := 0; t timestamp := now() at time zone 'Asia/Kuwait'; lim date := case when extract(hour from t) >= 13 then t::date else t::date - 1 end; x int;
begin
  for s in select w.*, k.data->>'bid' bid, q.no from public.khatib_swaps w join public.khatibs k on k.id = w.kh_id left join public.requests q on q.id = w.req_id
            where w.sub_name <> '' and w.fri <= lim and w.fri > lim - 62 and not exists (select 1 from public.sermons z where z.fri = w.fri and z.kh_id = w.kh_id) order by w.fri loop
    continue when public.reward_month_locked(to_char(s.fri, 'YYYY-MM'), s.dept) is distinct from false;
    c := coalesce(s.sub_cid, private.subst_person(s.sub_name, s.sub_phone, null, s.dept)->>'cid'); continue when c is null;
    insert into public.sermons (fri, kh_id, who, name, pid, amount, note, src, dept)
      values (s.fri, s.kh_id, case when btrim(coalesce(s.bid, '')) = c then 'bak' else 'other' end, s.sub_name, c, 0, 'بديل عن ' || coalesce(nullif(s.orig_name, ''), 'الأساسي') || case when s.no is not null then ' (ط-' || s.no || ')' else '' end, 'swap', s.dept)
      on conflict (fri, kh_id) do nothing;
    get diagnostics x = row_count; n := n + x;
  end loop;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.subst_req_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare m jsonb; f date; why text;
begin
  if new.status is not distinct from old.status or new.data->>'kind' is distinct from 'استبدال خطيب' then return null; end if;
  if new.status = 'معتمد' then
    m := private.subst_match(new);
    if jsonb_array_length(m->'issues') > 0 then raise exception 'لا يُعتمد الاستبدال قبل إكمال بياناته: %', (select string_agg(i, '؛ ') from jsonb_array_elements_text(m->'issues') i); end if;
    why := new.data->'acts'->0->>'reason';
    for f in select jsonb_array_elements_text(m->'fridays')::date loop
      insert into public.khatib_swaps (fri, kh_id, orig_name, sub_name, sub_phone, reason, note, dept, sub_cid, req_id)
        values (f, m->>'kh_id', coalesce(m->>'pri', ''), btrim(new.data->'acts'->0->>'sub'), coalesce(new.data->'acts'->0->>'subPhone', ''), case when why in ('مرض', 'سفر', 'اعتذار') then why else 'غيره' end, 'طلب البوابة ط-' || new.no, new.dept, m->>'cid', new.id)
        on conflict (fri, kh_id) do update set sub_name = excluded.sub_name, sub_phone = excluded.sub_phone, sub_cid = excluded.sub_cid, reason = excluded.reason, note = excluded.note, req_id = excluded.req_id
          where khatib_swaps.sub_name = '' or khatib_swaps.req_id = excluded.req_id;
    end loop;
    perform public.subst_sermons_sync();
  elsif old.status = 'معتمد' then
    delete from public.khatib_swaps s where s.req_id = new.id and not exists (select 1 from public.sermons z where z.fri = s.fri and z.kh_id = s.kh_id);
  end if;
  return null;
end $function$
;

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
end $function$
;

CREATE OR REPLACE FUNCTION public.subst_preview(p_req uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select (m - 'cid') || jsonb_build_object('cid4', right(m->>'cid', 4)) from (select private.subst_match(private.subst_staff(p_req)) m) x $function$
;

CREATE OR REPLACE FUNCTION public.subst_approve(p_req uuid, p_kh text DEFAULT NULL::text, p_cid text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.requests := private.subst_staff(p_req); d jsonb; c text := nullif(regexp_replace(coalesce(p_cid, ''), '\s', '', 'g'), '');
begin
  if not coalesce(public.perm_area_can('requests', 'edit'), false) or not coalesce(public.perm_area_can('sermons', 'add'), false) then raise exception 'لا تملك صلاحية اعتماد الاستبدال' using errcode = '42501'; end if;
  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;
  if c is not null then if c !~ '^\d{12}$' then raise exception 'الرقم المدني 12 رقمًا'; end if;
    insert into private.subst_civil (req_id, cid, by_staff) values (r.id, c, true) on conflict (req_id) do update set cid = excluded.cid, by_staff = true, at = now(); end if;
  d := r.data; if nullif(p_kh, '') is not null then d := jsonb_set(d, '{acts,0,kh_id}', to_jsonb(p_kh)); end if;
  d := d || jsonb_build_object('reply', 'تم اعتماد استبدال الخطيب للجمع المطلوبة.', 'done', jsonb_build_object('at', now(), 'by', auth.uid()));
  if coalesce(d->'ack', 'null') = 'null' then d := d || jsonb_build_object('ack', jsonb_build_object('at', now(), 'by', auth.uid(), 'via', 'done')); end if;
  update public.requests set data = d, status = 'معتمد', updated_at = now() where id = r.id;
  return (select to_jsonb(q) from public.requests q where q.id = r.id);
end $function$
;

drop trigger if exists subst_civil_take on public.requests;
create trigger subst_civil_take before insert on public.requests for each row execute function public.subst_civil_take();
drop trigger if exists subst_req_sync on public.requests;
create trigger subst_req_sync after update of status on public.requests for each row execute function public.subst_req_sync();
revoke all on function public.subst_civil_take(), public.subst_req_sync(), public.subst_sermons_sync() from public, anon, authenticated;
revoke all on function public.subst_preview(uuid), public.subst_approve(uuid, text, text) from public, anon;
grant execute on function public.subst_preview(uuid), public.subst_approve(uuid, text, text) to authenticated;
revoke all on function private.subst_person(text, text, text, text), private.subst_match(public.requests), private.subst_staff(uuid) from public;
do $do$ declare s text := pg_get_functiondef('public.req_portal_push_trg()'::regprocedure); a text := $q$      case when new.data->>'kind' = 'حجز قاعة'$q$;
begin
  if position('استبدال خطيب' in s) > 0 then return; end if;
  if position(a in s) = 0 then raise exception 'req_portal_push_trg'; end if;
  execute replace(s, a, $q$      case when new.data->>'kind' = 'استبدال خطيب' and new.status = 'معتمد' then n || ': تم اعتماد استبدال الخطيب للجمع المطلوبة.' when new.data->>'kind' = 'حجز قاعة'$q$);
end $do$;
select cron.schedule('jaliyat-subst-sermons', '20 * * * *', 'select public.subst_sermons_sync()');

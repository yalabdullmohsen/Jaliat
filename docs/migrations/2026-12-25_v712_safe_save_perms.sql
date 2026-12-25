-- v712 (أمر المالك 25/12/2026): الحفظ الآمن المتزامن، منطق الصلاحيات، اعتماد الموظف المخوّل، ومنع مطالبة الموظف بالتجديد.
-- لا حذف بيانات. كل قسم قابل للتراجع بملف _down.

-- ============ 1) الحفظ الجزئي مع فحص ما تغيّر ============
-- الفكرة: المتصفح يرسل «ما كان يراه» و«ما يريده»، والخادم يطبّق الفرق وحده على السجل الحالي بعد قفله.
-- حقل غيّره زميل بعد فتح النموذج، وتريد قيمة أخرى له = تعارض يُعرض ولا يُكتب شيء.
create or replace function public.enj_jv(v jsonb) returns jsonb language sql immutable set search_path to 'pg_catalog' as $$
  select case when v is null or v in ('null'::jsonb, '""'::jsonb) then null else v end $$;

create or replace function public.enj_merge3(p_cur jsonb, p_base jsonb, p_next jsonb, out merged jsonb, out conflicts jsonb)
language plpgsql immutable set search_path to 'pg_catalog' as $$
declare k text; b jsonb; n jsonb; c jsonb;
begin
  merged := coalesce(p_cur, '{}'); conflicts := '[]'; p_base := coalesce(p_base, '{}');
  for k in select x from (select jsonb_object_keys(p_base) x union select jsonb_object_keys(p_next)) z order by x loop
    b := public.enj_jv(p_base -> k); n := public.enj_jv(p_next -> k); c := public.enj_jv(p_cur -> k);
    if n is not distinct from b or n is not distinct from c then continue; end if;   -- لم يغيّره، أو وصل السجل إلى القيمة نفسها
    if c is distinct from b then conflicts := conflicts || jsonb_build_object('f', k, 'base', b, 'now', c, 'mine', n); continue; end if;
    if p_next ? k then merged := jsonb_set(merged, array[k], p_next -> k, true); else merged := merged - k; end if;
  end loop;
end $$;

-- سجل واحد: الأنشطة والخطباء والملاحظات والطلبات والتصاريح والحجوزات. بصلاحيات المستدعي نفسه (سياسات الجدول سارية).
create or replace function public.row_save(p_tbl text, p_id text, p_base jsonb, p_next jsonb, p_cols jsonb default '{}', p_expect jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path to 'pg_catalog', 'public' as $$
declare cur jsonb; row_ jsonb; m record; k text; sets text := ''; bad jsonb := '[]';
begin
  if auth.uid() is null then raise exception 'سجّل الدخول أولًا' using errcode = '42501'; end if;
  if p_tbl is null or p_tbl <> all (array['acts','khatibs','notes','requests','permits','bookings']) then raise exception 'جدول غير مسموح' using errcode = '22023'; end if;
  if p_next is not null and jsonb_typeof(p_next) <> 'object' then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
  execute format('select to_jsonb(t) from public.%I t where t.id::text = $1 for update', p_tbl) into row_ using p_id;
  if row_ is null then
    execute format('select to_jsonb(t) from public.%I t where t.id::text = $1', p_tbl) into row_ using p_id;
    if row_ is null then return jsonb_build_object('ok', false, 'gone', true, 'conflicts', '[]'::jsonb); end if;
    raise exception 'لا تملك صلاحية تعديل هذا السجل' using errcode = '42501';
  end if;
  if p_base is null and p_next is not null then raise exception 'حدّث الصفحة ثم أعد الحفظ' using errcode = '22023'; end if;
  cur := row_ -> 'data';
  for k in select jsonb_object_keys(coalesce(p_expect, '{}')) loop
    if public.enj_jv(row_ -> k) is distinct from public.enj_jv(p_expect -> k) and public.enj_jv(row_ -> k) is distinct from public.enj_jv(coalesce(p_cols, '{}') -> k) then
      bad := bad || jsonb_build_object('f', k, 'base', p_expect -> k, 'now', row_ -> k, 'mine', coalesce(p_cols, '{}') -> k); end if;
  end loop;
  select * into m from public.enj_merge3(cur, coalesce(p_base, cur), coalesce(p_next, coalesce(p_base, cur)));
  bad := bad || m.conflicts;
  if bad <> '[]'::jsonb then return jsonb_build_object('ok', false, 'conflicts', bad, 'row', row_); end if;
  for k in select jsonb_object_keys(coalesce(p_cols, '{}')) loop
    if not k = any (array['status','until','act_id','hall','day','t_from','t_to','revoked']) or not row_ ? k then raise exception 'حقل غير مسموح: %', k using errcode = '22023'; end if;
    sets := sets || format(', %I = (jsonb_populate_record(null::public.%I, $3)).%I', k, p_tbl, k);
  end loop;
  if m.merged is not distinct from cur and sets = '' then return jsonb_build_object('ok', true, 'row', row_, 'same', true); end if;
  perform set_config('enjaz.safe_save', '1', true);
  execute format('update public.%I t set data = $2%s%s where t.id::text = $1 returning to_jsonb(t)', p_tbl, sets, case when row_ ? 'updated_at' then ', updated_at = now()' else '' end) into row_ using p_id, m.merged, coalesce(p_cols, '{}');
  perform set_config('enjaz.safe_save', '', true);
  if row_ is null then raise exception 'لا تملك صلاحية تعديل هذا السجل' using errcode = '42501'; end if;
  return jsonb_build_object('ok', true, 'row', row_);
end $$;

-- القوائم المرجعية (المساجد والموافقات والجاليات والمنسقون): عمليات على العناصر بدل كتابة القائمة كلها.
create or replace function public.enj_ref_key(p_ref text, i jsonb) returns text language sql immutable set search_path to 'pg_catalog' as $$
  select case p_ref when 'mosques' then i ->> 'id' when 'docs' then i ->> 'no' when 'comms' then i ->> 'name'
                    when 'coords' then concat_ws('|', i ->> 'comm', i ->> 'phone', i ->> 'name') end $$;

-- p_ops: [{op:'add',item} | {op:'set',base,next} | {op:'del',base}]. إما أن تُطبَّق كلها أو لا يُكتب شيء.
create or replace function public.ref_save(p_ref text, p_ops jsonb)
returns jsonb language plpgsql security invoker set search_path to 'pg_catalog', 'public' as $$
declare r public.refs; base_id text := regexp_replace(coalesce(p_ref, ''), '^[a-z_]+:', ''); L jsonb; o jsonb; k text; i int; it jsonb; m record;
        bad jsonb := '[]'; ids jsonb := '{}'; nid text; nk text; touched boolean := false;
begin
  if auth.uid() is null then raise exception 'سجّل الدخول أولًا' using errcode = '42501'; end if;
  if base_id <> all (array['mosques','docs','comms','coords']) then raise exception 'قائمة غير معروفة' using errcode = '22023'; end if;
  if jsonb_typeof(p_ops) is distinct from 'array' or jsonb_array_length(p_ops) > 1000 then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
  select * into r from public.refs where id = p_ref for update;
  if not found then raise exception 'لا تملك صلاحية تعديل هذه القائمة' using errcode = '42501'; end if;
  L := coalesce(r.data -> 'list', '[]');
  for o in select x from jsonb_array_elements(p_ops) x loop
    i := null;
    if o ->> 'op' = 'add' then
      it := o -> 'item'; k := public.enj_ref_key(base_id, it);
      if jsonb_typeof(it) is distinct from 'object' or coalesce(k, '') = '' then raise exception 'عنصر بلا معرّف' using errcode = '22023'; end if;
      select x.n - 1 into i from jsonb_array_elements(L) with ordinality x(v, n) where public.enj_ref_key(base_id, x.v) = k limit 1;
      if i is null then L := L || jsonb_build_array(it); touched := true;
      elsif L -> i = it then null;
      elsif base_id = 'mosques' then   -- جهازان اختارا الرقم نفسه لمسجدين: الخادم يعطي الثاني رقمًا جديدًا
        select 'm' || lpad((coalesce(max(substring(x ->> 'id' from '^m(\d+)$')::int), 0) + 1)::text, 3, '0') into nid from jsonb_array_elements(L) x;
        L := L || jsonb_build_array(it || jsonb_build_object('id', nid)); ids := ids || jsonb_build_object(k, nid); touched := true;
      else bad := bad || jsonb_build_object('f', k, 'why', 'exists', 'now', L -> i, 'mine', it); end if;
    elsif o ->> 'op' in ('set', 'del') then
      k := public.enj_ref_key(base_id, o -> 'base');
      if o ->> 'op' = 'set' and (jsonb_typeof(o -> 'next') is distinct from 'object' or coalesce(public.enj_ref_key(base_id, o -> 'next'), '') = '') then raise exception 'عنصر بلا معرّف' using errcode = '22023'; end if;
      -- رقم مكرر في القائمة: يُقدَّم العنصر المطابق تمامًا لما رآه الموظف
      select x.n - 1 into i from jsonb_array_elements(L) with ordinality x(v, n) where public.enj_ref_key(base_id, x.v) = k order by (x.v = o -> 'base') desc, x.n limit 1;
      if o ->> 'op' = 'del' then
        if i is null then continue; end if;
        if exists (select 1 from jsonb_object_keys((L -> i) || (o -> 'base')) f(f) where public.enj_jv(L -> i -> f.f) is distinct from public.enj_jv(o -> 'base' -> f.f)) then
          bad := bad || jsonb_build_object('f', k, 'why', 'changed', 'now', L -> i); continue; end if;
        L := L - i; touched := true;
      else
        nk := public.enj_ref_key(base_id, o -> 'next');
        if i is null then
          if exists (select 1 from jsonb_array_elements(L) x where x = o -> 'next') then continue; end if;
          bad := bad || jsonb_build_object('f', k, 'why', 'gone', 'mine', o -> 'next'); continue; end if;
        if nk is distinct from k and exists (select 1 from jsonb_array_elements(L) x where public.enj_ref_key(base_id, x) = nk) then
          bad := bad || jsonb_build_object('f', nk, 'why', 'exists', 'mine', o -> 'next'); continue; end if;
        select * into m from public.enj_merge3(L -> i, o -> 'base', o -> 'next');
        if m.conflicts <> '[]'::jsonb then
          bad := bad || (select jsonb_agg(c || jsonb_build_object('item', k)) from jsonb_array_elements(m.conflicts) c); continue; end if;
        if m.merged is distinct from L -> i then L := jsonb_set(L, array[i::text], m.merged); touched := true; end if;
      end if;
    else raise exception 'عملية غير معروفة' using errcode = '22023'; end if;
  end loop;
  if bad <> '[]'::jsonb then return jsonb_build_object('ok', false, 'conflicts', bad, 'row', to_jsonb(r)); end if;
  if touched then
    perform set_config('enjaz.safe_save', '1', true);
    update public.refs set data = jsonb_set(r.data, '{list}', L) where id = p_ref returning * into r;
    if not found then raise exception 'لا تملك صلاحية تعديل هذه القائمة' using errcode = '42501'; end if;
    perform set_config('enjaz.safe_save', '', true);
  end if;
  return jsonb_build_object('ok', true, 'row', to_jsonb(r), 'ids', ids);
end $$;

-- رقم النشاط: جهازان يضيفان معًا كانا يأخذان الرقم نفسه
create or replace function private.act_number() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext('act_n:' || new.dept));
  if not (coalesce(new.data ->> 'n', '') ~ '^\d{1,7}$') or exists (select 1 from public.acts a where a.dept = new.dept and a.data ->> 'n' = new.data ->> 'n' and a.id <> new.id) then
    select coalesce(max((a.data ->> 'n')::int), 0) + 1 into n from public.acts a where a.dept = new.dept and a.data ->> 'n' ~ '^\d{1,7}$';
    new.data := jsonb_set(new.data, '{n}', to_jsonb(n)); end if;
  return new;
end $$;
drop trigger if exists a_act_number on public.acts;
create trigger a_act_number before insert on public.acts for each row execute function private.act_number();

revoke all on function public.enj_jv(jsonb), public.enj_merge3(jsonb, jsonb, jsonb), public.enj_ref_key(text, jsonb), private.act_number() from public, anon;
revoke all on function public.row_save(text, text, jsonb, jsonb, jsonb, jsonb), public.ref_save(text, jsonb) from public, anon;
grant execute on function public.row_save(text, text, jsonb, jsonb, jsonb, jsonb), public.ref_save(text, jsonb), public.enj_jv(jsonb), public.enj_merge3(jsonb, jsonb, jsonb), public.enj_ref_key(text, jsonb) to authenticated;   -- دوال نقية بلا قراءة بيانات

-- نموذج بيانات الخطيب يفحص الإصدار بنفسه (p_rev)، فيُعلَّم حفظه آمنًا
select private.fn_patch('public.kh_staff_save(text,jsonb,jsonb,timestamptz)'::regprocedure, 'update public.khatibs set data=next_data where id=p_id and dept=d and updated_at=p_rev returning * into k;',
  $q$perform set_config('enjaz.safe_save','1',true);
    update public.khatibs set data=next_data where id=p_id and dept=d and updated_at=p_rev returning * into k;
    perform set_config('enjaz.safe_save','',true);$q$);

-- ============ 2) الصلاحيات: المنح يضيف ولا يسلب، والتقييد قرار صريح مستقل ============
create table if not exists public.perm_limits(
  user_id uuid not null references public.profiles(id) on delete cascade, dept text not null, area text not null,
  reason text, set_by uuid, set_at timestamptz not null default now(), primary key (user_id, dept, area));
alter table public.perm_limits enable row level security;
revoke all on public.perm_limits from public, anon, authenticated;
update public.data_sources set tables = array_append(tables, 'perm_limits'), updated_at = now() where entity = 'permissions' and not 'perm_limits' = any (tables);
comment on table public.perm_limits is 'تقييد صريح: الموظف المذكور لا يعمل في هذا المجال إلا بما مُنح له بالاسم. غيابه = صلاحيات الدور كاملة';

create or replace function public.perm_area_can(p_area text, p_op text) returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  -- المدير: بلا تقييد. المحرر: صلاحية دوره كاملة، إلا مجالًا قُيّد له صراحة فيعمل فيه بالممنوح وحده. المشاهد: الممنوح بالاسم وحده.
  select auth.uid() is not null and coalesce((select case
      when p.role = 'admin' then true
      when p.role = 'editor' and not exists (select 1 from public.perm_limits l where l.user_id = p.id and l.dept = p.dept and l.area = p_area) then true
      else exists (select 1 from public.perm_keys k where k.area = p_area and k.op = p_op and public.has_perm(k.key)) end
    from public.profiles p where p.id = auth.uid() and p.active), false) $$;

create or replace function public.dept_perm_limit(p_uid uuid, p_area text, p_on boolean, p_reason text) returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare k text; why text; rsn text; d text; had boolean;
begin
  if p_on is null then raise exception 'بيانات ناقصة' using errcode = '22023'; end if;
  select key into k from public.perm_keys where area = p_area order by ord limit 1;
  if k is null then raise exception 'مجال غير معروف' using errcode = '22023'; end if;
  why := private.b10_check(p_uid, k, 'revoke'); if why is not null then raise exception '%', why using errcode = '42501'; end if;
  rsn := private.b10_reason(p_reason); select dept into d from public.profiles where id = p_uid;
  had := exists (select 1 from public.perm_limits where user_id = p_uid and dept = d and area = p_area);
  if had = p_on then return jsonb_build_object('changed', false); end if;
  if p_on then insert into public.perm_limits(user_id, dept, area, reason, set_by) values (p_uid, d, p_area, rsn, auth.uid());
  else delete from public.perm_limits where user_id = p_uid and dept = d and area = p_area; end if;
  perform private.b10_log(p_uid, d, case when p_on then 'limit' else 'unlimit' end, p_area, to_jsonb(had), to_jsonb(p_on), rsn, null, null);
  return jsonb_build_object('changed', true);
end $$;
create or replace function public.dept_perm_limits(p_dept text default null) returns jsonb
language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'area', area, 'reason', reason, 'at', set_at)), '[]') from public.perm_limits where dept = private.b10_scope(p_dept) $$;
revoke all on function public.perm_area_can(text, text) from public, anon;
revoke all on function public.dept_perm_limit(uuid, text, boolean, text), public.dept_perm_limits(text) from public, anon;
grant execute on function public.dept_perm_limit(uuid, text, boolean, text), public.dept_perm_limits(text) to authenticated;

-- ============ 3) الموظف المخوّل يعتمد التعديل والإيقاف والاستبدال؛ وما عداها لرئيس القسم، وينوب عنه مدير النظام وحده ============
create or replace function private.injaz_can_decide(p_dept text, p_kind text) returns boolean
language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select coalesce(private.injaz_can_officially_approve(p_dept), false)
      or (auth.uid() is not null and p_dept is not null and p_dept = public.cur_dept_strict() and public.dept_ok(p_dept)
          and exists (select 1 from public.profiles p where p.id = auth.uid() and p.active and p.role in ('editor', 'admin') and p.dept = p_dept)
          and public.perm_area_can('requests', 'edit')
          and case when p_kind in ('تعديل', 'إيقاف') then public.perm_area_can('acts', 'edit')
                   when p_kind = 'استبدال خطيب' then public.perm_area_can('sermons', 'add') else false end) $$;
revoke all on function private.injaz_can_decide(text, text) from public, anon;
select private.fn_patch('public.act_edit_approve(uuid,text,text)'::regprocedure, 'private.injaz_can_officially_approve(r.dept)', $q$private.injaz_can_decide(r.dept, r.data->>'kind')$q$);
select private.fn_patch('public.act_edit_approve(uuid,text,text)'::regprocedure, 'الاعتماد الرسمي لرئيس القسم المكلّف أو مدير النظام فقط', 'الاعتماد للموظف المخوّل في قسم الطلب');
select private.fn_patch('public.subst_approve(uuid,text,text)'::regprocedure, 'private.injaz_can_officially_approve(r.dept)', $q$private.injaz_can_decide(r.dept, 'استبدال خطيب')$q$);
select private.fn_patch('public.subst_approve(uuid,text,text)'::regprocedure, 'الاعتماد الرسمي لرئيس القسم المكلّف أو مدير النظام فقط', 'الاعتماد للموظف المخوّل في قسم الطلب');
-- نوع طلب المنسق لا يتغير بعد وصوله إلا ممن يعتمد رسميًا، فلا يُحوَّل طلب إلى نوع يعتمده الموظف
create or replace function private.req_kind_lock() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
begin
  if auth.uid() is not null and old.data ->> 'src' = 'portal' and new.data ->> 'kind' is distinct from old.data ->> 'kind' and not coalesce(private.injaz_can_officially_approve(new.dept), false) then
    raise exception 'نوع طلب المنسق يغيّره رئيس القسم وحده' using errcode = '42501'; end if;
  return new; end $$;
revoke all on function private.req_kind_lock() from public, anon;
drop trigger if exists req_kind_lock on public.requests;
create trigger req_kind_lock before update on public.requests for each row execute function private.req_kind_lock();
select private.fn_patch('private.injaz_requests_approval_guard()'::regprocedure, 'private.injaz_can_officially_approve(new.dept)', 'private.injaz_can_decide(new.dept, new_kind)');
select private.fn_patch('public.injaz_approval_policy()'::regprocedure, $q$'can_approve',private.injaz_can_officially_approve(d),$q$,
  $q$'can_approve',private.injaz_can_officially_approve(d),'decide',(select coalesce(jsonb_agg(k),'[]'::jsonb) from unnest(array['تعديل','إيقاف','استبدال خطيب']) k where private.injaz_can_decide(d,k)),$q$);

-- ============ 4) التجديد من المنسق: الخادم لا يطالب به الموظف ============
do $m$ declare s text := pg_get_functiondef('public.jln_daily_notify()'::regprocedure); a int; b int;
begin
  a := strpos(s, $q$  for d in select x->>'no' no$q$); b := strpos(s, '  for b in select * from bookings where day = td');
  if a = 0 or b <= a then raise exception 'jln_daily_notify: نص غير متوقع'; end if;
  execute replace(left(s, a - 1) || substr(s, b), 'd record; ', '');
end $m$;
-- تصريح ينتهي وموافقته أطول منه: وحده من عمل الموظف (يصدر تصريحًا حتى نهاية الموافقة)
create or replace function public.permit_short(p_dept text, p_doc text, p_until date) returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select coalesce(p_doc, '') <> '' and coalesce(public.dept_ok(p_dept), false) and exists (
    select 1 from public.refs r, jsonb_array_elements(r.data -> 'list') x
     where r.dept = p_dept and r.id ~ '(^|:)docs$' and x ->> 'no' = p_doc and x ->> 'end' ~ '^\d{4}-\d{2}-\d{2}$' and x ->> 'end' > p_until::text) $$;
revoke all on function public.permit_short(text, text, date) from public, anon; grant execute on function public.permit_short(text, text, date) to authenticated;
select private.fn_patch('public.obligations_list()'::regprocedure, $q$and (coalesce(a.data->>'end', '') = '' or (a.data->>'end') > p.until::text)
    and not exists (select 1 from permits q where q.act_id = p.act_id$q$, $q$and public.permit_short(a.dept, a.data->>'doc', p.until)
    and not exists (select 1 from permits q where q.act_id = p.act_id$q$);
select private.fn_patch('public.obligations_list()'::regprocedure, 'جدّد الموافقة أو أصدر تصريحًا جديدًا', 'أصدر تصريحًا حتى نهاية الموافقة');
select private.fn_patch('public.obligations_list()'::regprocedure, 'انتهى التصريح والنشاط مستمر بلا تصريح جديد', 'انتهى التصريح وموافقته سارية');
select private.fn_patch('public.obligations_list()'::regprocedure, 'ينتهي التصريح والنشاط مستمر بعده', 'ينتهي التصريح قبل موافقته');
select private.fn_patch('public.radar_items()'::regprocedure, $q$and (coalesce(a.data->>'end', '') = '' or (a.data->>'end') > p.until::text)
    and not exists (select 1 from permits q where q.act_id = p.act_id$q$, $q$and public.permit_short(a.dept, a.data->>'doc', p.until)
    and not exists (select 1 from permits q where q.act_id = p.act_id$q$);
select private.fn_patch('public.radar_items()'::regprocedure, 'جدّد الموافقة أو أصدر تصريحًا جديدًا', 'أصدر تصريحًا حتى نهاية الموافقة');
select private.fn_patch('public.radar_items()'::regprocedure, 'تصريح ينتهي قريبًا لنشاط جارٍ', 'تصريح ينتهي وموافقته أطول');
do $m$ declare s text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); w text := $q$pe.until <= td + (select sla_warn('permit.renew', 14))$q$; begin
  s := replace(s, w, w || ' and pe.until::text < a.en'); s := replace(s, 'متابعة التجديد', 'قرار رئيس القسم: انتهت الموافقة والدرس قائم');
  s := replace(s, 'تجديد الموافقة قبل انتهاء التصريح', 'إصدار تصريح حتى نهاية الموافقة'); execute s; end $m$;
update public.sla_rules set label = 'طلب تجديد النشاط (يطلبه المنسق من البوابة)', owner_role = 'منسق الجالية', esc_to = '', esc_days = null where key = 'act.renew';
update public.sla_rules set label = 'إصدار تصريح حتى نهاية الموافقة إذا انتهى قبلها' where key = 'permit.renew';
update public.notifications set archived_at = now() where kind = 'doc_expiring' and archived_at is null;

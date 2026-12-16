-- v403 (16/12/2026): شاشة طلبات الحسابات، والاعتماد يطبّق التغيير على كل السجلات، ومطابقة أسماء متساهلة
-- مطبّق على القاعدة الحية. التعريفات منقولة منها كما هي (pg_get_functiondef).
-- لا يمس portal_auto_decide (فرع coord فيه يرجع «يحتاج قرار الموظف»، مالكته دفعة portal_coord_signup_requires_staff_approval).
create extension if not exists fuzzystrmatch with schema extensions;
create table if not exists private.coord_civil (dept text not null, comm text not null, name text not null, phone text not null, civil text not null, by uuid, at timestamptz not null default now(), src uuid, primary key (dept, comm, phone));
revoke all on private.coord_civil from public, anon, authenticated;
create table if not exists public.approval_changes (id bigint generated always as identity primary key, at timestamptz not null default now(), by uuid default auth.uid(), dept text not null, src text not null, src_id text not null, who text, items jsonb not null, undone_at timestamptz, undone_by uuid, undo_note jsonb);
create index if not exists approval_changes_src on public.approval_changes (src, src_id);
alter table public.approval_changes enable row level security;
revoke all on public.approval_changes from public, anon, authenticated; grant select on public.approval_changes to authenticated;
drop policy if exists approval_changes_read on public.approval_changes;
create policy approval_changes_read on public.approval_changes for select to authenticated using ((select my_role()) is not null and dept = any ((select dept_scope())::text[]));

set check_function_bodies = off;
CREATE OR REPLACE FUNCTION public.pa_lect_match(lect text, nm text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from regexp_split_to_table(coalesce(lect,''), '\s*[/،,]\s*') p, lateral (select pa_norm(p) x, pa_norm(nm) y) z
    where z.x <> '' and z.y <> '' and (z.x = z.y or (least(array_length(string_to_array(z.x,' '),1), array_length(string_to_array(z.y,' '),1)) >= 2 and (z.x like z.y || ' %' or z.y like z.x || ' %')) or private.name_close(p, nm))) $function$
;
CREATE OR REPLACE FUNCTION public.staff_portal_decide(p_id uuid, p_ok boolean, p_comm text DEFAULT NULL::text, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g portal_signups; p jsonb; r jsonb; nm text; a record;
begin
  if p_ok then select * into g from portal_signups where id = p_id and status = 'pending' for update; if found and g.kind in ('sheikh', 'coord') and coalesce(my_role(), '') in ('admin', 'editor') then p := private.signup_plan(g, p_comm)->'items'; nm := private.signup_check(g) #>> '{nm}'; end if; end if;
  r := public.jlm_staff_portal_decide($1, $2, $3, $4);
  if p_ok and coalesce((r->>'ok')::boolean, false) and p is not null then
    /* الاسم كما في الكشف لا كما كُتب بالإنجليزية أو بخطأ إملائي */
    if g.kind = 'sheikh' and coalesce(nm, '') <> '' and (g.name ~ '[A-Za-z]' or private.name_close(g.name, nm)) then select id, name into a from portal_accounts where civil = g.civil and comm = r->>'comm';
      if found and a.name is distinct from left(nm, 80) then p := p || jsonb_build_array(jsonb_build_object('f', 'name', 'l', 'الاسم في البوابة', 'was', a.name, 'now', left(nm, 80), 'places', jsonb_build_array(jsonb_build_object('t', 'account', 'keep', true, 'id', a.id, 'k', 'name', 'was', a.name, 'now', left(nm, 80), 'l', 'حساب البوابة: ' || (r->>'comm'))))); end if; end if;
    r := r || jsonb_build_object('log', private.changes_run(case when g.kind = 'sheikh' then 'com_m' else g.dept end, 'signup', p_id::text, coalesce(nm, g.name), p), 'n', jsonb_array_length(p)); end if;
  return r; end $function$
;
CREATE OR REPLACE FUNCTION public.staff_portal_signups()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  return (select coalesce(jsonb_agg(e || jsonb_strip_nulls(jsonb_build_object('guess', case when e->>'status' = 'pending' and e->>'kind' = 'sheikh' and e->>'comm' is null then private.signup_comm_guess(e->>'civil') end,
            'chk', case when e->>'status' = 'pending' then private.signup_check(s) - 'cm' - 'role' end, 'tries', private.signup_tries(s), 'dat', s.decided_at, 'by', case when s.status <> 'pending' then coalesce(public.who(s.decided_by), 'النظام') end)) order by o), '[]'::jsonb)
          from jsonb_array_elements(public.jlm_staff_portal_signups()) with ordinality t(e, o) join portal_signups s on s.id = (e->>'id')::uuid); end $function$
;
CREATE OR REPLACE FUNCTION public.staff_profile_decide(p_id uuid, p_ok boolean, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare q portal_profile_requests; a portal_accounts; p jsonb; r jsonb;
begin
  if p_ok and my_role() is not null and dept_ok('com_m') then select * into q from portal_profile_requests where id = p_id and status = 'pending' for update; if found then select * into a from portal_accounts where id = q.account_id; p := private.person_plan('com_m', a.civil, q.new_data - 'iban'); end if; end if;
  r := public.jlm_staff_profile_decide($1, $2, $3);
  if p_ok and coalesce((r->>'ok')::boolean, false) and p is not null then r := r || jsonb_build_object('log', private.changes_run('com_m', 'profile', p_id::text, a.name, p)); end if; return r; end $function$
;
CREATE OR REPLACE FUNCTION private.signup_check(g portal_signups)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare ph text := right(pa_digits(g.phone), 8); k record; cm text; cms text[]; rec jsonb; nm text; why text; norm constant text := 'أإآةى'; nto constant text := 'اااهي';
  kc record; kp record; kh_c boolean := false; f jsonb := '{}'; latin boolean := coalesce(g.name, '') ~ '[A-Za-z]'; ours text;
begin
  /* سجل الشخص عندنا: بالرقم المدني أولًا، ثم بالهاتف */
  select max(q.nm) nm, string_agg(distinct nullif(q.p, ''), '، ') ph, bool_or(q.p = ph) hit, max(q.cm) cm, count(distinct q.cm) n, count(*) c into kc from (
    select case when x.data->>'pid' = g.civil then x.data->>'pri' else x.data->>'bak' end nm, right(pa_digits(case when x.data->>'pid' = g.civil then x.data->>'pph' else x.data->>'bph' end), 8) p, x.data->>'comm' cm
      from khatibs x where length(coalesce(g.civil, '')) = 12 and g.civil in (x.data->>'pid', x.data->>'bid')) q;
  if g.kind = 'sheikh' then
    select max(q.nm) nm, max(q.cid) cid, max(q.cm) cm, count(*) c into kp from (
      select case when right(pa_digits(x.data->>'pph'), 8) = ph then x.data->>'pri' else x.data->>'bak' end nm, case when right(pa_digits(x.data->>'pph'), 8) = ph then x.data->>'pid' else x.data->>'bid' end cid, x.data->>'comm' cm
        from khatibs x where length(ph) = 8 and ph in (right(pa_digits(x.data->>'pph'), 8), right(pa_digits(x.data->>'bph'), 8))) q;
    f := jsonb_build_object(
      'civil', case when kc.c > 0 then '{"st":"ok"}'::jsonb when kp.c > 0 and coalesce(kp.cid, '') ~ '^\d{12}$' then jsonb_build_object('st', 'diff', 'ours', kp.cid) else '{"st":"none"}' end,
      'phone', case when kc.c > 0 and kc.hit or kc.c = 0 and kp.c > 0 then '{"st":"ok"}'::jsonb when kc.c > 0 and kc.ph is not null then jsonb_build_object('st', 'diff', 'ours', kc.ph) else '{"st":"none"}' end);
    nm := coalesce(nullif(kc.nm, ''), nullif(kp.nm, '')); ours := coalesce(nullif(kc.cm, ''), nullif(kp.cm, ''));
    f := f || jsonb_build_object('name', case when nm is null then '{"st":"none"}'::jsonb when latin then jsonb_build_object('st', 'latin', 'ours', nm) when private.name_close(g.name, nm) then jsonb_strip_nulls(jsonb_build_object('st', 'ok', 'ours', case when btrim(g.name) <> btrim(nm) then nm end)) else jsonb_build_object('st', 'diff', 'ours', nm) end);
    select max(q.nm) nm, max(q.cm) cm, count(distinct q.cm) n into k from (
      select case when x.data->>'pid' = g.civil then x.data->>'pri' else x.data->>'bak' end nm, x.data->>'comm' cm from khatibs x
       where (x.data->>'pid' = g.civil and right(pa_digits(x.data->>'pph'), 8) = ph) or (x.data->>'bid' = g.civil and right(pa_digits(x.data->>'bph'), 8) = ph)) q;
    cm := nullif(trim(coalesce(g.comm, '')), '');
    if cm is null then
      select array_agg(distinct a.comm) into cms from khatibs x join portal_accounts a on a.active and a.role <> 'القسم' and a.civil <> g.civil and length(a.civil) = 12 and a.civil in (x.data->>'pid', x.data->>'bid') where g.civil in (x.data->>'pid', x.data->>'bid');
      if coalesce(array_length(cms, 1), 0) = 1 then cm := cms[1]; end if; end if;
    f := f || jsonb_build_object('comm', case when nullif(trim(coalesce(g.comm, '')), '') is null then jsonb_strip_nulls(jsonb_build_object('st', 'empty', 'ours', ours)) when ours is null then '{"st":"none"}'::jsonb when private.signup_comm_ok(g.comm, ours) then '{"st":"ok"}' else jsonb_build_object('st', 'diff', 'ours', ours) end);
    why := case when length(coalesce(g.civil, '')) <> 12 or length(ph) < 8 or g.pin_hash is null then 'بيانات ناقصة'
      when exists (select 1 from portal_accounts a where a.civil = g.civil and a.active and a.pin_hash is not null and a.created_at < now()) then 'له حساب مفعّل سابق'
      when coalesce(k.nm, '') = '' then case when kc.c > 0 and kc.ph is not null then 'الرقم المدني مطابق، والهاتف مختلف عن كشف الخطباء' when kc.c > 0 then 'الرقم المدني مطابق، ولا هاتف مسجل في كشف الخطباء' when kp.c > 0 then 'الهاتف مطابق، والرقم المدني مختلف عن كشف الخطباء' else 'الرقم المدني والهاتف غير موجودين في كشف الخطباء' end
      when coalesce(k.cm, '') = '' then 'لا جالية لهذا الخطيب في كشف الخطباء' when k.n > 1 then 'أكثر من جالية في كشف الخطباء' when cm is null then 'الجالية غير محددة'
      when not exists (select 1 from coord_links where comm = cm and active) then 'لا بوابة لهذه الجالية' when not private.signup_comm_ok(cm, k.cm) then 'الجالية لا توافق كشف الخطباء' end;
    return jsonb_strip_nulls(jsonb_build_object('ok', why is null, 'why', why, 'cm', cm, 'nm', coalesce(nullif(k.nm, ''), nm), 'role', 'شيخ', 'f', f));
  elsif g.kind = 'coord' then
    cm := g.comm; nm := g.name;
    select x into rec from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when g.dept = 'com_m' then 'coords' else g.dept || ':coords' end
       and x->>'comm' = cm and x->>'name' = g.name and coalesce(x->>'status', '') not in ('سابق', 'موقوف') and right(pa_digits(x->>'phone'), 8) = ph limit 1;
    select string_agg(distinct nullif(right(pa_digits(x->>'phone'), 8), ''), '، ') ph, bool_or(right(pa_digits(x->>'phone'), 8) = ph) hit, count(*) c into kp from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when g.dept = 'com_m' then 'coords' else g.dept || ':coords' end and x->>'comm' = cm and coalesce(x->>'status', '') <> 'سابق' and x->>'name' = g.name;
    kh_c := kc.c > 0 and translate(split_part(trim(kc.nm), ' ', 1), norm, nto) <> translate(split_part(trim(g.name), ' ', 1), norm, nto);
    f := jsonb_build_object('name', case when kp.c > 0 then '{"st":"ok"}'::jsonb else '{"st":"none"}' end, 'comm', case when kp.c > 0 then '{"st":"ok"}'::jsonb else '{"st":"none"}' end,
      'phone', case when kp.hit then '{"st":"ok"}'::jsonb when kp.ph is not null then jsonb_build_object('st', 'diff', 'ours', kp.ph) else '{"st":"none"}' end,
      'civil', case when kh_c then jsonb_build_object('st', 'diff', 'ours', 'مسجل باسم ' || kc.nm) when kc.c > 0 or exists (select 1 from private.coord_civil z where z.dept = g.dept and z.civil = g.civil and private.name_close(z.name, g.name)) then '{"st":"ok"}'::jsonb
        when exists (select 1 from private.coord_civil z where z.dept = g.dept and z.comm = g.comm and z.civil <> g.civil and private.name_close(z.name, g.name)) then jsonb_build_object('st', 'diff', 'ours', (select z.civil from private.coord_civil z where z.dept = g.dept and z.comm = g.comm and z.civil <> g.civil and private.name_close(z.name, g.name) limit 1)) else '{"st":"none"}' end);
    why := case when length(coalesce(g.civil, '')) <> 12 or length(ph) < 8 or g.pin_hash is null then 'بيانات ناقصة'
      when exists (select 1 from portal_accounts a where a.civil = g.civil and a.active and a.pin_hash is not null and a.created_at < now()) then 'له حساب مفعّل سابق'
      when rec is null then case when kp.c > 0 and not coalesce(kp.hit, false) then 'الاسم في قائمة المنسقين، والهاتف مختلف عن المسجل' when kp.c > 0 then 'المنسق موقوف في قائمة المنسقين' else 'لا يطابق قائمة المنسقين' end
      when not exists (select 1 from coord_links where comm = cm and active) then 'لا بوابة لهذه الجالية' when kh_c then 'الرقم المدني مسجّل باسم آخر' else 'حساب المنسق يعتمده موظف دائمًا' end;
    return jsonb_strip_nulls(jsonb_build_object('ok', why is null, 'why', why, 'cm', cm, 'nm', nm, 'role', case when coalesce(rec->>'role', '') like 'نائب%' then 'نائب' else 'منسق' end, 'f', f)); end if;
  return jsonb_build_object('ok', false, 'why', 'يحتاج قرار الموظف: الطلب بهاتف غير مسجل لمنسق', 'f', '{"name":{"st":"none"},"civil":{"st":"none"},"phone":{"st":"none"},"comm":{"st":"none"}}'::jsonb);
end $function$
;
CREATE OR REPLACE FUNCTION private.signup_tries(g portal_signups)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'at', s.created_at, 'status', s.status, 'reason', s.reason, 'dat', s.decided_at, 'by', case when s.status <> 'pending' then coalesce(public.who(s.decided_by), 'النظام') end,
      'name', s.name, 'comm', coalesce(s.comm, s.comm_new), 'phone', s.phone, 'civil', s.civil, 'lang', s.lang, 'kind', s.kind) order by s.created_at), '[]')
   from portal_signups s where s.dept = g.dept and s.created_at <= g.created_at and (s.id = g.id or s.civil = g.civil or s.status = 'rejected' and length(right(pa_digits(g.phone), 8)) = 8 and right(pa_digits(s.phone), 8) = right(pa_digits(g.phone), 8)) $function$
;
CREATE OR REPLACE FUNCTION private.name_tok(t text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select coalesce(array_agg(w order by o), '{}') from regexp_split_to_table(regexp_replace(regexp_replace(regexp_replace(translate(coalesce(public.norm_ar(t), ''), 'ؤئء.-_/', 'وي    '), '^\s*((الشيخ|شيخ|حافظ|مولانا|الاستاذ|السيد|الاخ|الاخت|الدكتور|الفاضل|الفاضله)\s+)+', ''), '(^|\s)(عبد|ابو|ابن|بن)\s+(?=\S)', '\1\2', 'g'), '\s+', ' ', 'g'), ' ') with ordinality z(w, o) where length(w) > 1 $function$
;
CREATE OR REPLACE FUNCTION private.name_close(a text, b text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public', 'extensions'
AS $function$
declare x text[] := private.name_tok(a); y text[] := private.name_tok(b); t text[]; i int; j int := 1; d int; lim int; tot int := 0; jx text := array_to_string(x, ''); jy text := array_to_string(y, '');
begin
  if jx = '' or jy = '' then return false; end if; if jx = jy or length(jx) >= 8 and length(jy) >= 8 and levenshtein(jx, jy) <= 1 then return true; end if;
  if cardinality(x) > cardinality(y) then t := x; x := y; y := t; end if; if cardinality(x) < 2 then return false; end if;
  for i in 1 .. cardinality(x) loop lim := case when length(x[i]) <= 3 then 0 when length(x[i]) <= 5 then 1 else 2 end;
    loop if j > cardinality(y) then return false; end if; d := levenshtein(x[i], y[j]); j := j + 1; exit when d <= lim; if i = 1 then return false; end if; end loop; tot := tot + d; end loop;
  return tot <= 3; end $function$
;
CREATE OR REPLACE FUNCTION private.place_put(p_dept text, p jsonb, p_undo boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare t text := p->>'t'; k text := p->>'k'; w jsonb := case when p_undo then p->'now' else p->'was' end; n jsonb := case when p_undo then p->'was' else p->'now' end; c int; rid text := private.ref_id(p_dept, 'coords'); L jsonb;
begin
  if p_undo and p ? 'keep' then return true; end if;   /* الاسم العربي من الكشف يبقى عند التراجع، وإلا انتقل المكتوب بالإنجليزية إلى الكشف */
  if t = 'khatibs' then update khatibs set data = data || jsonb_build_object(k, n) where id = p->>'id' and dept = p_dept and (not p_undo or data->k = w);
  elsif t = 'acts' then update acts set data = data || jsonb_build_object(k, n) where id = p->>'id' and dept = p_dept and (not p_undo or data->k = w);
  elsif t = 'account' and k in ('phone', 'name', 'civil') then execute format('update portal_accounts set %I = $1 where id = $2 and (not $3 or %I is not distinct from $4)', k, k) using n #>> '{}', (p->>'id')::uuid, p_undo, w #>> '{}';
  elsif t = 'coords' then
    select data->'list' into L from refs where id = rid for update;
    if jsonb_typeof(w) = 'null' or w is null then L := L || jsonb_build_array(n);
    else if not exists (select 1 from jsonb_array_elements(L) x where x = w) then return false; end if;
      L := (select coalesce(jsonb_agg(case when x = w then n else x end order by o), '[]') from jsonb_array_elements(L) with ordinality z(x, o) where not (x = w and (n is null or jsonb_typeof(n) = 'null'))); end if;
    update refs set data = jsonb_set(data, '{list}', L) where id = rid;
  elsif t = 'civil' then
    if p_undo then delete from private.coord_civil where dept = p_dept and comm = p->>'id' and phone = p->>'k' and civil = p->>'now'; else
      insert into private.coord_civil(dept, comm, name, phone, civil, by) values (p_dept, p->>'id', p->>'nm', p->>'k', p->>'now', auth.uid()) on conflict (dept, comm, phone) do update set civil = excluded.civil, name = excluded.name, by = excluded.by, at = now(); end if;
  else return false; end if;
  get diagnostics c = row_count; return c > 0; end $function$
;
CREATE OR REPLACE FUNCTION private.changes_run(p_dept text, p_src text, p_sid text, p_who text, p_items jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare i jsonb; p jsonb; r bigint;
begin
  if coalesce(jsonb_array_length(p_items), 0) = 0 then return null; end if;
  for i in select * from jsonb_array_elements(p_items) loop for p in select * from jsonb_array_elements(i->'places') loop
    if not private.place_put(p_dept, p, false) then raise exception 'تغيّر السجل أثناء المراجعة (%)، حدّث الصفحة وأعد الاعتماد', p->>'l'; end if; end loop; end loop;
  insert into approval_changes(dept, src, src_id, who, items) values (p_dept, p_src, p_sid, p_who, p_items) returning id into r; return r; end $function$
;
CREATE OR REPLACE FUNCTION private.person_plan(p_dept text, p_civil text, p_new jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare it jsonb := '[]'; pl jsonb; v text; cur text; nk text; o record; lbl text; f record; warn jsonb := '[]';
begin
  for f in select * from (values ('phone', 'الهاتف'), ('civil', 'الرقم المدني'), ('name', 'الاسم')) z(k, l) loop
    v := nullif(btrim(coalesce(p_new->>f.k, '')), ''); continue when v is null or length(coalesce(p_civil, '')) <> 12; if f.k = 'phone' then v := right(pa_digits(v), 8); continue when length(v) < 8; end if;
    select coalesce(jsonb_agg(jsonb_build_object('t', 'khatibs', 'id', x.id, 'k', x.k, 'was', x.was, 'now', v, 'l', x.l) order by x.l), '[]'), string_agg(distinct nullif(x.was, ''), '، ') into pl, cur from (
      select k.id, s.k, coalesce(k.data->>s.k, '') was, 'كشف الخطباء، ' || s.r || ': ' || coalesce(k.data->>'mosque', '') l from khatibs k, (values ('pid', 'pph', 'pid', 'pri', 'أساسي'), ('bid', 'bph', 'bid', 'bak', 'بديل')) q(idk, ph, cv, nm, r), lateral (select case f.k when 'phone' then q.ph when 'civil' then q.cv else q.nm end k, q.r) s
       where k.dept = p_dept and btrim(k.data->>q.idk) = p_civil) x where case when f.k = 'phone' then right(pa_digits(x.was), 8) else x.was end is distinct from v;
    select pl || coalesce(jsonb_agg(jsonb_build_object('t', 'account', 'id', a.id, 'k', f.k, 'was', coalesce(to_jsonb(a)->>f.k, ''), 'now', v, 'l', 'حساب البوابة: ' || a.comm)), '[]'), coalesce(cur, max(to_jsonb(a)->>f.k)) into pl, cur
      from portal_accounts a where a.civil = p_civil and a.active and a.role <> 'القسم' and case when f.k = 'phone' then right(pa_digits(a.phone), 8) else to_jsonb(a)->>f.k end is distinct from v;
    if f.k = 'phone' and cur is not null then select pl || coalesce(jsonb_agg(jsonb_build_object('t', 'coords', 'id', x->>'comm', 'k', '*', 'was', x, 'now', x || jsonb_build_object('phone', v), 'l', 'قائمة المنسقين: ' || (x->>'comm'))), '[]') into pl from refs r, jsonb_array_elements(r.data->'list') x
       where r.id = private.ref_id(p_dept, 'coords') and right(pa_digits(x->>'phone'), 8) = any (regexp_split_to_array(regexp_replace(cur, '[^0-9،]', '', 'g'), '،')) and right(pa_digits(x->>'phone'), 8) <> v and exists (select 1 from khatibs k where k.dept = p_dept and (k.data->>'pid' = p_civil and private.name_close(k.data->>'pri', x->>'name') or k.data->>'bid' = p_civil and private.name_close(k.data->>'bak', x->>'name'))); end if;
    if jsonb_array_length(pl) > 0 then it := it || jsonb_build_array(jsonb_build_object('f', f.k, 'l', f.l, 'was', coalesce(cur, ''), 'now', v, 'places', pl)); end if;
  end loop; return it; end $function$
;
CREATE OR REPLACE FUNCTION private.person_clash(p_dept text, p_civil text, p_name text, p_phone text, p_newcivil text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select coalesce(jsonb_agg(distinct jsonb_build_object('f', z.f, 'name', z.n, 'l', z.l)), '[]') from (
    select 'phone' f, q.n, 'كشف الخطباء: ' || coalesce(k.data->>'mosque', '') l from khatibs k, lateral (values (k.data->>'pri', k.data->>'pph', k.data->>'pid'), (k.data->>'bak', k.data->>'bph', k.data->>'bid')) q(n, p, c) where k.dept = p_dept and length(right(pa_digits(p_phone), 8)) = 8 and right(pa_digits(q.p), 8) = right(pa_digits(p_phone), 8) and btrim(coalesce(q.c, '')) <> p_civil and not private.name_close(q.n, p_name)
    union all select 'phone', x->>'name', 'قائمة المنسقين: ' || (x->>'comm') from refs r, jsonb_array_elements(r.data->'list') x where r.id = private.ref_id(p_dept, 'coords') and length(right(pa_digits(p_phone), 8)) = 8 and right(pa_digits(x->>'phone'), 8) = right(pa_digits(p_phone), 8) and not private.name_close(x->>'name', p_name)
    union all select 'phone', a.name, 'حساب البوابة: ' || a.comm from portal_accounts a where a.active and a.role <> 'القسم' and length(right(pa_digits(p_phone), 8)) = 8 and right(pa_digits(a.phone), 8) = right(pa_digits(p_phone), 8) and a.civil <> p_civil and not private.name_close(a.name, p_name)
    union all select 'civil', q.n, 'كشف الخطباء: ' || coalesce(k.data->>'mosque', '') from khatibs k, lateral (values (k.data->>'pri', k.data->>'pid'), (k.data->>'bak', k.data->>'bid')) q(n, c) where k.dept = p_dept and length(coalesce(p_newcivil, '')) = 12 and p_newcivil <> p_civil and btrim(q.c) = p_newcivil and not private.name_close(q.n, p_name)) z $function$
;
CREATE OR REPLACE FUNCTION private.signup_plan(g portal_signups, p_comm text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare c jsonb := private.signup_check(g); it jsonb := '[]'; cm text := coalesce(nullif(btrim(p_comm), ''), g.comm, g.comm_new); old text; clash jsonb := '[]'; pl jsonb; was text;
begin
  if g.kind = 'sheikh' then
    if exists (select 1 from khatibs k where k.dept = 'com_m' and g.civil in (btrim(k.data->>'pid'), btrim(k.data->>'bid'))) then it := private.person_plan('com_m', g.civil, jsonb_build_object('phone', g.phone));
    elsif c #>> '{f,civil,st}' = 'diff' and c #>> '{f,name,st}' in ('ok', 'latin') then old := c #>> '{f,civil,ours}'; it := private.person_plan('com_m', old, jsonb_build_object('civil', g.civil)); end if;
    clash := private.person_clash('com_m', coalesce(old, g.civil), coalesce(c->>'nm', g.name), g.phone, g.civil);
    if exists (select 1 from jsonb_array_elements(clash) x where x->>'f' = 'civil') then it := (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(it) x where x->>'f' <> 'civil'); end if;
    /* جالية عامة في كشفه والمعتمد منسق محدد من العائلة نفسها: يُنسب إليه مسجده الأساسي */
    select coalesce(jsonb_agg(jsonb_build_object('t', 'khatibs', 'id', k.id, 'k', 'comm', 'was', coalesce(k.data->>'comm', ''), 'now', cm, 'l', 'كشف الخطباء، أساسي: ' || coalesce(k.data->>'mosque', ''))), '[]'), max(k.data->>'comm') into pl, was from khatibs k
     where k.dept = 'com_m' and btrim(k.data->>'pid') = coalesce(old, g.civil) and coalesce(cm, '') <> '' and coalesce(k.data->>'comm', '') <> cm and private.signup_comm_ok(cm, k.data->>'comm') and not exists (select 1 from comms_n n where n.dept = k.dept and n.name = k.data->>'comm' and n.in_ref) and exists (select 1 from comms_n n where n.dept = k.dept and n.name = cm and n.in_ref);
    if jsonb_array_length(pl) > 0 then it := it || jsonb_build_array(jsonb_build_object('f', 'comm', 'l', 'الجالية', 'was', was, 'now', cm, 'places', pl)); end if;
  elsif g.kind = 'coord' and length(coalesce(g.civil, '')) = 12 and length(right(pa_digits(g.phone), 8)) = 8 then
    select civil into was from private.coord_civil z where z.dept = g.dept and z.comm = g.comm and z.phone = right(pa_digits(g.phone), 8);
    if was is distinct from g.civil then it := jsonb_build_array(jsonb_build_object('f', 'civil', 'l', 'الرقم المدني', 'was', coalesce(was, ''), 'now', g.civil, 'places', jsonb_build_array(jsonb_build_object('t', 'civil', 'id', g.comm, 'k', right(pa_digits(g.phone), 8), 'nm', g.name, 'was', coalesce(was, ''), 'now', g.civil, 'l', 'سجل المنسق الخاص، لا يظهر في البوابة')))); end if;
    clash := private.person_clash(g.dept, g.civil, g.name, g.phone, null);
  end if;
  return jsonb_build_object('items', it, 'clash', clash); end $function$
;
CREATE OR REPLACE FUNCTION private.team_plan(r requests)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare it jsonb := '[]'; clash jsonb := '[]'; m jsonb; x jsonb; n int; nw jsonb; ph text; cm text := r.data->>'comm'; rid text := private.ref_id(r.dept, 'coords'); ch text; w text; pl jsonb;
begin
  for m in select * from jsonb_array_elements(case when jsonb_typeof(r.data->'team') = 'array' then r.data->'team' else '[]' end) loop
    ph := right(pa_digits(m->>'phone'), 8); continue when length(btrim(coalesce(m->>'name', ''))) < 3; x := null;
    if length(ph) = 8 then select z into x from refs f, jsonb_array_elements(f.data->'list') z where f.id = rid and z->>'comm' = cm and right(pa_digits(z->>'phone'), 8) = ph limit 1; end if;
    if x is null then select count(*) into n from refs f, jsonb_array_elements(f.data->'list') z where f.id = rid and z->>'comm' = cm and private.name_close(z->>'name', m->>'name');
      if n = 1 then select z into x from refs f, jsonb_array_elements(f.data->'list') z where f.id = rid and z->>'comm' = cm and private.name_close(z->>'name', m->>'name'); elsif n > 1 then continue; end if; end if;
    clash := clash || private.person_clash(r.dept, '', m->>'name', ph, null);
    if x is null then continue when length(ph) < 8;
      nw := jsonb_strip_nulls(jsonb_build_object('comm', cm, 'name', btrim(m->>'name'), 'phone', ph, 'email', coalesce(nullif(btrim(coalesce(m->>'email', '')), ''), ''), 'role', coalesce(nullif(m->>'role', ''), 'نائب منسق'), 'status', 'نشط'));
      it := it || jsonb_build_array(jsonb_build_object('f', 'team', 'l', 'إضافة إلى الفريق', 'was', '', 'now', concat_ws('، ', nw->>'name', nw->>'role', ph), 'places', jsonb_build_array(jsonb_build_object('t', 'coords', 'id', cm, 'k', '*', 'was', null, 'now', nw, 'l', 'قائمة المنسقين: ' || cm)))); continue; end if;
    nw := x || jsonb_strip_nulls(jsonb_build_object('name', case when m->>'name' !~ '[A-Za-z]' or x->>'name' ~ '[A-Za-z]' then btrim(m->>'name') end, 'phone', case when length(ph) = 8 and ph <> right(pa_digits(x->>'phone'), 8) then ph end, 'email', nullif(btrim(coalesce(m->>'email', '')), ''), 'role', nullif(m->>'role', '')));
    continue when nw = x;
    select string_agg(l || ': ' || coalesce(nullif(x->>k, ''), 'بلا'), '، '), string_agg(l || ': ' || (nw->>k), '، ') into w, ch from (values ('name', 'الاسم'), ('phone', 'الهاتف'), ('email', 'البريد'), ('role', 'الصفة')) z(k, l) where x->>k is distinct from nw->>k;
    pl := jsonb_build_array(jsonb_build_object('t', 'coords', 'id', cm, 'k', '*', 'was', x, 'now', nw, 'l', 'قائمة المنسقين: ' || cm));
    if x->>'phone' is distinct from nw->>'phone' and length(right(pa_digits(x->>'phone'), 8)) = 8 then select pl || coalesce(jsonb_agg(jsonb_build_object('t', 'account', 'id', a.id, 'k', 'phone', 'was', a.phone, 'now', nw->>'phone', 'l', 'حساب البوابة: ' || a.name)), '[]') into pl from portal_accounts a where a.active and a.dept = r.dept and a.comm = cm and a.role in ('منسق', 'نائب') and right(pa_digits(a.phone), 8) = right(pa_digits(x->>'phone'), 8); end if;
    it := it || jsonb_build_array(jsonb_build_object('f', 'team', 'l', x->>'name', 'was', w, 'now', ch, 'places', pl));
  end loop; return jsonb_build_object('items', it, 'clash', clash); end $function$
;
CREATE OR REPLACE FUNCTION private.req_team_apply()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin if new.status is not distinct from old.status or new.status <> 'معتمد' or new.data->>'kind' is distinct from 'تحديث بيانات' then return null; end if;
  perform private.changes_run(new.dept, 'request', new.id::text, new.data->>'coord', private.team_plan(new)->'items'); return null; end $function$
;
CREATE OR REPLACE FUNCTION public.approval_preview(p_kind text, p_id uuid, p_comm text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare g portal_signups; r requests; q portal_profile_requests; a portal_accounts; n jsonb;
begin
  if coalesce(my_role(), '') not in ('admin', 'editor') then raise exception 'غير مصرح' using errcode = '42501'; end if;
  if p_kind = 'signup' then select * into g from portal_signups where id = p_id; if not found or not dept_ok(g.dept) then raise exception 'الطلب غير موجود'; end if; return private.signup_plan(g, p_comm); end if;
  if p_kind = 'request' then select * into r from requests where id = p_id; if not found or not dept_ok(r.dept) then raise exception 'الطلب غير موجود'; end if; return private.team_plan(r); end if;
  if p_kind = 'profile' then select * into q from portal_profile_requests where id = p_id; if not found or not dept_ok('com_m') then raise exception 'الطلب غير موجود'; end if; select * into a from portal_accounts where id = q.account_id; n := q.new_data - 'iban';
    return jsonb_build_object('items', private.person_plan('com_m', a.civil, n), 'clash', private.person_clash('com_m', a.civil, coalesce(n->>'name', a.name), n->>'phone', n->>'civil')); end if;
  raise exception 'نوع غير معروف'; end $function$
;
CREATE OR REPLACE FUNCTION public.approval_undo(p_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare c approval_changes; i jsonb; p jsonb; skip jsonb := '[]'; n int := 0;
begin
  if coalesce(my_role(), '') not in ('admin', 'editor') then raise exception 'غير مصرح' using errcode = '42501'; end if;
  select * into c from approval_changes where id = p_id for update; if not found or not dept_ok(c.dept) then raise exception 'السجل غير موجود' using errcode = 'P0002'; end if;
  if c.undone_at is not null then raise exception 'تم التراجع عنه من قبل' using errcode = '22023'; end if;
  for i in select * from jsonb_array_elements(c.items) loop for p in select * from jsonb_array_elements(i->'places') loop if private.place_put(c.dept, p, true) then n := n + 1; else skip := skip || jsonb_build_array(p->>'l'); end if; end loop; end loop;
  update approval_changes set undone_at = now(), undone_by = auth.uid(), undo_note = skip where id = p_id; return jsonb_build_object('ok', true, 'n', n, 'skip', skip); end $function$
;

drop trigger if exists t_req_team on public.requests;
create trigger t_req_team after update of status on public.requests for each row execute function private.req_team_apply();

revoke all on function private.name_tok(text) from public, anon, authenticated;
revoke all on function private.name_close(text, text) from public, anon, authenticated;
revoke all on function private.signup_check(portal_signups) from public, anon, authenticated;
revoke all on function private.signup_tries(portal_signups) from public, anon, authenticated;
revoke all on function private.place_put(text, jsonb, boolean) from public, anon, authenticated;
revoke all on function private.changes_run(text, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function private.person_plan(text, text, jsonb) from public, anon, authenticated;
revoke all on function private.person_clash(text, text, text, text, text) from public, anon, authenticated;
revoke all on function private.signup_plan(portal_signups, text) from public, anon, authenticated;
revoke all on function private.team_plan(requests) from public, anon, authenticated;
revoke all on function private.req_team_apply() from public, anon, authenticated;
revoke all on function public.pa_lect_match(text, text) from public, anon, authenticated;
revoke all on function public.staff_portal_signups() from public, anon; grant execute on function public.staff_portal_signups() to authenticated;
revoke all on function public.approval_preview(text, uuid, text) from public, anon; grant execute on function public.approval_preview(text, uuid, text) to authenticated;
revoke all on function public.approval_undo(bigint) from public, anon; grant execute on function public.approval_undo(bigint) to authenticated;
revoke all on function public.staff_portal_decide(uuid, boolean, text, text) from public, anon; grant execute on function public.staff_portal_decide(uuid, boolean, text, text) to authenticated;
revoke all on function public.staff_profile_decide(uuid, boolean, text) from public, anon; grant execute on function public.staff_profile_decide(uuid, boolean, text) to authenticated;

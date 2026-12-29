-- v825b (أمر يوسف 29/12/2026: «اضف في القائمة الجانبية ايقونة فيها حسابات جميع المنسقين ونوابهم والخطباء … وتعديلها وحط صلاحيات واسعة للموظفين فيها»)
-- الموظف المحرر أو المدير في القسم: يرى كل الحسابات (الموقوف منها أيضًا)، ويعدّل الاسم والهاتف والرقم المدني والصفة والجالية، ويوقف ويعيد التفعيل.
-- نشر الاسم والهاتف والرقم المدني إلى كشف الخطباء وقائمة المنسقين يبقى لمشغّل pa_person_sync نفسه. الرمز السري عبر staff_portal_set_pin.
-- شخص واحد: كلمتان مشتركتان على الأقل أو الاسم كله. (name_close يكتفي بالاسم الأول، وهو قليل حيث يتعلق الأمر بسجل الآيبان)
create or replace function private.name_same(a text, b text) returns boolean language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select private.name_key(a) = private.name_key(b) or (select count(distinct x) from unnest(private.name_key(a)) x where length(x) > 1 and x = any (private.name_key(b))) >= 2 $$;

create or replace function public.staff_accounts() returns jsonb
language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
declare d text := public.cur_dept();
begin
  if public.my_role() is null or not public.dept_ok(d) then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'comm', a.comm, 'name', a.name, 'role', a.role, 'phone', a.phone,
      'civil', case when a.civil ~ '^[0-9]{12}$' then '••••' || right(a.civil, 4) else '' end, 'ready', a.pin_hash is not null, 'active', a.active, 'last', a.last_login, 'at', a.created_at,
      'by', (select b.name from public.portal_accounts b where b.id = a.added_by), 'stop', public.pa_blocked(a.phone), 'mosques', k.m) order by a.name), '[]')
    from public.portal_accounts a left join lateral (select jsonb_agg(distinct x.data->>'mosque') m from public.khatibs x
      where x.dept = a.dept and a.civil ~ '^[0-9]{12}$' and a.civil in (btrim(x.data->>'pid'), btrim(x.data->>'bid')) and coalesce(x.data->>'mosque', '') <> '') k on true
    where a.dept = d and a.role in ('منسق', 'نائب', 'شيخ', 'مسجّل'));
end $$;

-- الرقم المدني كاملًا عند فتح حساب واحد فقط، ويُسجَّل من فتحه
create or replace function public.staff_account_get(p_id uuid) returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare a public.portal_accounts; me uuid := auth.uid();
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then raise exception 'غير مصرح' using errcode = '42501'; end if;
  select * into a from public.portal_accounts where id = p_id and dept = public.cur_dept() and public.dept_ok(dept) and role in ('منسق', 'نائب', 'شيخ', 'مسجّل');
  if not found then raise exception 'الحساب غير موجود'; end if;
  if not exists (select 1 from public.sensitive_audit s where s.tbl = 'portal_accounts' and s.row_key = a.id::text and s.op = 'read' and s.actor = me and s.at > now() - interval '1 day') then
    insert into public.sensitive_audit(actor, tbl, row_key, op) values (me, 'portal_accounts', a.id::text, 'read'); end if;
  return jsonb_build_object('id', a.id, 'name', coalesce(a.name, ''), 'phone', coalesce(a.phone, ''), 'civil', case when a.civil ~ '^[0-9]{12}$' then a.civil else '' end, 'role', a.role, 'comm', a.comm, 'active', a.active);
end $$;

-- p = {"حقل": {"was": …, "now": …}}: لا يُكتب فوق تعديل سبقه موظف آخر
create or replace function public.staff_account_save(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare a public.portal_accounts; n jsonb := '{}'; k text; v jsonb; w text; cur text; m text; o text; L text[] := '{}'; rec boolean;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then raise exception 'غير مصرح' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' or p - '{name,phone,civil,role,comm,active}'::text[] <> '{}' then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
  select * into a from public.portal_accounts where id = p_id and dept = public.cur_dept() and public.dept_ok(dept) and role in ('منسق', 'نائب', 'شيخ', 'مسجّل') for update;
  if not found then raise exception 'الحساب غير موجود'; end if;
  rec := a.role = 'مسجّل';
  for k, v in select * from jsonb_each(p) loop
    if jsonb_typeof(v) is distinct from 'object' or not v ? 'was' or not v ? 'now' then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
    cur := case when k = 'civil' and coalesce(a.civil, '') !~ '^[0-9]{12}$' then '' else coalesce(to_jsonb(a)->>k, '') end;   /* كما أعادته staff_account_get */
    if coalesce(v->>'was', '') is distinct from cur then raise exception 'تغيّر الحساب قبل حفظك، افتحه من جديد'; end if;
    w := btrim(regexp_replace(coalesce(v->>'now', ''), '\s+', ' ', 'g')); if k in ('phone', 'civil') then w := public.pa_digits(w); end if;
    if w is distinct from cur then n := n || jsonb_build_object(k, w); end if;
  end loop;
  if n = '{}' then return jsonb_build_object('ok', true, 'same', true); end if;
  m := public.pa_profile_check(n, false); if m is not null then raise exception '%', m; end if;
  if rec and n ?| '{civil,role}' then raise exception 'حساب التسجيل يدخل بهاتفه، ولا تتغير صفته'; end if;
  if n ? 'role' and not n->>'role' in ('منسق', 'نائب', 'شيخ') then raise exception 'الصفة غير معروفة'; end if;
  if n ? 'active' and not n->>'active' in ('true', 'false') then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
  if n ? 'comm' and not exists (select 1 from public.coord_links l where l.comm = n->>'comm' and l.active and l.dept = a.dept) then raise exception 'الجالية غير موجودة'; end if;
  if n ? 'civil' then
    select case when x.dept = a.dept then ': ' || x.name else '' end into o from public.portal_accounts x where x.civil = n->>'civil' and x.id <> a.id limit 1;
    if found then raise exception 'الرقم المدني مسجّل لحساب آخر%', o; end if; end if;
  /* المشغّل pa_person_sync ينشر الاسم والهاتف والرقم لكل ما يحمل الرقم المدني نفسه، ومنه سجل الآيبان:
     لا يُنشر إلى قسم آخر، ولا يُربط صاحب الحساب برقم مسجّل في الكشف أو الآيبان باسم شخص آخر */
  if n ?| '{name,phone,civil}' and not rec then
    if exists (select 1 from public.portal_accounts x where x.civil = a.civil and x.id <> a.id and (x.dept is distinct from a.dept or x.role = 'القسم')) then raise exception 'لصاحب الحساب حساب في قسم آخر، ولا تُعدَّل بياناته من هنا'; end if;
    if n ?| '{name,civil}' then
      select z.nm into o from (select k.data->>'pri' nm, btrim(k.data->>'pid') c from public.khatibs k union all select k.data->>'bak', btrim(k.data->>'bid') from public.khatibs k union all select b.name, b.cid from public.khatib_bank b) z
       where z.c in (a.civil, n->>'civil') and coalesce(btrim(z.nm), '') <> '' and not private.name_same(z.nm, coalesce(n->>'name', a.name)) limit 1;
      if found then raise exception 'هذا الرقم المدني مسجّل في كشف الخطباء أو الآيبان باسم «%». راجع الكشف أولًا', o; end if; end if; end if;
  if n ? 'comm' and exists (select 1 from public.portal_accounts x where x.civil = a.civil and x.comm = n->>'comm' and x.id <> a.id) then raise exception 'لصاحب الحساب حساب آخر في هذه الجالية'; end if;
  if (n->>'active')::boolean and public.pa_blocked(coalesce(n->>'phone', a.phone)) then raise exception 'هذا المنسق موقوف؛ فعّله في صفحة المنسقين أولًا'; end if;
  update public.portal_accounts set name = coalesce(n->>'name', name), phone = coalesce(n->>'phone', phone), civil = coalesce(n->>'civil', civil), role = coalesce(n->>'role', role),
    comm = coalesce(n->>'comm', comm), active = coalesce((n->>'active')::boolean, active), fails = case when (n->>'active')::boolean then 0 else fails end where id = a.id;
  /* ما يغيّر الدخول أو ما يراه الحساب يُنهي جلساته */
  if n ?| '{civil,role,comm,active}' or rec and n ? 'phone' then update public.portal_sessions set expires = now() where expires > now() and account_id in (select x.id from public.portal_accounts x where x.id = a.id or n ? 'civil' and x.civil = n->>'civil'); end if;
  for k in select jsonb_object_keys(n) loop L := L || case k when 'active' then case when (n->>k)::boolean then 'إعادة التفعيل' else 'إيقاف الحساب' end when 'civil' then 'الرقم المدني (آخره ' || right(n->>k, 4) || ')'
    else (case k when 'name' then 'الاسم' when 'phone' then 'الهاتف' when 'role' then 'الصفة' else 'الجالية' end) || ': ' || coalesce(nullif(to_jsonb(a)->>k, ''), 'فارغ') || ' ← ' || (n->>k) end; end loop;
  insert into public.audit(user_id, tbl, row_id, action, summary, dept) values (auth.uid(), 'portal_accounts', a.id::text, 'UPDATE', left('حساب البوابة ' || coalesce(a.name, '') || '، ' || array_to_string(L, '، '), 500), a.dept);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.staff_accounts(), public.staff_account_get(uuid), public.staff_account_save(uuid, jsonb) from public, anon;
grant execute on function public.staff_accounts(), public.staff_account_get(uuid), public.staff_account_save(uuid, jsonb) to authenticated, service_role;

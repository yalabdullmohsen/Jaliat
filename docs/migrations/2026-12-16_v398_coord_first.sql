-- v398 (قرارات يوسف 16/12/2026):
-- 1) المنسق أولًا ثم خطباؤه: مسجد خطبة مسجّل على جالية عامة، وخطيبه الأساسي مسجّل في البوابة تحت منسق واحد ← يُنسب لذلك المنسق. تحت أكثر من منسق أو بلا حساب: يقرره أي موظف.
-- 2) الخطيب لا يخطب في غير مسجده: من هو أساسي في مسجد لا يُسجَّل بديلًا ولا مؤقتًا ولا احتياطًا في غيره من 16/12/2026. ما قبله لا يُمس.
-- 3) المنسق الموقوف لا يسجّل ولا يدخل البوابة (كان المستثنى «سابق» وحده).

-- ---------- 2) الخطيب ومسجده ----------
create or replace function private.kh_elsewhere(p_dept text, p_pid text, p_kh text) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select string_agg(x.data->>'mosque', '، ') from public.khatibs x
   where btrim(coalesce(p_pid, '')) ~ '^\d{12}$' and x.dept = p_dept and btrim(coalesce(x.data->>'pid', '')) = btrim(p_pid) and x.id <> p_kh
     and not exists (select 1 from public.khatibs o where o.id = p_kh and btrim(coalesce(o.data->>'pid', '')) = btrim(p_pid)) $f$;
revoke all on function private.kh_elsewhere(text, text, text) from public, anon, authenticated;

create or replace function private.kh_own_mosque() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end; pid text; d date; w text; k text;
begin
  k := case tg_table_name when 'sermons' then 'pid' when 'khatib_swaps' then 'sub_cid' else 'cid' end;
  pid := n->>k; d := coalesce(n->>'d_to', n->>'fri')::date;
  if d < date '2026-12-16' or n->>'who' in ('pri', 'none') then return new; end if;
  if o is not null and (o->>k, o->>'kh_id', o->>'who', o->>'fri', o->>'d_to') is not distinct from (n->>k, n->>'kh_id', n->>'who', n->>'fri', n->>'d_to') then return new; end if;
  w := private.kh_elsewhere(n->>'dept', pid, n->>'kh_id');
  if w is not null then raise exception 'الخطيب لا يخطب في غير مسجده: هو الخطيب الأساسي في مسجد %', w using errcode = '22023'; end if;
  return new; end $f$;
revoke all on function private.kh_own_mosque() from public, anon, authenticated;
create trigger kh_own_mosque before insert or update on public.sermons for each row execute function private.kh_own_mosque();
create trigger kh_own_mosque before insert or update on public.khatib_swaps for each row execute function private.kh_own_mosque();
create trigger kh_own_mosque before insert or update on public.khatib_temp for each row execute function private.kh_own_mosque();

-- المطابقة قبل الاعتماد: لا استثناء لمن رُتِّب بديل في مسجده
select private.fn_patch('private.subst_match(public.requests)'::regprocedure, $a$ and btrim(coalesce(x.data->>'pid', '')) = c and not exists (select 1 from public.khatib_swaps s where s.kh_id = x.id and s.fri = z);$a$, $a$ and btrim(coalesce(x.data->>'pid', '')) = c;$a$);
select private.fn_patch('private.subst_match(public.requests)'::regprocedure, $a$'البديل خطيب أساسي في مسجد آخر في الجمع نفسها: '$a$, $a$'الخطيب لا يخطب في غير مسجده، والبديل خطيب أساسي في: '$a$);
-- التسجيل الآلي كل ساعة يتخطى المخالف ولا يتوقف
select private.fn_patch('public.subst_sermons_sync()'::regprocedure, $a$ continue when c is null;$a$, $a$ continue when c is null or (s.fri >= date '2026-12-16' and private.kh_elsewhere(s.dept, c, s.kh_id) is not null);$a$);
select private.fn_patch('public.sermon_confirm(text)'::regprocedure, $a$  select count(*) into dup from sermons s$a$, $a$  if l.who <> 'pri' and private.kh_elsewhere(k.dept, pid, l.kh_id) is not null then return jsonb_build_object('ok', false, 'msg', 'أنت الخطيب الأساسي في مسجد آخر، راجع القسم'); end if;
  select count(*) into dup from sermons s$a$);

-- ---------- 3) المنسق الموقوف ----------
create or replace function public.pa_blocked(p_phone text) returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with c as (select x->>'status' st from public.refs r, jsonb_array_elements(r.data->'list') x where r.id ~ '(^|:)coords$' and length(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 8)) = 8
              and right(regexp_replace(coalesce(x->>'phone', ''), '\D', '', 'g'), 8) = right(regexp_replace(p_phone, '\D', '', 'g'), 8))
  select coalesce(bool_or(st = 'موقوف') and not bool_or(coalesce(st, '') not in ('موقوف', 'سابق')), false) from c $f$;
revoke all on function public.pa_blocked(text) from public, anon, authenticated;  -- في public لأن jl_portal بلا صلاحية على private
grant execute on function public.pa_blocked(text) to jl_portal;

select private.fn_patch('public.jlm_portal_coord_names()'::regprocedure, $a$<> 'سابق'$a$, $a$not in ('سابق', 'موقوف')$a$);
select private.fn_patch('public.portal_login(text)'::regprocedure, $a$<> 'سابق'$a$, $a$not in ('سابق', 'موقوف')$a$);
select private.fn_patch('public.jlp_portal_coord_signup(jsonb)'::regprocedure, $a$<> 'سابق'$a$, $a$not in ('سابق', 'موقوف')$a$);
select private.fn_patch('public.jlp_portal_self_signup(jsonb)'::regprocedure, $a$<> 'سابق'$a$, $a$not in ('سابق', 'موقوف')$a$);
select private.fn_patch('public.portal_auto_decide(uuid)'::regprocedure, $a$<> 'سابق'$a$, $a$not in ('سابق', 'موقوف')$a$);
select private.fn_patch('public.jlp_portal_coord_signup(jsonb)'::regprocedure, $a$'msg', 'اكتب رقم الهاتف كاملاً'); end if;$a$, $a$'msg', 'اكتب رقم الهاتف كاملاً'); end if;
  if public.pa_blocked(ph) then return jsonb_build_object('ok', false, 'msg', 'أوقف القسم هذا الحساب، تواصل معه للاستفسار'); end if;$a$);
select private.fn_patch('public.jlp_portal_self_signup(jsonb)'::regprocedure, $a$  if length(pin) < 4 or length(pin) > 8$a$, $a$  if public.pa_blocked(ph) then return jsonb_build_object('ok',false,'msg','أوقف القسم هذا الحساب، تواصل معه للاستفسار'); end if;
  if length(pin) < 4 or length(pin) > 8$a$);
select private.fn_patch('public.portal_rec_join(jsonb)'::regprocedure, $a$'اكتب رقم الهاتف كاملًا'); end if;$a$, $a$'اكتب رقم الهاتف كاملًا'); end if;
  if public.pa_blocked(ph) then return jsonb_build_object('ok', false, 'msg', 'أوقف القسم هذا الحساب، تواصل معه للاستفسار'); end if;$a$);
select private.fn_patch('public.jlp_portal_signin(text,text)'::regprocedure, $a$  for a in select * from portal_accounts where civil = c and active and pin_hash is not null loop$a$, $a$  if exists (select 1 from portal_accounts where civil = c and active and public.pa_blocked(phone)) then return jsonb_build_object('ok',false,'msg','أوقف القسم هذا الحساب، تواصل معه للاستفسار'); end if;
  for a in select * from portal_accounts where civil = c and active and pin_hash is not null loop$a$);
select private.fn_patch('public.pa_acc(text,boolean)'::regprocedure, $a$  if a.role = 'شيخ' and not p_sheikh$a$, $a$  if a.role <> 'القسم' and public.pa_blocked(a.phone) then raise exception 'أوقف القسم هذا الحساب، تواصل معه للاستفسار'; end if;
  if a.role = 'شيخ' and not p_sheikh$a$);
-- جالية كل منسقيها موقوفون لا تظهر في قائمة التسجيل
select private.fn_patch('public.jlp_portal_comms()'::regprocedure, $a$from coord_links where active)$a$, $a$from coord_links l where active and not exists (select 1 from refs r where r.id ~ '(^|:)coords$' and exists (select 1 from jsonb_array_elements(r.data->'list') c where c->>'comm' = l.comm and c->>'status' = 'موقوف') and not exists (select 1 from jsonb_array_elements(r.data->'list') c where c->>'comm' = l.comm and coalesce(c->>'status', '') not in ('موقوف', 'سابق'))))$a$);
-- حاجز أخير: لا حساب ولا طلب جديد برقم موقوف من أي طريق
create or replace function private.coord_block_new() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin if public.pa_blocked(new.phone) then raise exception 'هذا المنسق موقوف؛ فعّله في صفحة المنسقين أولًا' using errcode = '42501'; end if; return new; end $f$;
revoke all on function private.coord_block_new() from public, anon, authenticated;
create trigger coord_block_new before insert on public.portal_signups for each row execute function private.coord_block_new();
create trigger coord_block_new before insert on public.portal_accounts for each row when (new.role <> 'القسم') execute function private.coord_block_new();

-- ---------- 1) المنسق ثم خطباؤه ----------
create or replace function private.kh_coord(p_pid text, p_dept text) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select case when count(distinct a.comm) = 1 then min(a.comm) end from public.portal_accounts a
   where btrim(coalesce(p_pid, '')) ~ '^\d{12}$' and a.civil = btrim(p_pid) and a.active and a.dept = p_dept and a.role in ('منسق', 'نائب', 'شيخ')
     and exists (select 1 from public.comms_n c where c.dept = a.dept and c.name = a.comm and c.in_ref) $f$;
create or replace function private.kh_adopt(p_pid text default null) returns integer language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int;
begin
  perform set_config('enjaz.bulk', '1', true);
  update public.khatibs k set data = jsonb_set(k.data, '{comm}', to_jsonb(private.kh_coord(k.data->>'pid', k.dept)))
   where (p_pid is null or btrim(k.data->>'pid') = p_pid) and not exists (select 1 from public.comms_n c where c.dept = k.dept and c.name = k.data->>'comm' and c.in_ref)
     and private.kh_coord(k.data->>'pid', k.dept) is not null;
  get diagnostics n = row_count; perform set_config('enjaz.bulk', '', true); return n; end $f$;
create or replace function private.kh_adopt_trg() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if new.active and new.role in ('منسق', 'نائب', 'شيخ') then perform private.kh_adopt(new.civil); end if; return null;
exception when others then raise warning 'kh_adopt: %', sqlerrm; return null; end $f$;
revoke all on function private.kh_coord(text, text), private.kh_adopt(text), private.kh_adopt_trg() from public, anon, authenticated;
create trigger kh_adopt after insert or update of comm, active, civil, role on public.portal_accounts for each row execute function private.kh_adopt_trg();

-- اقتراح المنسق للموظف لما بقي: من حساب الاحتياطي، أو من حساب المحاضر باسمه. عرض فقط، والاعتماد بضغطة أي موظف في القسم.
create or replace function public.coord_suggest() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare d text := public.cur_dept();
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or not public.dept_ok(d) then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return (with ok as (select name from public.comms_n where dept = d and in_ref),
    k as (select id, data from public.khatibs where dept = d and not exists (select 1 from ok where ok.name = data->>'comm')),
    e as (select id, data from public.acts where dept = d and not exists (select 1 from ok where ok.name = data->>'comm')),
    ac as (select distinct public.norm_ar(a.name) nm, a.civil, a.comm from public.portal_accounts a join ok on ok.name = a.comm where a.active and a.dept = d and a.role in ('منسق', 'نائب', 'شيخ')),
    s as (select 'k:' || k.id key, ac.comm, case when ac.civil = btrim(k.data->>'pid') then 'الخطيب الأساسي مسجل تحته' else 'الاحتياطي مسجل تحته' end why from k join ac on length(ac.civil) = 12 and ac.civil in (btrim(k.data->>'pid'), btrim(k.data->>'bid'))
      union select 'a:' || e.id, ac.comm, 'المحاضر مسجل تحته' from e join ac on ac.nm <> '' and ac.nm in (select public.norm_ar(btrim(x)) from regexp_split_to_table(coalesce(e.data->>'lect', ''), '/|،') x)
      union select 'a:' || e.id, kk.data->>'comm', 'المحاضر خطيب تابع له' from e join public.khatibs kk on kk.dept = d and exists (select 1 from ok where ok.name = kk.data->>'comm')
        and public.norm_ar(kk.data->>'pri') in (select public.norm_ar(btrim(x)) from regexp_split_to_table(coalesce(e.data->>'lect', ''), '/|،') x))
    select coalesce(jsonb_object_agg(key, l), '{}') from (select key, jsonb_agg(jsonb_build_object('comm', comm, 'why', why) order by comm) l from (select key, comm, min(why) why from s group by 1, 2) z group by key) q); end $f$;
revoke all on function public.coord_suggest() from public, anon; grant execute on function public.coord_suggest() to authenticated;

-- التطبيق الأول، ومعه نسخة سابقة
insert into private.backup_fix_20261216 (tbl, id, row_data) select 'khatibs', k.id, to_jsonb(k) from public.khatibs k
 where not exists (select 1 from public.comms_n c where c.dept = k.dept and c.name = k.data->>'comm' and c.in_ref) and private.kh_coord(k.data->>'pid', k.dept) is not null;
select private.kh_adopt();

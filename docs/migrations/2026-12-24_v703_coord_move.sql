-- v703: «يقترح النظام نقل الدروس عند تغيّر المنسق، ويعتمده الموظف». لا يُنقل شيء وحده.
-- ١) تغيّر منسق المسجد (سجل الخطباء أو الجالية الرئيسية) يُسجَّل في link_changes بما كان وما صار
-- ٢) coord_move_list: دروس المسجد السارية التي بقيت باسم المنسق السابق   ٣) coord_move_decide: نقل أو إبقاء بقرار موظف، والتصريح الساري يتبع النشاط (act_link_sync)
create or replace function private.mosque_coord_log() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare o text; n text; sid text; m text := new.mosque_id;
begin
  /* تسمية الجالية نفسها تنتقل من ref_source_sync، والربط الآلي من kh_adopt: ليسا تغيّر منسق */
  if coalesce(current_setting('enjaz.bulk', true), '') = '1' or old.mosque_id is distinct from new.mosque_id or m is null then return null; end if;
  if tg_table_name = 'khatibs' then o := to_jsonb(old)->'data'->>'comm'; n := to_jsonb(new)->'data'->>'comm'; sid := to_jsonb(new)->>'id';
  else o := to_jsonb(old)->>'comm'; n := to_jsonb(new)->>'comm'; sid := m; end if;
  if coalesce(btrim(o), '') = '' or coalesce(btrim(n), '') = '' or o = n then return null; end if;
  insert into public.link_changes(dept, src, src_id, why, tbl, row_id, label, before, after)
    values (new.dept, tg_table_name, sid, 'تغيّر منسق المسجد', 'mosques', m, (select x.name from public.mosques_n x where x.dept = new.dept and x.id = m), jsonb_build_object('comm', o), jsonb_build_object('comm', n));
  return null; end $$;
revoke all on function private.mosque_coord_log() from public, anon, authenticated;
drop trigger if exists t_kh_coord_log on public.khatibs;
create trigger t_kh_coord_log after update of data on public.khatibs for each row execute function private.mosque_coord_log();
drop trigger if exists t_mcp_coord_log on private.mosque_comm_primary;
create trigger t_mcp_coord_log after update of comm on private.mosque_comm_primary for each row execute function private.mosque_coord_log();

create or replace function private.coord_moves(d text) returns table(act_id text, from_comm text, to_comm text, mosque text, at timestamptz) language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  with cur as (select 'khatibs' src, k.id sid, k.mosque_id m, k.data->>'comm' c from khatibs k where k.dept = d and k.mosque_id is not null
               union all select 'mosque_comm_primary', p.mosque_id, p.mosque_id, p.comm from private.mosque_comm_primary p where p.dept = d and p.comm is not null),
       lg as (select l.src, l.src_id, l.row_id m, l.before->>'comm' o, max(l.id) id, max(l.at) at from link_changes l where l.dept = d and l.tbl = 'mosques' and l.why = 'تغيّر منسق المسجد' group by 1, 2, 3, 4)
  select a.id, lg.o, cur.c, max(coalesce(n.name, '')), max(lg.at)
    from lg join cur on cur.src = lg.src and cur.sid = lg.src_id and cur.m = lg.m and cur.c <> lg.o
    join acts a on a.dept = d and a.data->>'mosque' = lg.m and a.data->>'comm' = lg.o
    left join mosques_n n on n.dept = d and n.id = lg.m
   where coalesce(a.data->>'status', '') not in ('ملغى', 'مكتمل')
     /* الدرس المنتهي لا يُنقل: السجل يبقى لمن أقامه */
     and coalesce(greatest(least(private.iso_date(a.data->>'end'), private.doc_end(d, a.data->>'doc')), private.iso_date(a.data#>>'{ext,until}')), 'infinity') >= (now() at time zone 'Asia/Kuwait')::date
     /* السابق ما زال منسقًا في المسجد نفسه من سجل خطيب آخر: لا اقتراح */
     and not exists (select 1 from khatibs k where k.dept = d and k.mosque_id = lg.m and k.data->>'comm' = lg.o)
     /* الجديد معتمد في السجل، ومنسقه غير موقوف */
     and exists (select 1 from comms_n c where c.dept = d and c.name = cur.c and c.in_ref)
     and not (exists (select 1 from refs r, jsonb_array_elements(r.data->'list') x where r.id = private.ref_id(d, 'coords') and x->>'comm' = cur.c)
              and not exists (select 1 from refs r, jsonb_array_elements(r.data->'list') x where r.id = private.ref_id(d, 'coords') and x->>'comm' = cur.c and coalesce(x->>'status', '') not in ('موقوف', 'سابق')))
     /* قرار «يبقى كما هو» يسري حتى يتغيّر المنسق مرة أخرى */
     and not exists (select 1 from link_changes k where k.dept = d and k.src = 'coord_keep' and k.tbl = 'acts' and k.row_id = a.id and k.src_id = cur.c and k.id > lg.id)
   group by a.id, lg.o, cur.c $$;
revoke all on function private.coord_moves(text) from public, anon, authenticated;

create or replace function public.coord_move_list() returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
declare d text := public.cur_dept();
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or not coalesce(public.dept_ok(d), false) then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', act_id, 'from', from_comm, 'to', to_comm, 'mosque', mosque, 'at', at) order by mosque, act_id, to_comm), '[]') from private.coord_moves(d)); end $$;
revoke all on function public.coord_move_list() from public, anon; grant execute on function public.coord_move_list() to authenticated;

create or replace function public.coord_move_decide(p_act text, p_from text, p_to text, p_ok boolean) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare d text := public.cur_dept(); a public.acts;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or not coalesce(public.dept_ok(d), false) or not coalesce(public.perm_area_can('acts', 'edit'), false) then raise exception 'غير مصرح' using errcode = '42501'; end if;
  if p_ok is null then raise exception 'اختر النقل أو الإبقاء' using errcode = '22023'; end if;
  select * into a from public.acts where id = p_act and dept = d for update;
  if a.id is null or not exists (select 1 from private.coord_moves(d) m where m.act_id = p_act and m.from_comm = p_from and m.to_comm = p_to) then
    raise exception 'تغيّر الدرس أو منسق المسجد بعد فتح الصفحة، فحدّثها' using errcode = '40001'; end if;
  if p_ok then update public.acts set data = data || jsonb_build_object('comm', p_to) where id = p_act returning * into a; end if;
  insert into public.link_changes(dept, src, src_id, why, tbl, row_id, label, before, after)
    values (d, case when p_ok then 'coord_move' else 'coord_keep' end, p_to, case when p_ok then 'نُقل لتغيّر منسق المسجد' else 'بقي مع منسقه رغم تغيّر منسق المسجد' end, 'acts', p_act, a.data->>'n',
            case when p_ok then jsonb_build_object('comm', p_from) else '{}' end, case when p_ok then jsonb_build_object('comm', p_to) else '{}' end);
  return a.data; end $$;
revoke all on function public.coord_move_decide(text, text, text, boolean) from public, anon; grant execute on function public.coord_move_decide(text, text, text, boolean) to authenticated;

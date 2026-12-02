-- JL-WOMEN: قسم «التعريف بالإسلام للنساء» (daw_w) نسخة وظيفية من قسم الجاليات (com_m) ببيانات منفصلة.
-- آمنة: لا حذف لأي صف أو جدول أو سياسة. كل الصفوف الحالية تبقى لقسم الرجال (dept = 'com_m').
-- القسم الحالي للمستخدم: cur_dept() = قسمه إن كان com_m أو daw_w، وإلا اختياره في المبدّل (view_dept)، وإلا com_m.

alter table public.profiles add column if not exists view_dept text;

create or replace function public.jl_secs() returns text[] language sql immutable as $$ select array['com_m','daw_w'] $$;

create or replace function public.cur_dept() returns text
language sql stable security definer set search_path to 'public' as $f$
  select case when p.dept = any(public.jl_secs()) then p.dept
              when p.view_dept = any(public.jl_secs()) and public.dept_ok(p.view_dept) then p.view_dept
              else 'com_m' end
  from (select 1) z left join public.profiles p on p.id = auth.uid() and p.active
$f$;

-- المبدّل: للمدير العام ومن يرى القسمين فقط
create or replace function public.set_view_dept(p text) returns text
language plpgsql security definer set search_path to 'public' as $f$
begin
  if public.my_role() is null then raise exception 'staff only'; end if;
  if not (p = any(public.jl_secs())) or not public.dept_ok(p) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.profiles set view_dept = p where id = auth.uid();
  return public.cur_dept();
end $f$;
revoke all on function public.set_view_dept(text) from public, anon;
grant execute on function public.set_view_dept(text) to authenticated;
revoke all on function public.cur_dept() from public, anon;
grant execute on function public.cur_dept() to authenticated;

-- عمود القسم على كل جداول الجاليات: القيمة الحالية com_m (بلا إعادة كتابة للجدول)، والجديد بحسب القسم الحالي.
-- السياسة المقيِّدة نفسها تُعدَّل (لا تُحذف): القسم الحالي فقط، وضمن صلاحية المستخدم (dept_ok).
do $do$ declare t text; pn text; begin
  for t, pn in select tablename, policyname from pg_policies where schemaname = 'public'
      and policyname in ('dept_com_m', 'ks: dept', 'kr: dept') and permissive = 'RESTRICTIVE' and qual = 'dept_ok(''com_m''::text)' loop
    execute format('alter table public.%I add column if not exists dept text not null default ''com_m''', t);
    execute format('alter table public.%I alter column dept set default public.cur_dept()', t);
    execute format('create index if not exists %I on public.%I (dept)', t || '_dept_idx', t);
    execute format('alter policy %I on public.%I using (dept = (select public.cur_dept()) and public.dept_ok(dept)) with check (dept = (select public.cur_dept()) and public.dept_ok(dept))', pn, t);
    execute format('alter policy %I on public.%I rename to dept_jl', pn, t);
  end loop;
end $do$;

alter table public.portal_profile_requests add column if not exists dept text not null default 'com_m';
alter table public.portal_profile_requests alter column dept set default public.cur_dept();
alter policy dept_com_m on public.portal_profile_requests
  using (public.dept_ok(dept) and dept = (select public.cur_dept()) and (select public.my_role()) is not null);
alter policy dept_com_m on public.portal_profile_requests rename to dept_jl_sel;

-- الملاحظات والسجل: الجديد بحسب القسم الحالي بدل com_m الثابت
alter table public.notes alter column dept set default public.cur_dept();
alter table public.audit alter column dept set default public.cur_dept();

-- القوائم المرجعية للقسم النسائي: معرّفات مسبوقة بالقسم (daw_w:comms...) لأن المفتاح id وحده.
-- المساجد تُنسخ مرجعاً عاماً، والجاليات والمنسقون والوثائق فارغة.
-- قيد المعرّف يُوسَّع (القوائم الأربع نفسها) ويُربط البادئة بالقسم.
alter table public.refs add constraint refs_id_dept_check check (
  (dept = 'com_m' and id = any (array['mosques','docs','comms','coords']))
  or (dept <> 'com_m' and id like dept || ':%' and substr(id, length(dept) + 2) = any (array['mosques','docs','comms','coords'])));
alter table public.refs drop constraint refs_id_check;
insert into public.refs (id, data, dept)
select 'daw_w:' || r.id, case when r.id = 'mosques' then r.data else '{"list":[]}'::jsonb end, 'daw_w'
from public.refs r where r.dept = 'com_m' and r.id in ('mosques', 'docs', 'comms', 'coords')
on conflict (id) do nothing;

-- خدمات البوابة والخطب خاصة بقسم الرجال حالياً: دوال المعرّف (security definer) تتجاوز RLS،
-- فتُغلَّف بحارس يمنع من قسمه الحالي النسائي. الأصل يبقى باسم jlm_* بلا صلاحية تنفيذ للعميل.
create or replace function public.jl_men_only() returns void
language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if auth.uid() is not null and public.cur_dept() <> 'com_m' then
    raise exception 'هذه الخدمة لقسم الجاليات فقط' using errcode = '42501';
  end if;
end $f$;
revoke all on function public.jl_men_only() from public, anon;
grant execute on function public.jl_men_only() to authenticated;

do $do$ declare f record; nm text; args text; begin
  for f in select p.oid, p.proname, pg_get_function_arguments(p.oid) a, pg_get_function_identity_arguments(p.oid) ia,
                  pg_get_function_result(p.oid) r, p.pronargs k
           from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (array[
             'staff_portal_open', 'staff_portal_accounts', 'staff_sermon_retry', 'staff_portal_signups', 'staff_topic_save',
             'sermon_import_commit', 'staff_activity', 'staff_profile_requests', 'portal_coord_names', 'staff_portal_decide',
             'sermon_import_promote', 'sermon_import_promote_other', 'staff_comm_rename', 'staff_portal_reset',
             'staff_portal_activation_code', 'staff_sreports', 'staff_profile_decide', 'staff_portal_set_pin',
             'staff_portal_inbox', 'req_journey', 'assign_comm', 'acts_no_approval'])
  loop
    nm := 'jlm_' || f.proname;
    args := coalesce((select string_agg('$' || i, ', ') from generate_series(1, f.k) i), '');
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ia, nm);
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated', nm, f.ia);
    execute format('create function public.%I(%s) returns %s language plpgsql security definer set search_path to ''public'' as $b$ begin perform public.jl_men_only(); return public.%I(%s); end $b$',
                   f.proname, f.a, f.r, nm, args);
    execute format('revoke all on function public.%I(%s) from public, anon', f.proname, f.ia);
    execute format('grant execute on function public.%I(%s) to authenticated, service_role', f.proname, f.ia);
  end loop;
end $do$;

-- النسخة الاحتياطية للفريق: جداول الجاليات بصفوف القسم الحالي فقط
create or replace function public.team_backup()
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare t text; r jsonb := '{}'; v jsonb; jl boolean;
begin
  if public.my_role() is null then raise exception 'staff only'; end if;
  if not public.dept_ok(public.cur_dept()) then return public.dept_backup(null); end if;
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and c.relname not in ('app_secrets','ai_secrets','backups','private_seed','push_subs','portal_push','portal_sessions','od_saves')
    order by c.relname loop
    jl := exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t and p.policyname in ('dept_jl', 'dept_jl_sel'));
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - array[''pin_hash'',''pass_hash'',''token'',''endpoint'',''p256dh'',''auth'',''anthropic_key'']), ''[]''::jsonb) from %I x %s',
                   t, case when jl then 'where x.dept = public.cur_dept()' else '' end) into v;
    r := r || jsonb_build_object(t, v);
  end loop;
  return jsonb_build_object('at', now(), 'system', 'إنجاز', 'dept', public.cur_dept(), 'tables', r);
end $function$;

-- الإحصاءات العامة: المفاتيح القديمة لقسم الجاليات وحده كما كانت، ولكل قسم رقمه في sections
create or replace function public.injaz_public_stats()
 returns json language sql stable security definer set search_path to 'public' as $function$
  with s as (select d, json_build_object(
      'acts', (select count(*) from acts where dept = d), 'khatibs', (select count(*) from khatibs where dept = d),
      'comms', (select count(*) from coord_links where dept = d), 'letters', (select count(*) from watheqa_docs where dept = d),
      'portal_accounts', (select count(*) from portal_accounts where dept = d)) j
    from unnest(public.jl_secs()) d)
  select ((select j from s where d = 'com_m')::jsonb || jsonb_build_object('sections', (select jsonb_object_agg(d, j) from s)))::json;
$function$;

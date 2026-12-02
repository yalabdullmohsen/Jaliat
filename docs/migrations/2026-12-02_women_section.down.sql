-- تراجع JL-WOMEN: يعيد السياسات والدوال كما كانت. لا يحذف عمود dept ولا صفوف القسم النسائي
-- (يبقى ذلك قراراً يدوياً بعد نسخ احتياطي)، فتختفي صفوف daw_w عن الواجهة فقط بعودة dept_ok('com_m').
do $do$ declare t text; begin
  for t in select tablename from pg_policies where schemaname = 'public' and policyname = 'dept_jl' loop
    execute format('alter policy dept_jl on public.%I using (dept_ok(''com_m''::text)) with check (dept_ok(''com_m''::text))', t);
    execute format('alter policy dept_jl on public.%I rename to %I', t,
      case t when 'khatib_swaps' then 'ks: dept' when 'khatib_reserve' then 'kr: dept' else 'dept_com_m' end);
    execute format('alter table public.%I alter column dept set default ''com_m''', t);
  end loop;
end $do$;
alter policy dept_jl_sel on public.portal_profile_requests using (dept_ok('com_m'::text) and (select my_role()) is not null);
alter policy dept_jl_sel on public.portal_profile_requests rename to dept_com_m;
alter table public.notes alter column dept set default 'com_m';
alter table public.audit alter column dept set default 'com_m';

do $do$ declare f record; begin
  for f in select p.proname, pg_get_function_identity_arguments(p.oid) ia from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname like 'jlm\_%' loop
    execute format('drop function public.%I(%s)', substr(f.proname, 5), f.ia);
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ia, substr(f.proname, 5));
    execute format('grant execute on function public.%I(%s) to authenticated, service_role', substr(f.proname, 5), f.ia);
  end loop;
end $do$;

create or replace function public.team_backup()
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare t text; r jsonb := '{}'; v jsonb;
begin
  if public.my_role() is null then raise exception 'staff only'; end if;
  if not public.dept_ok('com_m') then return public.dept_backup(null); end if;
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and c.relname not in ('app_secrets','ai_secrets','backups','private_seed','push_subs','portal_push','portal_sessions','od_saves')
    order by c.relname loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - array[''pin_hash'',''pass_hash'',''token'',''endpoint'',''p256dh'',''auth'',''anthropic_key'']), ''[]''::jsonb) from %I x', t) into v;
    r := r || jsonb_build_object(t, v);
  end loop;
  return jsonb_build_object('at', now(), 'system', 'إنجاز', 'tables', r);
end $function$;

create or replace function public.injaz_public_stats()
 returns json language sql stable security definer set search_path to 'public' as $function$
  select json_build_object(
    'acts', (select count(*) from acts), 'khatibs', (select count(*) from khatibs), 'comms', (select count(*) from coord_links),
    'letters', (select count(*) from watheqa_docs), 'portal_accounts', (select count(*) from portal_accounts));
$function$;
-- قيد refs_id_dept_check يبقى (يقبل صفوف daw_w المحفوظة)، والدوال cur_dept وset_view_dept وjl_men_only تبقى غير مستعملة.

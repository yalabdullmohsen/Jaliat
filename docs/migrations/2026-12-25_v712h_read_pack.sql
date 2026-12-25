-- v712h (أمر المالك 25/12/2026): فتح النظام كان يرسل 83 طلب قراءة. القراءات المتزامنة تُجمع في طلب واحد وتعود كل نتيجة لصاحبها.
-- بصلاحيات المستدعي نفسه: سياسات الجداول وصلاحيات الدوال تسري على كل عنصر كما لو طُلب وحده. قراءة فقط، وخطأ عنصر لا يُسقط غيره.
create or replace function public.read_pack(p jsonb) returns json language plpgsql security invoker set search_path to 'pg_catalog', 'public' as $$
declare i jsonb; o json[] := '{}'; q text; w text; r json; n bigint; f jsonb; ord text; cols text; st text; ms text; hn text; dt text; op text;
  -- دوال قراءة بلا معاملات، ولا شيء يُنفَّذ خارجها
  ok constant text[] := array['comms_retired','perm_admin_cap','portal_live_comms','obligations_list','sla_list','trk_list','wq_dir_review','staff_portal_accounts','staff_portal_signups','staff_profile_requests',
    'staff_portal_inbox','staff_portal_followup','rec_open_list','mosque_geo_list','my_perms','staff_lesson_cover','profile_names','permit_assets_get','radar_stats','rec_del_list','coord_suggest','coord_move_list',
    'sermon_window_now','wqx_available','injaz_approval_policy','reward_can_amount','reward_can_approve'];
begin
  if auth.uid() is null then raise exception 'سجّل الدخول أولًا' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) > 40 then raise exception 'صيغة غير صالحة' using errcode = '22023'; end if;
  for i in select x from jsonb_array_elements(p) x loop
    begin
      n := null;
      if i ? 'rpc' then
        if not (i ->> 'rpc') = any (ok) then raise exception 'دالة غير مسموحة' using errcode = '42501'; end if;
        if (select z.proretset from pg_proc z where z.pronamespace = 'public'::regnamespace and z.proname = i ->> 'rpc' and z.pronargs = 0) then
          execute format('select coalesce(json_agg(row_to_json(t)), ''[]'') from public.%I() t', i ->> 'rpc') into r;
        else execute format('select to_json(public.%I())', i ->> 'rpc') into r; end if;
      else
        if not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname = i ->> 't') then raise exception 'جدول غير معروف' using errcode = '42P01'; end if;
        cols := case when coalesce(i ->> 'sel', '*') = '*' then '*' else (select string_agg(format('%I', btrim(c)), ', ') from unnest(string_to_array(i ->> 'sel', ',')) c) end;
        w := ''; ord := '';
        for f in select x from jsonb_array_elements(coalesce(i -> 'f', '[]')) x loop
          op := case f ->> 1 when 'eq' then '=' when 'neq' then '<>' when 'gt' then '>' when 'gte' then '>=' when 'lt' then '<' when 'lte' then '<=' when 'is' then 'is' end;
          if op is null or op = 'is' and not (f ->> 2) = any (array['null', 'true', 'false']) then raise exception 'مرشّح غير مدعوم' using errcode = '22023'; end if;
          w := w || case when w = '' then ' where ' else ' and ' end || case when op = 'is' then format('%I is %s', f ->> 0, f ->> 2) else format('%I %s %L', f ->> 0, op, f ->> 2) end;
        end loop;
        for f in select x from jsonb_array_elements(coalesce(i -> 'o', '[]')) x loop
          ord := ord || case when ord = '' then ' order by ' else ', ' end || format('%I', f ->> 0) || case when f ->> 1 = 'desc' then ' desc' else ' asc' end; end loop;
        q := format('select %s from public.%I%s%s limit %s offset %s', cols, i ->> 't', w, ord, coalesce(least((i ->> 'lim')::int, 1000), 1000), coalesce((i ->> 'off')::int, 0));
        execute 'select coalesce(json_agg(row_to_json(t)), ''[]'') from (' || q || ') t' into r;
        if (i ->> 'cnt')::boolean then execute format('select count(*) from public.%I%s', i ->> 't', w) into n; end if;
      end if;
      o := o || json_build_object('d', r, 'n', n);
    exception when others then
      get stacked diagnostics st = returned_sqlstate, ms = message_text, hn = pg_exception_hint, dt = pg_exception_detail;
      o := o || json_build_object('e', json_build_object('code', st, 'message', ms, 'hint', nullif(hn, ''), 'details', nullif(dt, '')));
    end;
  end loop;
  return to_json(o);
end $$;
revoke all on function public.read_pack(jsonb) from public, anon;
grant execute on function public.read_pack(jsonb) to authenticated;

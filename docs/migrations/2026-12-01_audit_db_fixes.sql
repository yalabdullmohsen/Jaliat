-- JL-AUDIT-DB (1/12/2026): إصلاحات من فحص Supabase (المستشار + السجلات + plpgsql_check)
-- 1) portal_me_renew_cancel وportal_me_khatib_links: pa_link() تعيد نصاً (token) وكانت تُسند إلى متغير coord_links
--    فتفشل دائماً بخطأ "cannot assign non-composite value to a record variable" (زر «إلغاء طلب التجديد» في البوابة معطّل).
create or replace function public.portal_me_renew_cancel(p_s text, p_doc text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare a portal_accounts := pa_acc(p_s); l coord_links;
begin
  select * into l from coord_links where token = pa_link(a);
  if not found then raise exception 'الرابط غير صالح'; end if;
  delete from renew_answers where doc_no = p_doc and comm = l.comm;
  return jsonb_build_object('ok', true);
end $function$;

create or replace function public.portal_me_khatib_links(p_s text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare a portal_accounts := pa_acc(p_s); l coord_links; k record; w text; nm text; tk text; out jsonb := '[]'::jsonb;
begin
  select * into l from coord_links where token = pa_link(a);
  if not found then raise exception 'الرابط غير صالح'; end if;
  for k in select id, data from khatibs where data->>'comm' in (l.comm, pa_family(l.comm)) order by data->>'gov', data->>'mosque' loop
    foreach w in array array['pri','bak'] loop
      nm := nullif(trim(k.data->>w), ''); continue when nm is null;
      select token into tk from khatib_links where kh_id = k.id::text and who = w and active limit 1;
      if tk is null then tk := substr(md5(random()::text || clock_timestamp()::text || k.id::text || w), 1, 16); insert into khatib_links(token, kh_id, who, active) values (tk, k.id::text, w, true); end if;
      out := out || jsonb_build_object('mosque', k.data->>'mosque', 'area', k.data->>'area', 'who', w, 'name', nm, 'token', tk);
    end loop;
  end loop;
  return out;
end $function$;

-- 2) sermon_confirm: تأهيل fri باسم الدالة كان يشير لمتغير محلي لا لمعامل، فيفشل يوم الجمعة والسبت بخطأ missing FROM-clause.
create or replace function public.sermon_confirm(p_token text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
<<sc>>
declare l khatib_links; k khatibs; td date := (now() at time zone 'Asia/Kuwait')::date; fri date; nm text; pid text; ex sermons; dup int;
begin
  select * into l from khatib_links where token = p_token and active; if not found then return jsonb_build_object('ok', false, 'msg', 'الرابط غير صالح'); end if;
  if extract(dow from td) = 5 then fri := td; elsif extract(dow from td) = 6 then fri := td - 1; else return jsonb_build_object('ok', false, 'msg', 'التأكيد يوم الجمعة أو السبت فقط'); end if;
  select * into k from khatibs where id::text = l.kh_id;
  nm := case l.who when 'pri' then k.data->>'pri' else k.data->>'bak' end; pid := case l.who when 'pri' then k.data->>'pid' else k.data->>'bid' end;
  select * into ex from sermons where sermons.fri = sc.fri and kh_id = l.kh_id;
  if found then return jsonb_build_object('ok', true, 'msg', case when ex.who = l.who then 'خطبتك مسجّلة لهذه الجمعة مسبقاً' else 'خطبة هذه الجمعة مسجّلة لخطيب آخر — راجع القسم' end); end if;
  select count(*) into dup from sermons s where s.fri = sc.fri and coalesce(s.pid,'') = coalesce(sc.pid,'-') ;
  insert into sermons(fri, kh_id, who, name, pid, src, note) values (sc.fri, l.kh_id, l.who, nm, sc.pid, 'khatib', case when dup > 0 then 'تنبيه: نفس الخطيب سُجّل في مسجد آخر لنفس الجمعة' else null end);
  if dup > 0 then perform notify_admins('sermon_dup', 'تسجيل خطبة مكرر لنفس الجمعة: ' || coalesce(nm,''), coalesce(k.data->>'mosque',''), '#rewards', null); end if;
  return jsonb_build_object('ok', true, 'msg', 'سُجّلت خطبة الجمعة ' || to_char(sc.fri, 'DD/MM/YYYY') || '، جزاكم الله خيراً');
end $function$;

-- 3) injaz_public_stats كانت تقرأ basma_users المحذوف فتفشل دائماً.
create or replace function public.injaz_public_stats()
 returns json language sql stable security definer set search_path to 'public'
as $function$
  select json_build_object(
    'acts', (select count(*) from acts), 'khatibs', (select count(*) from khatibs), 'comms', (select count(*) from coord_links),
    'letters', (select count(*) from watheqa_docs), 'portal_accounts', (select count(*) from portal_accounts));
$function$;

-- 4) إشعار إنهاء الجولة التعليمية: كان المتصفح يُدرج في notifications مباشرة (لا سياسة INSERT ⇒ 403 دائماً).
create or replace function public.staff_tour_done(p_title text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare me profiles; t text := left(coalesce(nullif(trim(p_title), ''), 'الجولة التعليمية'), 120); o uuid;
begin
  select * into me from profiles where id = auth.uid() and active;
  if not found then raise exception 'غير مصرح' using errcode = '42501'; end if;
  select id into o from profiles where username = 'yousef' and active;
  if o is null or o = me.id then return; end if;
  if exists (select 1 from notifications where user_id = o and kind = 'note_new' and title = coalesce(me.name, 'موظف') || ' أنهى ' || t and created_at > now() - interval '1 day') then return; end if;
  perform notify(o, 'note_new', coalesce(me.name, 'موظف') || ' أنهى ' || t, 'أكمل الجولة التعليمية كاملة.', '#sermrec');
end $function$;
revoke all on function public.staff_tour_done(text) from public, anon;
grant execute on function public.staff_tour_done(text) to authenticated;

-- 5) دوال داخلية (تُستدعى من دوال SECURITY DEFINER أو مشغّلات فقط) كانت قابلة للاستدعاء من anon/authenticated عبر /rpc.
revoke execute on function public.permit_check_act(text), public.permit_missing(jsonb), public.permit_epoch_day(),
  public.permit_appr_date(text), public.pa_acc_nr(text), public.pa_rec_ok(portal_accounts, text, text, text),
  public.journey_typical(), public.ev_permit_miss_acts(), public.ev_permit_miss_wq(), public.permits_portal_push_trg(),
  public.wq_hall_sync_trg(), public.wq_sync_close_from_settings()
  from public, anon, authenticated;

-- 6) search_path ثابت للدوال التي نبّه عليها المستشار (function_search_path_mutable).
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proconfig is null and p.proname in ('permit_doc_key','permit_wq_date','wq_hall_reply','wq_hall_norm',
      'wq_hall_reply_selftest','wq_hall_date_hits','wq_hall_days','wq_hall_times','wq_hall_slots','wq_hall_parse','wq_hall_time_hits','wq_hall_selftest','wq_hall_today')
  loop execute format('alter function %s set search_path = public, extensions, pg_temp', f); end loop; end $$;

-- 7) فهارس للمفاتيح الأجنبية غير المفهرسة.
create index if not exists sermon_reports_account_id_idx on public.sermon_reports(account_id);
create index if not exists portal_profile_requests_decided_by_idx on public.portal_profile_requests(decided_by);

-- 8) multiple_permissive_policies: «editors write» كانت FOR ALL فتتكرر مع «staff read» على SELECT.
--    تُقسَم إلى INSERT/UPDATE/DELETE بالشرط نفسه (القراءة يغطيها «staff read» وهو أوسع أصلاً) فلا يتغير أي صلاح.
do $$ declare t text; p text; begin
  foreach t in array array['khatib_reserve','khatib_swaps'] loop
    p := case t when 'khatib_reserve' then 'kr' else 'ks' end;
    execute format('drop policy if exists %I on public.%I', p || ': editors write', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select my_role()) = any (array[''admin'',''editor'']))', p || ': editors insert', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select my_role()) = any (array[''admin'',''editor''])) with check ((select my_role()) = any (array[''admin'',''editor'']))', p || ': editors update', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select my_role()) = any (array[''admin'',''editor'']))', p || ': editors delete', t);
  end loop; end $$;

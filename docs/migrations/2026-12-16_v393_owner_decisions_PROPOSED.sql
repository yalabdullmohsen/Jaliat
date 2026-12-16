-- PROPOSED: لم يُطبَّق على الإنتاج بعد (16/12/2026). توقف التطبيق بانتظار تأكيد يوسف في أداة Supabase. دالة rec-audio-clean منشورة ولا يستدعيها شيء حتى يُطبَّق.
-- v393 (16/12/2026): قرارات يوسف على أسئلة الدليل (26 قرارًا). هنا ما يحتاج القاعدة؛ والبقية في الواجهة أو قائمة من قبل.

/* س8: انتهت الموافقة ولم تصل الجديدة: رئيس القسم يقرر الاستمرار المؤقت حتى تاريخ، أو الإيقاف. القرار في data.ext ولا يكتبه غيره */
create or replace function public.act_effective_core(p_data jsonb, p_doc jsonb, p_today date) returns jsonb language sql immutable set search_path to 'public' as $f$
  with v as (
    select coalesce(nullif(p_data->>'start', ''), nullif(p_doc->>'start', ''), '') collate "C" s,
           coalesce(greatest(least(nullif(p_data->>'end', '') collate "C", nullif(p_doc->>'end', '') collate "C"), nullif(p_data#>>'{ext,until}', '') collate "C"), '') collate "C" e,
           to_char(p_today, 'YYYY-MM-DD') collate "C" t,
           coalesce(p_data->>'status', '') st0)
  select jsonb_build_object('start', s, 'end', e,
    'status', case when st0 in ('ملغى', 'مؤجل', 'مكتمل') then st0
                   when s = '' or e = '' then 'بلا تاريخ'
                   when s > t then 'قادم'
                   when e < t then 'منتهٍ'
                   when e ~ '^\d{4}-\d{1,2}-\d{1,2}$' and to_date(e, 'YYYY-MM-DD') - p_today <= 30 then 'ينتهي قريباً'
                   else 'جارٍ' end,
    'live', st0 not in ('ملغى', 'مؤجل') and s <> '' and e <> '' and e >= s)
  from v $f$;
create or replace function private.acts_ext_guard() returns trigger language plpgsql set search_path to 'pg_catalog', 'public' as $f$
declare o jsonb := case when tg_op = 'UPDATE' then old.data->'ext' end;
begin
  if new.data->'ext' is distinct from o and coalesce(current_setting('app.ext_ok', true), '') <> '1' then
    new.data := case when o is null then new.data - 'ext' else jsonb_set(new.data, '{ext}', o) end; end if;
  return new; end $f$;
drop trigger if exists a_ext_guard on public.acts;
create trigger a_ext_guard before insert or update of data on public.acts for each row execute function private.acts_ext_guard();
create or replace function public.act_ext_set(p_acts text[], p_until date, p_note text default null) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r acts; n int := 0; t date := (now() at time zone 'Asia/Kuwait')::date; cm text; ds text := public.cur_dept();
begin
  if not (coalesce(public.is_dept_head(ds), false) or coalesce(public.is_owner(), false)) then raise exception 'القرار لرئيس القسم' using errcode = '42501'; end if;
  if p_until is not null and (p_until < t or p_until > t + 92) then raise exception 'اختر تاريخًا خلال ثلاثة أشهر من اليوم'; end if;
  if cardinality(p_acts) not between 1 and 60 then raise exception 'اختر الأنشطة'; end if;
  perform set_config('app.ext_ok', '1', true);
  for r in select * from acts where id = any(p_acts) and dept = ds and coalesce(data->>'status', '') not in ('ملغى', 'مؤجل') for update loop
    update acts set data = data || jsonb_build_object('ext', jsonb_strip_nulls(jsonb_build_object('until', p_until, 'stop', case when p_until is null then true end, 'by', auth.uid(), 'at', now(), 'note', nullif(left(btrim(coalesce(p_note, '')), 300), '')))) where id = r.id;
    n := n + 1; cm := coalesce(cm, r.data->>'comm'); end loop;
  perform set_config('app.ext_ok', '', true);
  if n = 0 then raise exception 'لا أنشطة مطابقة'; end if;
  perform public.portal_notify(cm, case when p_until is null then 'يتوقف النشاط حتى تصل الموافقة' else 'يستمر النشاط مؤقتًا' end, case when p_until is null then 'انتهت الموافقة، ويتوقف النشاط حتى تصل الموافقة الجديدة.' else 'يستمر النشاط حتى ' || to_char(p_until, 'DD/MM/YYYY') || ' إلى أن تصل الموافقة الجديدة.' end);
  return jsonb_build_object('ok', true, 'n', n); end $f$;

/* س13 وس14: تسجيل ثبت أنه خارج موقع المسجد المعتمد، أو ثالث تسجيل بلا موقع خلال 90 يومًا: يُحال إلى رئيس القسم. لا يُرفض تسجيل تلقائيًا */
create or replace function private.geo_m(a1 numeric, n1 numeric, a2 numeric, n2 numeric) returns int language sql immutable set search_path to 'pg_catalog' as $f$
  select round(6371000 * 2 * asin(least(1, sqrt(power(sin(radians((a2 - a1)::float8) / 2), 2) + cos(radians(a1::float8)) * cos(radians(a2::float8)) * power(sin(radians((n2 - n1)::float8) / 2), 2)))))::int $f$;
create or replace function private.rec_ref(p_dept text, p_mosque text, p_khatib text, g jsonb) returns jsonb language plpgsql stable set search_path to 'pg_catalog', 'public' as $f$
declare m public.mosque_geo; d int; n int;
begin
  if g ? 'lat' then
    if coalesce((g->>'acc')::numeric, 9999) > 1500 then return '{}'; end if;
    select * into m from public.mosque_geo where dept = p_dept and mosque = p_mosque; if m.lat is null then return '{}'; end if;
    d := private.geo_m((g->>'lat')::numeric, (g->>'lng')::numeric, m.lat, m.lng);
    return case when d > 250 + coalesce((g->>'acc')::numeric, 0) then jsonb_build_object('ref', 'out', 'ref_m', d) else '{}'::jsonb end;
  end if;
  select count(*) into n from public.sermon_recs r where r.dept = p_dept and public.lsn_tok(r.khatib) = public.lsn_tok(p_khatib) and r.created_at > greatest(now() - interval '90 days', '2026-12-16 12:00+03') and not coalesce(r.proof->'geo' ? 'lat', false) and not coalesce(r.proof ?| array['withdrawn', 'ref_dec'], false);
  return case when n >= 2 then jsonb_build_object('ref', 'nogeo', 'ref_n', n + 1) else '{}'::jsonb end; end $f$;
select private.fn_patch('public.jlm_portal_me_sermon(text,jsonb)', $a$  insert into sermon_recs(comm, account_id$a$, $b$  pf := pf || private.rec_ref(a.dept, case when useT then tk.mosque when off then mos_o else left(coalesce(p->>'mosque',''),120) end, left(trim(p->>'khatib'),80), coalesce(pf->'geo', '{}'));
  insert into sermon_recs(comm, account_id$b$);
select private.fn_patch('public.jlm_portal_me_sermon(text,jsonb)', $a$  perform sermon_call($a$, $b$  if not coalesce(pf->'geo' ? 'lat', false) then perform portal_notify(a.comm, 'تسجيل بلا موقع', trim(p->>'khatib') || ': وصل التسجيل بلا موقع. اسمحوا بالموقع قبل التسجيل القادم، وبعد ثلاث مرات يُحال إلى رئيس القسم.'); end if;
  if pf ? 'ref' then perform notify(h.user_id, 'rec_refer', case pf->>'ref' when 'out' then 'تسجيل خارج المسجد' else 'تسجيلات متكررة بلا موقع' end, a.comm || '، ' || trim(p->>'khatib'), '#sermrec') from dept_heads h where h.dept = a.dept and h.ended_at is null; end if;
  perform sermon_call($b$);
create or replace function public.rec_ref_decide(p_rec uuid, p_ok boolean, p_note text default null) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r sermon_recs;
begin
  select * into r from sermon_recs where id = p_rec for update;
  if r.id is null or r.dept is distinct from public.cur_dept() then raise exception 'التسجيل غير موجود'; end if;
  if not (coalesce(public.is_dept_head(r.dept), false) or coalesce(public.is_owner(), false)) then raise exception 'القرار لرئيس القسم' using errcode = '42501'; end if;
  update sermon_recs set proof = coalesce(proof, '{}') || jsonb_build_object('ref_dec', jsonb_strip_nulls(jsonb_build_object('ok', p_ok, 'by', auth.uid(), 'at', now(), 'note', nullif(left(btrim(coalesce(p_note, '')), 300), '')))) where id = p_rec;
  perform public.portal_notify(r.comm, case when p_ok then 'قُبل التسجيل' else 'لم يُحتسب التسجيل' end, concat_ws(' · ', r.khatib, r.mosque, to_char(r.fri, 'DD/MM/YYYY'), nullif(btrim(coalesce(p_note, '')), '')));
  return jsonb_build_object('ok', true); end $f$;

/* س17: بديل من خارج القائمة المعتمدة يعتمده رئيس القسم */
select private.fn_patch('public.subst_approve(uuid,text,text)', $a$  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;$a$, $b$  if r.status = 'معتمد' then raise exception 'الطلب معتمد من قبل'; end if;
  if not coalesce((private.subst_match(r)->>'known')::boolean, false) and not (coalesce(public.is_dept_head(r.dept), false) or coalesce(public.is_owner(), false)) then raise exception 'البديل من خارج القائمة المعتمدة، ويعتمده رئيس القسم' using errcode = '42501'; end if;$b$);

/* س20: التنبيه عند التأخر لرئيس القسم (المدد تبقى استرشادية: س19) */
update public.sla_rules set esc_to = 'رئيس القسم' where esc_to = 'المدير';

/* س22: التقرير الشهري إلزامي مع تذكير تلقائي: أيام 1 و5 و10 لمن لم يرسل تقرير الشهر السابق، ابتداءً من ديسمبر 2026 */
create or replace function public.portal_creport_remind() returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare ym text := to_char((now() at time zone 'Asia/Kuwait')::date - interval '1 month', 'YYYY-MM'); c text; n int := 0;
begin if ym < '2026-12' then return jsonb_build_object('skip', ym); end if;
  for c in select distinct a.comm from portal_accounts a where a.active and a.role in ('منسق', 'نائب') and a.dept = 'com_m' and not exists (select 1 from coord_reports r where r.comm = a.comm and r.period = ym) loop
    perform public.portal_notify(c, 'التقرير الشهري مطلوب', 'لم يصل تقرير شهر ' || substr(ym, 6, 2) || '/' || substr(ym, 1, 4) || '. أرسله من «المراسلات» ثم «التقرير».'); n := n + 1; end loop;
  return jsonb_build_object('month', ym, 'comms', n); end $f$;

/* س16: يُحذف ملف الصوت بعد 6 أشهر من التسجيل، ويبقى السجل والترجمة والملخص */
create or replace function public.rec_audio_due(p_limit int default 100) returns table(path text) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select r.path from sermon_recs r join storage.objects o on o.bucket_id = 'requests' and o.name = r.path
   where r.path like 'portal/%' and coalesce(r.recorded_at, r.created_at) < now() - interval '6 months' and r.created_at < now() - interval '6 months' and not coalesce(r.proof ? 'audio_gone', false) order by r.created_at limit least(greatest(p_limit, 1), 200) $f$;
create or replace function public.rec_audio_done(p_paths text[]) returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin update sermon_recs r set proof = coalesce(r.proof, '{}') || jsonb_build_object('audio_gone', now()) where r.path = any(p_paths) and r.created_at < now() - interval '6 months' and not exists (select 1 from storage.objects o where o.bucket_id = 'requests' and o.name = r.path);
  get diagnostics n = row_count; return n; end $f$;
create or replace function private.rec_audio_tick() returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare n int; begin select count(*) into n from public.rec_audio_due(100); if n > 0 then perform net.http_post(url := 'https://nybuospfwbbtejvjivhd.supabase.co/functions/v1/rec-audio-clean', body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select v from public.app_secrets where k = 'wq_att_cron')), timeout_milliseconds := 60000); end if; return n; end $f$;

revoke all on function public.act_ext_set(text[], date, text), public.rec_ref_decide(uuid, boolean, text), public.portal_creport_remind(), public.rec_audio_due(int), public.rec_audio_done(text[]) from public, anon, authenticated;
grant execute on function public.act_ext_set(text[], date, text), public.rec_ref_decide(uuid, boolean, text) to authenticated;
grant execute on function public.rec_audio_due(int), public.rec_audio_done(text[]) to service_role;
select cron.schedule('portal-creport-remind', '10 6 1,5,10 * *', 'select public.portal_creport_remind()');
select cron.schedule('jaliyat-rec-audio', '25 1 * * *', 'select private.rec_audio_tick()');

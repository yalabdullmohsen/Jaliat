-- P0-M1 (v250): الإعدادات والصلاحيات.
-- قبل: كل عضو يقرأ كل مفاتيح settings (16، منها wq_recipients وpermit_assets وperms)، وأي admin من أي قسم يعدّل أي مفتاح
--      بما فيها perms (تصعيد ذاتي: مدير قسم يمنح نفسه iban_view/fin_export)، ولـanon صلاحيات جدولية كاملة.
-- بعد:
--  * لا كتابة مباشرة على settings من anon/authenticated إطلاقًا؛ كل كتابة عبر settings_set/settings_del (security definer) بقواعد لكل مفتاح:
--      perms ومفاتيح الأسرار والتكامل (wq_cfg، wq_recipients، wq_sync_*، permit_notify_users، whatsapp، schema، onedrive المشترك، وكل مفتاح سري بالاسم):
--        لمديري الإدارة العامة (admin + my_dept()='all') فقط؛ وperms تمنع التصعيد الذاتي (لا يضيف المستخدم نفسه لأي صلاحية) وتقبل معرّفات حسابات فعّالة فقط.
--      permit_assets (التوقيع والختم): رئيس القسم فقط (القاعدة القائمة is_section_head، ومشغّلها باقٍ).
--      onedrive:<uid>: صاحب المعرّف نفسه فقط (مدير).
--      sermon_rate، ai_lessons، permit_epoch، pdone:*: مدير في قسم يشمل الجاليات (كما كان: admin) — لا توسيع لأحد.
--      أي مفتاح آخر: مديرو الإدارة العامة فقط.
--    كل تغيير يُسجَّل في sensitive_audit عبر المشغّل القائم settings_sensitive_audit (القيم السرية بصمة فقط).
--  * القراءة: المفاتيح الحساسة لا تُقرأ من المتصفح (perms، wq_recipients، permit_assets، wq_sync_code، wq_att_probe، onedrive المشترك،
--    وأي مفتاح اسمه يحوي secret/token/code/pass/pin/key) ومفاتيح onedrive:<uid> لصاحبها فقط.
--    settings_state() تعيد «مضبوط/غير مضبوط» للمفاتيح الحساسة للمدير؛ permit_assets_get() تعيد التوقيع والختم لمن يصدر/يرسل التصاريح
--    (admin أو editor في قسم يشمل الجاليات — نفس من كان يقرؤها من قبل، ناقص الاطلاع وبقية الأقسام)، مع تسجيل اطلاع مرة يوميًا لكل مستخدم.
--  * wq_sync_code: قيمته في settings مؤشر فقط {"moved":"app_secrets"} منذ 26/10/2026؛ لا تقرؤه الواجهة ولا الجسر (المزامنة بجلسة المستخدم وwatheqa-ingest يقرأ app_secrets بمفتاح الخدمة)؛
--    فلا حاجة لدالة تسليم. app_secrets: RLS بلا سياسة لـauthenticated (محجوب) — سُحبت صلاحياته الجدولية الزائدة.

create or replace function public.settings_is_sensitive(p_key text) returns boolean language sql immutable set search_path to 'public' as $$
  select p_key in ('perms','wq_recipients','permit_assets','wq_sync_code','wq_att_probe','onedrive')
      or p_key ~* '(secret|token|code|pass|pin|key)' $$;

revoke all on table public.settings from anon;
revoke insert, update, delete, truncate, references, trigger on table public.settings from authenticated;
drop policy if exists "admins delete settings" on public.settings;
drop policy if exists "admins insert settings" on public.settings;
drop policy if exists "admins update settings" on public.settings;
drop policy if exists "members read settings" on public.settings;
create policy "members read settings" on public.settings for select to authenticated
  using ((select my_role()) is not null and not settings_is_sensitive(key)
         and (key not like 'onedrive:%' or key = 'onedrive:' || (select auth.uid())::text));

create or replace function public.settings_set(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); r text := my_role(); dpt text := my_dept(); o jsonb; k text; added jsonb;
begin
  if me is null or r is null then raise exception 'غير مصرح' using errcode = '42501'; end if;
  if p_key is null or length(p_key) not between 1 and 120 then raise exception 'مفتاح غير صالح'; end if;
  if p_key = 'perms' then
    if r <> 'admin' or dpt <> 'all' then raise exception 'تعديل الصلاحيات لمديري الإدارة العامة فقط' using errcode = '42501'; end if;
    if jsonb_typeof(p_value) <> 'object' then raise exception 'صيغة الصلاحيات غير صالحة'; end if;
    select value into o from settings where key = 'perms';
    for k, added in select e.key, e.value from jsonb_each(p_value) e loop
      if jsonb_typeof(added) <> 'array' then raise exception 'صيغة الصلاحية % غير صالحة', k; end if;
      if added ? me::text and not coalesce(o->k, '[]'::jsonb) ? me::text then
        raise exception 'لا يمكنك منح نفسك صلاحية %', k using errcode = '42501'; end if;
      if exists (select 1 from jsonb_array_elements_text(added) u where not exists (select 1 from profiles p where p.id::text = u and p.active)) then
        raise exception 'الصلاحية % فيها حساب غير موجود أو موقوف', k; end if;
    end loop;
  elsif p_key = 'permit_assets' then
    if not is_section_head() then raise exception 'التوقيع والختم يغيّرهما رئيس القسم فقط' using errcode = '42501'; end if;
  elsif p_key like 'onedrive:%' then
    if r <> 'admin' or p_key <> 'onedrive:' || me::text then raise exception 'إعداد OneDrive لصاحبه فقط' using errcode = '42501'; end if;
  elsif p_key in ('sermon_rate','ai_lessons','permit_epoch') or p_key like 'pdone:%' then
    if r <> 'admin' or not dept_ok('com_m') then raise exception 'للمدير فقط' using errcode = '42501'; end if;
  else
    if r <> 'admin' or dpt <> 'all' then raise exception 'هذا الإعداد لمديري الإدارة العامة فقط' using errcode = '42501'; end if;
  end if;
  insert into settings(key, value, updated_at, updated_by) values (p_key, p_value, now(), me)
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = me;
end $$;

create or replace function public.settings_del(p_key text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare r text := my_role();
begin
  if auth.uid() is null or r is null then raise exception 'غير مصرح' using errcode = '42501'; end if;
  if p_key like 'pdone:%' then
    if r <> 'admin' or not dept_ok('com_m') then raise exception 'للمدير فقط' using errcode = '42501'; end if;
  elsif r <> 'admin' or my_dept() <> 'all' or p_key in ('perms','permit_assets') then
    raise exception 'حذف هذا الإعداد غير مسموح' using errcode = '42501';
  end if;
  delete from settings where key = p_key;
end $$;

create or replace function public.settings_state()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if coalesce(my_role(), '') <> 'admin' then raise exception 'للمدير فقط' using errcode = '42501'; end if;
  return (select coalesce(jsonb_object_agg(s.key, case when s.value is null or s.value = 'null'::jsonb or s.value = '{}'::jsonb then 'غير مضبوط' else 'مضبوط' end), '{}')
          from settings s where settings_is_sensitive(s.key) and s.key not like 'onedrive:%');
end $$;

create or replace function public.permit_assets_get()
returns jsonb language plpgsql volatile security definer set search_path to 'public' as $$
declare v jsonb;
begin
  if coalesce(my_role(), '') not in ('admin','editor') or not dept_ok('com_m') then
    raise exception 'التوقيع والختم لمن يصدر التصاريح فقط' using errcode = '42501'; end if;
  select value into v from settings where key = 'permit_assets';
  if not exists (select 1 from sensitive_audit a where a.tbl = 'settings' and a.row_key = 'permit_assets' and a.op = 'read'
                 and a.actor = auth.uid() and a.at > now() - interval '1 day') then
    insert into sensitive_audit(tbl, row_key, op) values ('settings', 'permit_assets', 'read');
  end if;
  return coalesce(v, '{}'::jsonb);
end $$;

revoke all on function public.settings_set(text, jsonb) from public, anon;
revoke all on function public.settings_del(text) from public, anon;
revoke all on function public.settings_state() from public, anon;
revoke all on function public.permit_assets_get() from public, anon;
grant execute on function public.settings_set(text, jsonb), public.settings_del(text), public.settings_state(), public.permit_assets_get() to authenticated;
grant execute on function public.settings_is_sensitive(text) to authenticated;

-- app_secrets/ai_secrets: لا حاجة لأي صلاحية جدولية للمتصفح (RLS يحجب الصفوف أصلًا).
revoke all on table public.app_secrets from anon, authenticated;
revoke all on table public.ai_secrets from anon, authenticated;

-- التراجع (بقرار صريح فقط؛ يعيد الثغرة):
-- drop policy "members read settings" on public.settings;
-- create policy "members read settings" on public.settings for select to anon, authenticated using ((select my_role()) is not null);
-- create policy "admins insert settings" on public.settings for insert to anon, authenticated with check ((select my_role()) = 'admin');
-- create policy "admins update settings" on public.settings for update to anon, authenticated using ((select my_role()) = 'admin') with check ((select my_role()) = 'admin');
-- create policy "admins delete settings" on public.settings for delete to anon, authenticated using ((select my_role()) = 'admin');
-- grant insert, update, delete on public.settings to authenticated;

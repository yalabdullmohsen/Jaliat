-- 23/12/2026 (أمر يوسف: إغلاق الثغرات). مطبّق باسم sec_portal_20261223 ثم sec_portal_msg_20261223 (نص الرسالة المترجَم).
-- 1) دخول البوابة: كان الحد لكل حساب وحده، فيمكن تجربة رمز شائع على أرقام مدنية كثيرة. صار معه حد لكل اتصال (30 محاولة خاطئة في 15 دقيقة، بصمة العنوان لا العنوان).
alter table public.portal_login_log add column if not exists src text;
create index if not exists portal_login_log_src on public.portal_login_log(src, at) where not ok and src is not null;
create or replace function private.req_src() returns text language sql stable set search_path to 'pg_catalog','extensions' as $f$
  select encode(extensions.digest(nullif(coalesce(nullif(h->>'cf-connecting-ip', ''), nullif(trim(split_part(h->>'x-forwarded-for', ',', 1)), '')), ''), 'sha256'), 'hex')
    from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb h) z $f$;
revoke all on function private.req_src() from public, anon, authenticated;
select private.fn_patch('public.jlp_portal_signin(text,text)'::regprocedure, $q$g portal_signups;
begin$q$, $q$g portal_signups; ip text := private.req_src();
begin
  if ip is not null and (select count(*) from portal_login_log l where l.src = ip and not l.ok and l.at > now() - interval '15 minutes') >= 30 then return jsonb_build_object('ok',false,'msg','محاولات كثيرة، حاول بعد قليل'); end if;$q$);
select private.fn_patch('public.jlp_portal_signin(text,text)'::regprocedure, $q$insert into portal_login_log(ok, civil) values (false, nullif(c, ''));$q$, $q$insert into portal_login_log(ok, civil, src) values (false, nullif(c, ''), ip);$q$);
-- 2) صيغة قديمة لإثبات إقامة الدرس بلا اسم الإمام ولا فحص اليوم، مفتوحة للزائر ولا تستدعيها أي صفحة
revoke execute on function public.permit_checkin(uuid, text) from anon, authenticated, jl_portal;
-- 3) تسريع مطابقة الأسماء 6.7 مرات بالنتائج نفسها (4742 مقارنة)
create or replace function private.kh_like(a text, b text) returns boolean language plpgsql stable set search_path to 'pg_catalog','public' as $f$
declare x text := public.norm_ar(coalesce(a, '')); y text := public.norm_ar(coalesce(b, '')); xs text := replace(x, ' ', ''); ys text := replace(y, ' ', ''); yw text[]; w text; seen text[] := '{}';
begin
  if x is null then return null; end if;
  if xs = '' then return false; end if;
  if xs = ys then return true; end if;
  if y is null then return null; end if;
  yw := regexp_split_to_array(y, '\s+');
  foreach w in array regexp_split_to_array(x, '\s+') loop
    if length(w) > 2 and w = any (yw) and not w = any (seen) then
      if cardinality(seen) = 1 then return true; end if;
      seen := seen || w;
    end if;
  end loop;
  return false;
end $f$;

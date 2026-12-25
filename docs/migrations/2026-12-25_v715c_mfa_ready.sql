-- v715c (أمر المالك 25/12/2026): التحقق بخطوتين مع استعادة آمنة، جاهز ومطفأ. لا أثر له قبل ملف التفعيل v715d بموافقة المالك.
create table if not exists private.mfa_codes(user_id uuid not null references public.profiles(id), hash text not null, made_at timestamptz not null default now(), used_at timestamptz, primary key (user_id, hash));
create table if not exists private.mfa_tries(user_id uuid not null, at timestamptz not null default now());
alter table private.mfa_codes enable row level security; alter table private.mfa_tries enable row level security; revoke all on private.mfa_codes, private.mfa_tries from public, anon, authenticated;

create or replace function private.mfa_on() returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $$ select coalesce((select (value ->> 'on')::boolean from public.settings where key = 'mfa'), false) $$;
-- من فعّل الخطوة الثانية لا يعمل بكلمة المرور وحدها
create or replace function private.mfa_pass() returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select not private.mfa_on() or coalesce(auth.jwt() ->> 'aal', '') = 'aal2' or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status::text = 'verified') $$;

create or replace function public.mfa_state() returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select case when auth.uid() is null then '{}'::jsonb else jsonb_build_object('on', private.mfa_on(), 'asked', auth.uid() in (private.owner_id(), private.com_head_id()), 'aal2', coalesce(auth.jwt() ->> 'aal', '') = 'aal2',
    'factor', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status::text = 'verified'), 'codes', (select count(*) from private.mfa_codes c where c.user_id = auth.uid() and c.used_at is null)) end $$;

-- عشرة رموز استعادة تُعرض مرة واحدة وتُحفظ بصمتها. إصدار جديد يلغي السابق
create or replace function public.mfa_codes_new() returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public', 'extensions' as $$
declare u uuid := auth.uid(); L text[] := '{}'; c text;
begin
  if u is null or not private.mfa_on() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'فعّل الخطوة الثانية أولًا' using errcode = '42501'; end if;
  delete from private.mfa_codes where user_id = u;
  while cardinality(L) < 10 loop
    c := translate(substr(encode(gen_random_bytes(10), 'hex'), 1, 12), '01', 'xy');   -- 48 بتًا، بلا صفر وواحد لئلا يلتبسا
    if not c = any (L) then L := L || c; insert into private.mfa_codes(user_id, hash) values (u, encode(sha256(convert_to(u::text || ':' || c, 'UTF8')), 'hex')); end if; end loop;
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op) values (u, public.my_role(), 'mfa', u::text, 'codes_new');
  return jsonb_build_object('codes', to_jsonb(L));
end $$;

-- ضاع الجوال: كلمة المرور ثم رمز استعادة. يُلغى الجهاز القديم وحده، ويُطلب ربط جهاز جديد. خمس محاولات في الساعة
create or replace function public.mfa_recover(p_code text) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare u uuid := auth.uid(); h text; ok boolean;
begin
  if u is null or not private.mfa_on() then raise exception 'غير متاح' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('mfa:' || u));
  delete from private.mfa_tries where at < now() - interval '1 day';
  if (select count(*) from private.mfa_tries where user_id = u and at > now() - interval '1 hour') >= 5 then return jsonb_build_object('ok', false, 'msg', 'محاولات كثيرة. انتظر ساعة'); end if;
  h := encode(sha256(convert_to(u::text || ':' || regexp_replace(lower(coalesce(p_code, '')), '[^a-z0-9]', '', 'g'), 'UTF8')), 'hex');
  update private.mfa_codes set used_at = now() where user_id = u and hash = h and used_at is null returning true into ok;
  if ok is null then insert into private.mfa_tries(user_id) values (u); return jsonb_build_object('ok', false, 'msg', 'الرمز غير صحيح أو مستعمل'); end if;
  delete from auth.mfa_factors where user_id = u;
  insert into public.sensitive_audit(actor, tbl, row_key, op) values (u, 'mfa', u::text, 'recovered');
  perform public.notify(private.owner_id(), 'account_request', 'استُعمل رمز استعادة للتحقق بخطوتين', coalesce((select name from public.profiles where id = u), ''), '');
  return jsonb_build_object('ok', true, 'left', (select count(*) from private.mfa_codes where user_id = u and used_at is null));
end $$;

-- ضاع الجوال والرموز معًا: المالك وحده يلغي جهاز موظف، بسبب مكتوب وبعد خطوته الثانية هو. والمالك نفسه يستعيد من لوحة قاعدة البيانات
create or replace function public.mfa_reset(p_uid uuid, p_reason text) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
begin
  if not public.is_owner() or not private.mfa_on() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'لمالك النظام بعد الخطوة الثانية' using errcode = '42501'; end if;
  if p_uid is null or p_uid = auth.uid() or length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'اختر موظفًا واكتب السبب' using errcode = '22023'; end if;
  delete from auth.mfa_factors where user_id = p_uid; delete from private.mfa_codes where user_id = p_uid;
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (auth.uid(), 'admin', 'mfa', p_uid::text, 'reset', jsonb_build_object('_why', btrim(p_reason)));
  return '{"ok":true}'::jsonb;
end $$;
revoke all on function private.mfa_on(), private.mfa_pass() from public, anon, authenticated;
revoke all on function public.mfa_state(), public.mfa_codes_new(), public.mfa_recover(text), public.mfa_reset(uuid, text) from public, anon;
grant execute on function public.mfa_state(), public.mfa_codes_new(), public.mfa_recover(text), public.mfa_reset(uuid, text) to authenticated;

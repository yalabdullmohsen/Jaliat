-- غير مطلوب بقرار المالك 26/12/2026 («ما له داعي»). لا يُطبَّق ولا يُسأل عنه إلا بطلب جديد منه.
-- 10) التحقق بخطوتين (ما زال مطفأ): لا يُفرض على حساب قبل أن يُثبت صاحبه الربط والاستعادة معًا، والفرض يشمل قرارات المالك ورئيس القسم لا الدور وحده (ملف التفعيل v715d)
create table if not exists private.mfa_ready(user_id uuid primary key references public.profiles(id), at timestamptz not null default now());
alter table private.mfa_ready enable row level security; revoke all on private.mfa_ready from public, anon, authenticated;
create or replace function private.mfa_pass() returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select not private.mfa_on() or coalesce(auth.jwt() ->> 'aal', '') = 'aal2' or not exists (select 1 from private.mfa_ready r where r.user_id = auth.uid()) $$;
create or replace function public.mfa_ready(p_code text) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare u uuid := auth.uid();
begin
  if u is null or not private.mfa_on() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'فعّل الخطوة الثانية أولًا' using errcode = '42501'; end if;
  if (select count(*) from private.mfa_tries where user_id = u and at > now() - interval '1 hour') >= 5 then return jsonb_build_object('ok', false, 'msg', 'محاولات كثيرة. انتظر ساعة'); end if;
  if not exists (select 1 from private.mfa_codes where user_id = u and used_at is null and hash = encode(sha256(convert_to(u::text || ':' || regexp_replace(lower(coalesce(p_code, '')), '[^a-z0-9]', '', 'g'), 'UTF8')), 'hex')) then
    insert into private.mfa_tries(user_id) values (u); return jsonb_build_object('ok', false, 'msg', 'ليس من رموزك. اكتبه كما حفظته'); end if;
  insert into private.mfa_ready(user_id) values (u) on conflict (user_id) do update set at = now();
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op) values (u, public.my_role(), 'mfa', u::text, 'enforced');
  return '{"ok":true}'::jsonb;
end $$;
revoke all on function public.mfa_ready(text) from public, anon; grant execute on function public.mfa_ready(text) to authenticated;
select private.fn_patch('public.mfa_recover(text)'::regprocedure, 'delete from auth.mfa_factors where user_id = u;', 'delete from auth.mfa_factors where user_id = u; delete from private.mfa_ready where user_id = u;');
select private.fn_patch('public.mfa_reset(uuid,text)'::regprocedure, 'delete from auth.mfa_factors where user_id = p_uid;', 'delete from auth.mfa_factors where user_id = p_uid; delete from private.mfa_ready where user_id = p_uid;');
select private.fn_patch('public.mfa_state()'::regprocedure, $q$'codes', ($q$, $q$'ready', exists (select 1 from private.mfa_ready r where r.user_id = auth.uid()), 'codes', ($q$);

-- لا يُطبَّق إلا بموافقة صريحة من المالك. لا يفرض شيئًا على حساب قبل أن يربط صاحبه جهازه، ويدخل به، ويحفظ رموز الاستعادة، ويثبت أحدها (private.mfa_ready). ومن لم يفعل يعمل كالمعتاد.
-- الإطفاء الفوري: update public.settings set value='{"on":false}' where key='mfa';
select private.fn_patch('public.my_role()'::regprocedure, 'where id = auth.uid() and active', 'where id = auth.uid() and active and private.mfa_pass()');
select private.fn_patch('public.is_owner()'::regprocedure, 'id = private.owner_id() and active', 'id = private.owner_id() and active and private.mfa_pass()');
select private.fn_patch('public.is_section_head()'::regprocedure, 'auth.uid() = private.com_head_id()', 'auth.uid() = private.com_head_id() and private.mfa_pass()');
select private.fn_patch('public.my_head_dept()'::regprocedure, 'where h.user_id = auth.uid() and h.ended_at is null', 'where h.user_id = auth.uid() and h.ended_at is null and private.mfa_pass()');
select private.fn_patch('private.injaz_assigned_head(text)'::regprocedure, 'auth.uid() is not null and p_dept is not null', 'auth.uid() is not null and private.mfa_pass() and p_dept is not null');
insert into public.settings(key, value) values ('mfa', '{"on":true}') on conflict (key) do update set value = excluded.value;

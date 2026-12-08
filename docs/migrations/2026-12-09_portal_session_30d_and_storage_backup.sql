-- 2026-12-09 (دردشة Supabase): مدة جلسة البوابة 120 ← 30 يومًا + مفتاح دالة نسخ ملفات Storage
-- 1) الجلسات الجديدة 30 يومًا؛ والسارية قُصّرت إلى 30 يومًا من الآن (لم يُسجَّل خروج أحد: 11 جلسة سارية بقيت)
create or replace function public.pa_new_session(a uuid) returns text
language plpgsql security definer set search_path to 'public','extensions' as $function$
declare t text := encode(gen_random_bytes(24),'hex'); begin insert into portal_sessions(token, account_id, expires) values (t, a, now() + interval '30 days'); update portal_accounts set last_login = now(), fails = 0 where id = a; return t; end $function$;
update public.portal_sessions set expires = now() + interval '30 days' where expires > now() + interval '30 days';
-- 2) بصمة مفتاح دالة backup-storage (المفتاح نفسه في Keychain الماك فقط)
create table if not exists private.backup_keys(name text primary key, sha256 text not null, created_at timestamptz default now());
revoke all on private.backup_keys from public, anon, authenticated;
create or replace function public.backup_key_ok(p_hash text) returns boolean
language sql stable security definer set search_path = public, pg_catalog as
$$ select exists(select 1 from private.backup_keys where name = 'storage' and sha256 = lower(p_hash)) $$;
revoke all on function public.backup_key_ok(text) from public, anon, authenticated;
grant execute on function public.backup_key_ok(text) to service_role;
-- دالة Edge «backup-storage» (verify_jwt=false، مصادقة بالمفتاح): تعيد قائمة ملفات Storage بروابط موقّعة 120 ثانية، قراءة فقط.
-- إعداد Auth (لوحة Supabase): الحد الأدنى لكلمة المرور 12 حرفًا (كان 6)، لا يمس كلمات المرور الحالية.

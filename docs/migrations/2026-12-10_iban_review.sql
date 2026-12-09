-- 2026-12-10 (v237): مركز مراجعة البيانات البنكية لأصحاب iban_view فقط.
-- إضافي بالكامل: لا يعدّل أي آيبان ولا أي جدول قائم، ولا يمنح صلاحيات على الجداول القائمة.
--   iban_issue_class(text): تصنيف سبب عدم صلاحية الآيبان (فارغ/محارف غير مسموحة/لا يبدأ بـKW/طول N/صيغة البنك/فشل التحقق الحسابي)؛ null = صالح.
--   iban_review_log: سجل حالات مراجعة يُلحق به فقط (بلا تعديل ولا حذف)، القراءة لأصحاب iban_view في القسم، والإدراج عبر iban_review_mark فقط.
--   iban_review(): security definer، يرفض بلا iban_view أو خارج القسم؛ يعيد لكل رقم مدني فيه خلل (تاريخي أو حالي) التصنيف وآخر 4 أرقام فقط وآخر حالة مراجعة،
--                  ويسجّل القراءة في sensitive_audit (tbl='iban_review', op='read') دون بيانات بنكية.
--   iban_review_mark(cid, status, note): security definer، يتحقق من الصلاحية والقسم وأن الرقم المدني له سجل في القسم، والسبب 3..300 محرف.
-- التراجع:
--   drop function if exists public.iban_review_mark(text, text, text);
--   drop function if exists public.iban_review();
--   drop table if exists public.iban_review_log;
--   drop function if exists public.iban_issue_class(text);

create or replace function public.iban_issue_class(p text)
returns text language sql immutable parallel safe set search_path = public as $$
  select case
    when p is null or btrim(p) = '' then 'فارغ'
    when p ~ '[^A-Za-z0-9]' then 'محارف غير مسموحة'
    when p !~ '^KW' then 'لا يبدأ بـKW'
    when length(p) <> 30 then 'طول ' || length(p)
    when p !~ '^KW[0-9]{2}[A-Z]{4}[0-9A-Z]{22}$' then 'صيغة البنك'
    when not kw_iban_ok(p) then 'فشل التحقق الحسابي'
    else null end $$;
revoke all on function public.iban_issue_class(text) from public, anon;

create table if not exists public.iban_review_log (
  id bigint generated always as identity primary key,
  cid text not null,
  dept text not null default cur_dept(),
  status text not null check (status in ('قيد المراجعة','تم التواصل','صُحّح في السجل الحالي','تم التحقق مع البنك والحساب صحيح رغم فشل الفحص','أخرى')),
  note text not null check (char_length(note) between 3 and 300),
  "by" uuid not null default auth.uid(),
  at timestamptz not null default now()
);
create index if not exists iban_review_log_cid on public.iban_review_log (dept, cid, at desc);
alter table public.iban_review_log enable row level security;
revoke all on public.iban_review_log from public, anon, authenticated;
grant select on public.iban_review_log to authenticated;
drop policy if exists iban_review_log_read on public.iban_review_log;
create policy iban_review_log_read on public.iban_review_log for select to authenticated
  using (has_perm('iban_view') and dept_ok(dept));

create or replace function public.iban_review()
returns table(cid text, name text, hist_reasons text[], hist_rows int, hist_from text, hist_to text, hist_last4 text[],
              cur_exists boolean, cur_reason text, cur_ok boolean, cur_last4 text, bank text, issue text,
              last_status text, last_note text, last_at timestamptz, last_by text, closed boolean)
language plpgsql security definer set search_path = public as $$
declare d text := cur_dept();
begin
  if not has_perm('iban_view') or not dept_ok(d) then
    raise exception 'مراجعة البيانات البنكية لأصحاب صلاحية الاطلاع على الآيبان فقط' using errcode = '42501'; end if;
  insert into sensitive_audit(tbl, row_key, op) values ('iban_review', d, 'read');
  return query
  with h as (
    select r.cid, max(r.name) nm, array_agg(distinct iban_issue_class(r.iban)) rs, count(*)::int n, min(r.month) mf, max(r.month) mt,
           array_agg(distinct r.iban_last4) filter (where r.iban_last4 is not null) l4
      from reward_history r where r.dept = d and not coalesce(r.iban_ok, false) group by r.cid),
  c as (select k.cid from khatib_bank k where k.dept = d and not coalesce(k.iban_ok, false)),
  ids as (select h.cid from h union select c.cid from c),
  lg as (select distinct on (l.cid) l.cid, l.status, l.note, l.at, l."by" from iban_review_log l where l.dept = d order by l.cid, l.at desc, l.id desc)
  select i.cid, coalesce(k.name, h.nm, ''), coalesce(h.rs, '{}'), coalesce(h.n, 0), h.mf, h.mt, coalesce(h.l4, '{}'),
         k.cid is not null, case when k.cid is null then null else iban_issue_class(k.iban) end, coalesce(k.iban_ok, false), k.iban_last4, k.bank, k.issue,
         lg.status, lg.note, lg.at, (select coalesce(p.name, p.username) from profiles p where p.id = lg."by"),
         coalesce(k.iban_ok, false) or lg.status = 'تم التحقق مع البنك والحساب صحيح رغم فشل الفحص'
    from ids i left join h on h.cid = i.cid left join khatib_bank k on k.cid = i.cid and k.dept = d left join lg on lg.cid = i.cid
   order by 18, 2;
end $$;
revoke all on function public.iban_review() from public, anon;
grant execute on function public.iban_review() to authenticated;

create or replace function public.iban_review_mark(p_cid text, p_status text, p_note text)
returns bigint language plpgsql security definer set search_path = public as $$
declare d text := cur_dept(); v bigint; n text := btrim(coalesce(p_note, ''));
begin
  if not has_perm('iban_view') or not dept_ok(d) then
    raise exception 'تسجيل المراجعة لأصحاب صلاحية الاطلاع على الآيبان فقط' using errcode = '42501'; end if;
  if char_length(n) < 3 or char_length(n) > 300 then raise exception 'اكتب سبب الحالة (3 إلى 300 محرف)' using errcode = '22023'; end if;
  if not exists (select 1 from reward_history r where r.dept = d and r.cid = p_cid) and not exists (select 1 from khatib_bank k where k.dept = d and k.cid = p_cid) then
    raise exception 'الرقم المدني ليس في سجلات القسم' using errcode = '22023'; end if;
  insert into iban_review_log(cid, dept, status, note) values (p_cid, d, p_status, n) returning id into v;
  insert into sensitive_audit(tbl, row_key, op) values ('iban_review_log', v::text, 'insert');
  return v;
end $$;
revoke all on function public.iban_review_mark(text, text, text) from public, anon;
grant execute on function public.iban_review_mark(text, text, text) to authenticated;

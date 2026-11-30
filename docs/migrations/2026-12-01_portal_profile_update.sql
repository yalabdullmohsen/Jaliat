-- JL-PROFILE (طلب يوسف 2026-12-01): «تحديث بياناتي» في بوابة إنجاز للشيخ والخطيب: الاسم ورقم الهاتف والرقم المدني، والآيبان للخطيب فقط.
-- القرار: بيانات الهوية والدفع لا يكتبها صاحب الحساب مباشرة؛ يقدّم «طلب تحديث بيانات» (الحالي مقابل الجديد)،
--   ويعتمده موظف القسم من صفحة البوابة في إنجاز (تبويب «تحديث البيانات»)، ولا تُطبَّق القيم إلا عند الموافقة.
-- إضافية فقط: جدول جديد ودوال جديدة وسياسة جديدة، بلا مساس بأي جدول أو دالة قائمة ولا بأي بيانات موجودة.
-- الأمان: صاحب الحساب لا يصل للجدول إطلاقًا (anon بلا صلاحيات)، بل عبر دوال security definer بجلسة البوابة pa_acc،
--   فيقدّم ويقرأ طلبه هو فقط، والرقم المدني والآيبان يعودان له مخفيين إلا آخر 4 خانات. الموظف يقرأ بسياسة dept_com_m،
--   ويعتمد أو يرفض admin/editor فقط (مثل staff_portal_decide). الآيبان يُرفض من الخادم لغير الخطيب.
-- التراجع: 2026-12-01_portal_profile_update.down.sql

begin;

create table if not exists public.portal_profile_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.portal_accounts(id) on delete cascade,
  comm text,
  khatib boolean not null default false,
  old_data jsonb not null default '{}'::jsonb,
  new_data jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reason text,
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists portal_profile_requests_one_pending on public.portal_profile_requests(account_id) where status = 'pending';
create index if not exists portal_profile_requests_created on public.portal_profile_requests(created_at desc);
alter table public.portal_profile_requests enable row level security;
revoke all on table public.portal_profile_requests from anon, authenticated;
grant select on table public.portal_profile_requests to authenticated;
create policy dept_com_m on public.portal_profile_requests for select to authenticated using (dept_ok('com_m') and (select my_role()) is not null);

-- أرقام بالعربية أو الهندية تُحوَّل إلى لاتينية، ثم تُحذف غير الأرقام
create or replace function public.pa_num(t text) returns text language sql immutable set search_path to 'public', 'pg_temp' as $f$
  select regexp_replace(translate(coalesce(t, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[^0-9]', '', 'g') $f$;

-- آيبان كويتي: KW + رقمان + رمز البنك 4 أحرف + 22 حرفًا أو رقمًا (30 خانة)، وباقي القسمة على 97 = 1
create or replace function public.pa_iban_ok(t text) returns boolean language plpgsql immutable set search_path to 'public', 'pg_temp' as $f$
declare i text := upper(regexp_replace(coalesce(t, ''), '\s', '', 'g')); r text; m int := 0; ch text;
begin
  if i !~ '^KW[0-9]{2}[A-Z]{4}[A-Z0-9]{22}$' then return false; end if;
  r := substr(i, 5) || substr(i, 1, 4);
  foreach ch in array regexp_split_to_array(r, '') loop
    if ch ~ '[A-Z]' then m := (m * 100 + ascii(ch) - 55) % 97; else m := (m * 10 + ch::int) % 97; end if;
  end loop;
  return m = 1;
end $f$;

-- هل صاحب هذا الرقم المدني خطيب؟ (أساسي أو احتياط في khatibs، أو له سجل آيبان)
create or replace function public.pa_is_khatib(c text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce(c, '') <> '' and (exists (select 1 from khatibs k where k.data->>'pid' = c or k.data->>'bid' = c) or exists (select 1 from khatib_bank b where b.cid = c)) $f$;

-- فحص قيم الطلب الجديدة: يرجع رسالة الخطأ أو null. الاسم عربي أو لاتيني، الهاتف كويتي 8 أرقام، المدني 12 رقمًا، الآيبان للخطيب فقط
create or replace function public.pa_profile_check(n jsonb, p_khatib boolean) returns text language plpgsql immutable set search_path to 'public', 'pg_temp' as $f$
begin
  if n ? 'name' and (length(n->>'name') < 5 or length(n->>'name') > 80 or n->>'name' !~ '^[؀-ۿA-Za-z .''-]+$' or n->>'name' ~ '[0-9٠-٩۰-۹]' or n->>'name' !~ '[ء-يA-Za-z]') then return 'اكتبوا الاسم كاملاً بحروف عربية أو لاتينية'; end if;
  if n ? 'phone' and n->>'phone' !~ '^[24569][0-9]{7}$' then return 'رقم الهاتف الكويتي 8 أرقام'; end if;
  if n ? 'civil' and n->>'civil' !~ '^[0-9]{12}$' then return 'الرقم المدني 12 رقماً'; end if;
  if n ? 'iban' and not p_khatib then return 'الآيبان للخطيب فقط'; end if;
  if n ? 'iban' and not pa_iban_ok(n->>'iban') then return 'الآيبان غير صحيح: KW ثم 28 خانة (30 خانة)'; end if;
  return null;
end $f$;

create or replace function public.pa_mask(t text) returns text language sql immutable set search_path to 'public', 'pg_temp' as $f$
  select case when coalesce(t, '') = '' then '' when t ~ '^KW' then left(t, 4) || ' •••• ' || right(t, 4) else repeat('•', greatest(length(t) - 4, 0)) || right(t, 4) end $f$;

-- البوابة: بياناتي الحالية (الحساسة مخفية) وآخر طلب تحديث
create or replace function public.portal_me_profile(p_s text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s, true); kh boolean; ib text; q portal_profile_requests;
begin
  if a.role <> 'شيخ' then return jsonb_build_object('ok', false, 'msg', 'هذه الخدمة للشيخ والخطيب'); end if;
  kh := pa_is_khatib(a.civil);
  if kh then select iban into ib from khatib_bank where cid = a.civil; end if;
  select * into q from portal_profile_requests where account_id = a.id order by created_at desc limit 1;
  return jsonb_build_object('ok', true, 'khatib', kh, 'name', a.name, 'phone', a.phone, 'civil', pa_mask(a.civil), 'iban', case when kh then pa_mask(upper(replace(coalesce(ib, ''), ' ', ''))) end,
    'last', case when q.id is null then null else jsonb_build_object('id', q.id, 'status', q.status, 'reason', q.reason, 'at', q.created_at, 'decided_at', q.decided_at,
      'fields', (select coalesce(jsonb_agg(k), '[]') from jsonb_object_keys(q.new_data) k),
      'new', jsonb_build_object('name', q.new_data->>'name', 'phone', q.new_data->>'phone', 'civil', case when q.new_data ? 'civil' then pa_mask(q.new_data->>'civil') end, 'iban', case when q.new_data ? 'iban' then pa_mask(q.new_data->>'iban') end)) end);
end $f$;

-- البوابة: تقديم طلب تحديث (الحقول المتغيرة فقط)، طلب واحد معلّق لكل حساب، و5 طلبات في اليوم حدًا أقصى
create or replace function public.portal_me_profile_request(p_s text, p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s, true); kh boolean; n jsonb := '{}'; o jsonb := '{}'; v text; ib text; m text;
begin
  if a.role <> 'شيخ' then return jsonb_build_object('ok', false, 'msg', 'هذه الخدمة للشيخ والخطيب'); end if;
  kh := pa_is_khatib(a.civil);
  v := regexp_replace(trim(coalesce(p->>'name', '')), '\s+', ' ', 'g');
  if v <> '' and v <> a.name then n := n || jsonb_build_object('name', v); o := o || jsonb_build_object('name', a.name); end if;
  v := pa_num(p->>'phone'); if length(v) = 11 and left(v, 3) = '965' then v := right(v, 8); end if;
  if v <> '' and v <> right(pa_num(a.phone), 8) then n := n || jsonb_build_object('phone', v); o := o || jsonb_build_object('phone', a.phone); end if;
  v := pa_num(p->>'civil');
  if v <> '' and v <> a.civil then n := n || jsonb_build_object('civil', v); o := o || jsonb_build_object('civil', a.civil); end if;
  v := upper(regexp_replace(coalesce(p->>'iban', ''), '\s', '', 'g'));
  if v <> '' then
    if not kh then return jsonb_build_object('ok', false, 'msg', 'الآيبان للخطيب فقط'); end if;
    select upper(replace(coalesce(iban, ''), ' ', '')) into ib from khatib_bank where cid = a.civil;
    if v <> coalesce(ib, '') then n := n || jsonb_build_object('iban', v); o := o || jsonb_build_object('iban', coalesce(ib, '')); end if;
  end if;
  if n = '{}'::jsonb then return jsonb_build_object('ok', false, 'msg', 'لم تغيّروا أي بيان'); end if;
  m := pa_profile_check(n, kh); if m is not null then return jsonb_build_object('ok', false, 'msg', m); end if;
  if exists (select 1 from portal_profile_requests where account_id = a.id and status = 'pending') then return jsonb_build_object('ok', false, 'msg', 'لديكم طلب تحديث قيد المراجعة، ألغوه أولاً لتقديم طلب جديد'); end if;
  if (select count(*) from portal_profile_requests where account_id = a.id and created_at > now() - interval '1 day') >= 5 then return jsonb_build_object('ok', false, 'msg', 'طلبات كثيرة، حاولوا غداً'); end if;
  insert into portal_profile_requests(account_id, comm, khatib, old_data, new_data) values (a.id, a.comm, kh, o, n);
  perform notify_team('portal_profile', 'طلب تحديث بيانات في بوابة إنجاز', a.name || ' · ' || coalesce(a.comm, ''), '#portal', null);
  return jsonb_build_object('ok', true);
end $f$;

create or replace function public.portal_me_profile_cancel(p_s text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s, true);
begin
  update portal_profile_requests set status = 'cancelled', decided_at = now() where account_id = a.id and status = 'pending';
  return jsonb_build_object('ok', found);
end $f$;

-- الموظف: طلبات التحديث (آخر 300) بالقيم كاملة، لمن يقرأ قسم الجاليات
create or replace function public.staff_profile_requests() returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if my_role() is null or not dept_ok('com_m') then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'comm', q.comm, 'khatib', q.khatib, 'name', x.name, 'phone', x.phone, 'civil', x.civil, 'old', q.old_data, 'new', q.new_data,
    'status', q.status, 'reason', q.reason, 'at', q.created_at, 'decided_at', q.decided_at) order by (q.status = 'pending') desc, q.created_at desc), '[]')
    from (select * from portal_profile_requests order by created_at desc limit 300) q join portal_accounts x on x.id = q.account_id);
end $f$;

-- الموظف: اعتماد أو رفض. عند الاعتماد تُطبَّق القيم على حسابات الشخص (بالرقم المدني نفسه)، وللخطيب على سجل الآيبان وكشف الخطباء
create or replace function public.staff_profile_decide(p_id uuid, p_ok boolean, p_reason text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare q portal_profile_requests; a portal_accounts; n jsonb; m text; c0 text; c1 text; kh boolean;
begin
  if coalesce(my_role(), '') not in ('admin', 'editor') or not dept_ok('com_m') then raise exception 'غير مصرح'; end if;
  select * into q from portal_profile_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'الطلب غير موجود أو تمت معالجته'; end if;
  if not p_ok then
    if coalesce(trim(p_reason), '') = '' then raise exception 'اكتب سبب الرفض'; end if;
    update portal_profile_requests set status = 'rejected', reason = left(trim(p_reason), 300), decided_by = auth.uid(), decided_at = now() where id = p_id;
    return jsonb_build_object('ok', true);
  end if;
  select * into a from portal_accounts where id = q.account_id;
  if not found or not a.active or a.role <> 'شيخ' then raise exception 'الحساب غير مفعّل'; end if;
  n := q.new_data; c0 := a.civil; c1 := coalesce(n->>'civil', c0); kh := pa_is_khatib(c0);
  m := pa_profile_check(n, kh); if m is not null then raise exception '%', m; end if;
  if c1 <> c0 then
    if exists (select 1 from portal_accounts x where x.civil = c1 and x.comm in (select y.comm from portal_accounts y where y.civil = c0)) then raise exception 'الرقم المدني الجديد مسجّل لحساب آخر في الجالية نفسها'; end if;
    if kh and exists (select 1 from khatib_bank where cid = c1) then raise exception 'الرقم المدني الجديد له سجل آيبان آخر، راجع سجل الآيبان'; end if;
  end if;
  update portal_accounts set name = coalesce(n->>'name', name), phone = coalesce(n->>'phone', phone), civil = c1 where civil = c0 and role = 'شيخ';
  if kh then
    if c1 <> c0 then
      update khatib_bank set cid = c1, updated_at = now(), updated_by = auth.uid() where cid = c0;
      update khatibs set data = data || jsonb_build_object('pid', c1) where data->>'pid' = c0;
      update khatibs set data = data || jsonb_build_object('bid', c1) where data->>'bid' = c0;
    end if;
    if n ? 'phone' then
      update khatibs set data = data || jsonb_build_object('pph', n->>'phone') where data->>'pid' = c1;
      update khatibs set data = data || jsonb_build_object('bph', n->>'phone') where data->>'bid' = c1;
    end if;
    if n ? 'name' then update khatib_bank set name = n->>'name', updated_at = now(), updated_by = auth.uid() where cid = c1; end if;
    if n ? 'iban' then
      insert into khatib_bank(cid, name, iban, bank, updated_at, updated_by, issue)
      values (c1, coalesce(n->>'name', a.name), n->>'iban', case substr(n->>'iban', 5, 4) when 'KFHO' then 'بيت التمويل الكويتي' when 'COMB' then 'البنك التجاري' when 'NBOK' then 'بنك الكويت الوطني' when 'GULB' then 'بنك الخليج' when 'KWIB' then 'بنك الكويت الدولي' when 'BRGN' then 'بنك برقان' when 'BBYN' then 'بنك بوبيان' when 'WRBA' then 'بنك وربة' when 'ABKK' then 'البنك الأهلي' end, now(), auth.uid(), null)
      on conflict (cid) do update set iban = excluded.iban, bank = coalesce(excluded.bank, khatib_bank.bank), issue = null, updated_at = now(), updated_by = auth.uid();
    end if;
  end if;
  update portal_profile_requests set status = 'approved', decided_by = auth.uid(), decided_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'phone', coalesce(n->>'phone', a.phone), 'name', coalesce(n->>'name', a.name));
end $f$;

revoke all on function public.pa_is_khatib(text), public.portal_me_profile(text), public.portal_me_profile_request(text, jsonb), public.portal_me_profile_cancel(text), public.staff_profile_requests(), public.staff_profile_decide(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.portal_me_profile(text), public.portal_me_profile_request(text, jsonb), public.portal_me_profile_cancel(text) to anon, authenticated;
grant execute on function public.staff_profile_requests(), public.staff_profile_decide(uuid, boolean, text) to authenticated;

commit;

-- P0-H3b (v250): إقفال أشهر المكافآت التاريخية المستوردة 2024-01..2026-07 (موافقة المالك المبدئية 10/12/2026).
-- لا تُنشأ صفوف reward_approvals، ولا اسم معتمد ولا تاريخ اعتماد: الوسم «مستوردة ومقفلة للتعديل» في جدول منفصل reward_month_status.
-- المرجع الثابت reward_history_baseline (يُلحق به فقط): الشهر والعدد والإجمالي وsha256 للصفوف المرتبة ووقت الالتقاط.
-- شرط الإقفال: مجموع النطاق 2284 صفًا و158,240 د.ك، وكل شهر سليم (صفوف>0، لا مبلغ سالب أو فارغ، لا تكرار للرقم المدني، قسم com_m)؛
--   أي اختلاف في المجموع → لا يُقفل شيء ويُدرج كل شهر «يحتاج مراجعة»؛ وأي شهر غير سليم → لا يُقفل ويُدرج «يحتاج مراجعة».
-- لا شيء لفبراير 2026 (لا سجلات) ولا 08..11/2026.
-- بعد الإقفال: reward_history_lock يرفض أي إدراج/تعديل/حذف في شهر مقفل (اعتماد) أو مستورد-مقفل، إلا داخل reward_adjust
--   (للمدير، بسبب إلزامي، وتُحفظ القيم قبل/بعد في reward_adjustments)؛ وreward_approve يرفض الشهر المستورد-المقفل.

create table if not exists public.reward_history_baseline (
  id bigserial primary key, month text not null, dept text not null, rows_n int not null, total numeric not null,
  sha256 text not null, captured_at timestamptz not null default now(), captured_by text not null default current_user, note text);
create table if not exists public.reward_month_status (
  month text not null, dept text not null, status text not null check (status in ('imported_locked','needs_review')),
  baseline_id bigint references public.reward_history_baseline(id), note text,
  set_at timestamptz not null default now(), set_by text not null default current_user, primary key (month, dept));

alter table public.reward_history_baseline enable row level security;
alter table public.reward_month_status enable row level security;
revoke all on table public.reward_history_baseline from anon, authenticated;
revoke all on table public.reward_month_status from anon, authenticated;
grant select on table public.reward_history_baseline to authenticated;
grant select on table public.reward_month_status to authenticated;
create policy rhb_admin_read on public.reward_history_baseline for select to authenticated using ((select my_role()) = 'admin' and dept_ok(dept));
create policy rms_staff_read on public.reward_month_status for select to authenticated using ((select my_role()) is not null and dept_ok(dept));

-- يُلحق به فقط: لا تعديل ولا حذف لأي دور (حتى الدوال).
create or replace function public.p0_append_only() returns trigger language plpgsql as $$
begin raise exception 'الجدول % للإلحاق فقط: لا تعديل ولا حذف', tg_table_name using errcode = '42501'; end $$;
drop trigger if exists rhb_append_only on public.reward_history_baseline;
create trigger rhb_append_only before update or delete on public.reward_history_baseline for each row execute function public.p0_append_only();
drop trigger if exists rhb_no_truncate on public.reward_history_baseline;
create trigger rhb_no_truncate before truncate on public.reward_history_baseline for each statement execute function public.p0_append_only();

-- بصمة شهر: sha256 لصفوف الشهر مرتبة بالرقم المدني (كل الأعمدة المالية بما فيها الآيبان، والناتج بصمة فقط).
create or replace function public.reward_month_sha(p_month text, p_dept text) returns text
language sql stable security definer set search_path to 'public', 'extensions' as $$
  select encode(extensions.digest(coalesce(string_agg(concat_ws('|', h.cid, h.name, h.bank, h.iban, h.count::text, h.amount::text, h.source), E'\n' order by h.cid, h.id), ''), 'sha256'), 'hex')
  from reward_history h where h.month = p_month and h.dept = p_dept $$;
revoke all on function public.reward_month_sha(text, text) from public, anon, authenticated;

do $$
declare n int; s numeric; m record; b bigint; ok boolean;
begin
  select count(*), coalesce(sum(amount), 0) into n, s from reward_history where month between '2024-01' and '2026-07';
  ok := (n = 2284 and s = 158240);
  for m in select h.month, h.dept, count(*) rows_n, sum(h.amount) total,
                  bool_and(h.amount is not null and h.amount >= 0 and h.count >= 0) vals_ok, count(distinct h.cid) = count(*) uniq_ok
             from reward_history h where h.month between '2024-01' and '2026-07' group by 1, 2 order by 1 loop
    insert into reward_history_baseline(month, dept, rows_n, total, sha256, note)
      values (m.month, m.dept, m.rows_n, m.total, reward_month_sha(m.month, m.dept),
              'P0 v250: التقاط قبل الإقفال؛ مجموع النطاق ' || n || ' صفًا / ' || s || ' د.ك') returning id into b;
    if ok and m.vals_ok and m.uniq_ok and m.dept = 'com_m' and m.month <> '2026-02' then
      insert into reward_month_status(month, dept, status, baseline_id, note)
        values (m.month, m.dept, 'imported_locked', b, 'مستوردة ومقفلة للتعديل (P0 v250)') on conflict (month, dept) do nothing;
    else
      insert into reward_month_status(month, dept, status, baseline_id, note)
        values (m.month, m.dept, 'needs_review', b, 'يحتاج مراجعة: ' || case when not ok then 'مجموع النطاق لا يطابق 2284/158240' else 'فحص الشهر' end)
        on conflict (month, dept) do nothing;
    end if;
  end loop;
end $$;

-- الحارس: شهر معتمد مقفل أو مستورد مقفل.
create or replace function public.reward_month_locked(p_month text, p_dept text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from reward_approvals a where a.month = p_month and a.dept = p_dept and a.locked)
      or exists (select 1 from reward_month_status s where s.month = p_month and s.dept = p_dept and s.status = 'imported_locked') $$;
revoke all on function public.reward_month_locked(text, text) from public, anon;
grant execute on function public.reward_month_locked(text, text) to authenticated;

create or replace function public.reward_history_lock()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare m text := coalesce(new.month, old.month); d text := coalesce(new.dept, old.dept);
begin
  if coalesce(current_setting('app.reward_adjust', true), '') <> 'on' and reward_month_locked(m, d) then
    raise exception 'كشف % مقفل؛ التصحيح بقيد تسوية من المدير', m using errcode = '42501';
  end if;
  -- التعديل المسموح داخل reward_adjust: تعديل صف موجود فقط في نفس الشهر والقسم (لا نقل بين الأشهر).
  if tg_op = 'UPDATE' and (new.month is distinct from old.month or new.dept is distinct from old.dept) and reward_month_locked(old.month, old.dept) then
    raise exception 'لا يُنقل سجل من شهر مقفل' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

create or replace function public.reward_adjust(p_month text, p_cid text, p_count integer, p_amount numeric, p_reason text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare d text := cur_dept(); o reward_history; b jsonb; a jsonb;
begin
  if coalesce(my_role(),'') <> 'admin' then raise exception 'قيد التسوية للمدير فقط' using errcode = '42501'; end if;
  if not dept_ok(d) or d <> 'com_m' then raise exception 'غير مصرح لهذا القسم' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason,''))) < 5 then raise exception 'اكتب سبب التسوية'; end if;
  if not reward_month_locked(p_month, d) then raise exception 'الشهر % غير مقفل؛ لا حاجة لقيد تسوية', p_month; end if;
  if p_count < 0 or p_amount < 0 then raise exception 'قيم غير صالحة'; end if;
  perform pg_advisory_xact_lock(hashtext('reward_approve:' || d || ':' || p_month));
  select * into o from reward_history where month = p_month and cid = p_cid and dept = d for update;
  if not found then raise exception 'لا يوجد سجل لهذا الخطيب في الشهر'; end if;
  b := jsonb_build_object('count', o.count, 'amount', o.amount);
  a := jsonb_build_object('count', p_count, 'amount', p_amount);
  perform set_config('app.reward_adjust', 'on', true);
  update reward_history set count = p_count, amount = p_amount where id = o.id;
  perform set_config('app.reward_adjust', '', true);
  insert into reward_adjustments(month, cid, dept, before, after, reason) values (p_month, p_cid, d, b, a, btrim(p_reason));
  update reward_approvals set note = coalesce(note || ' | ', '') || 'تسوية ' || to_char(now(), 'YYYY-MM-DD') where month = p_month and dept = d and locked;
  return jsonb_build_object('before', b, 'after', a);
end $$;

-- reward_approve: رفض صريح للشهر المستورد المقفل (الحارس يرفضه أيضًا) — بقية المنطق كما هو.
do $$ declare src text; begin
  select pg_get_functiondef('public.reward_approve(text, jsonb)'::regprocedure) into src;
  if position('imported_locked' in src) = 0 then
    src := replace(src, 'perform pg_advisory_xact_lock(hashtext(''reward_approve:'' || d || '':'' || p_month));',
      'perform pg_advisory_xact_lock(hashtext(''reward_approve:'' || d || '':'' || p_month));' || E'\n' ||
      '  if exists (select 1 from reward_month_status s where s.month = p_month and s.dept = d and s.status = ''imported_locked'') then' || E'\n' ||
      '    raise exception ''كشف % مستورد ومقفل للتعديل؛ التصحيح بقيد تسوية من المدير'', p_month using errcode = ''42501''; end if;');
    execute src;
  end if; end $$;

-- التراجع (بقرار صريح فقط): يفك الإقفال التاريخي.
-- drop trigger ... ; delete from reward_month_status where status = 'imported_locked';  (الجدول المرجعي reward_history_baseline يبقى: للإلحاق فقط)
-- وإعادة reward_history_lock/reward_adjust/reward_approve من 2026-12-10_p0_00_snapshot.sql (تعريفاتها السابقة موثقة هناك).

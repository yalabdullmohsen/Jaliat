-- One internal sign-off, attributable to the active department head or the sole system owner.
-- This migration does not approve, pay, delete, or rewrite any historical record.
begin;
set local lock_timeout='3s';
do $$ begin
 if md5(pg_get_functiondef('public.injaz_approval_policy()'::regprocedure))<>'acd07d42aef8b6a9cf6c95bdacf46335'
 or md5(pg_get_functiondef('public.reward_approve_capacity()'::regprocedure))<>'6496cfd2c5c17b065cfe51e5dfff4435'
 or md5(pg_get_functiondef('public.reward_approve(text,jsonb)'::regprocedure))<>'a5b6bebcae58c746edc8643e112badd8'
 or md5(pg_get_functiondef('public.reward_approvals_guard()'::regprocedure))<>'0ed30909dad556c3baa3c16d8454109c'
 or md5(pg_get_functiondef('public.sermon_correction_decide(bigint[],boolean,text)'::regprocedure))<>'7e5a8c12e4bf6d9a3e2d0b245285b370'
 then raise exception 'Existing approval contracts changed; review the release baseline.'; end if;
end $$;
create or replace function private.injaz_official_approver_role(p_dept text)
returns text language sql stable security definer set search_path=pg_catalog,public as $f$
 select case
  when auth.uid() is null or p_dept is null or p_dept is distinct from public.cur_dept_strict()
    or not coalesce(p_dept=any(public.jl_secs()),false) or not coalesce(public.dept_ok(p_dept),false) then null::text
  when public.my_role()='admin' and coalesce(public.is_owner(),false) then 'system_admin'::text
  when private.injaz_assigned_head(p_dept) then 'section_head'::text
  else null::text end
$f$;
revoke all on function private.injaz_official_approver_role(text) from public,anon,authenticated;
create or replace function private.injaz_can_officially_approve(p_dept text)
returns boolean language sql stable security definer set search_path=pg_catalog,public as $f$
 select private.injaz_official_approver_role(p_dept) is not null
$f$;
revoke all on function private.injaz_can_officially_approve(text) from public,anon,authenticated;

create or replace function public.injaz_approval_policy()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public as $f$
declare d text:=public.cur_dept_strict();
begin
 if auth.uid() is null or public.my_role() is null or d is null or not coalesce(d=any(public.jl_secs()),false) or not coalesce(public.dept_ok(d),false)
 then raise exception 'اختر قسمًا متاحًا لحسابك.' using errcode='42501'; end if;
 return jsonb_build_object('dept',d,'required',true,
   'can_approve',private.injaz_can_officially_approve(d),
   'approver_role',private.injaz_official_approver_role(d),'head_available',exists(
     select 1 from public.dept_heads h join public.profiles p on p.id=h.user_id
      where h.dept=d and h.ended_at is null and p.dept=d and p.active and p.role in ('editor','admin')));
end
$f$;
revoke all on function public.injaz_approval_policy() from public,anon,authenticated;
grant execute on function public.injaz_approval_policy() to authenticated;

create or replace function public.reward_approve_capacity()
returns text language sql stable security definer set search_path=pg_catalog,public as $f$
 select private.injaz_official_approver_role('com_m')
$f$;
CREATE OR REPLACE FUNCTION public.reward_approve(p_month text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare me uuid := auth.uid(); r text := public.my_role(); d text := public.cur_dept_strict(); cap text;
        c jsonb; bad text[] := '{}'; e jsonb; x jsonb; q record; n int := 0; tot numeric := 0; ver int; at_ts timestamptz := now();
        decl_n int := 0; decl_tot numeric := 0; calc_n int; calc_tot numeric; nm text; shape_ok boolean := true;
        tnow timestamptz := public.reward_clock(); why text; tok text;
begin
  -- (1) الهوية والصفة
  if me is null or r is null then raise exception 'غير مصرح بالاعتماد' using errcode = '42501'; end if;
  if d is null then raise exception 'حدّد القسم أولًا' using errcode = '42501'; end if;
  if not public.dept_ok(d) or d <> 'com_m' then raise exception 'غير مصرح لهذا القسم' using errcode = '42501'; end if;
  cap := public.reward_approve_capacity();
  if cap is null then
    raise exception 'الاعتماد النهائي للكشف لرئيس القسم المعيّن أو مدير النظام فقط؛ المحرر يُعدّ الكشف ويراجعه ولا يعتمده'
      using errcode = '42501'; end if;
  -- (2) الشهر
  if p_month is null or p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'شهر غير صالح' using errcode = '22023'; end if;
  if p_month < public.reward_first_live_month() then
    raise exception 'كشف % تاريخي؛ لا اعتماد لأي شهر قبل %', p_month, public.reward_first_live_month() using errcode = '42501'; end if;
  why := public.reward_month_open_reason(p_month, tnow);   -- NULL = الشهر انتهى بتوقيت الكويت
  if p_month > to_char(tnow at time zone 'Asia/Kuwait', 'YYYY-MM') then raise exception '%', why using errcode = '42501'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'لا صفوف للاعتماد' using errcode = '22023'; end if;
  if jsonb_array_length(p_rows) > 3000 then raise exception 'عدد الصفوف أكبر من المسموح' using errcode = '22023'; end if;
  -- (3) القفل: يتعارض مع كتابة الخطب في الشهر نفسه (sermons_guard) ومع أي اعتماد/تسوية أخرى
  perform pg_advisory_xact_lock(hashtext('reward_approve:' || d || ':' || p_month));
  if exists (select 1 from public.reward_month_status s where s.month = p_month and s.dept = d) then
    raise exception 'كشف % مستورد ومقفل للتعديل (أو بانتظار مراجعة)؛ لا يُعتمد', p_month using errcode = '42501'; end if;
  if public.reward_month_locked(p_month, d) then
    raise exception 'كشف % معتمد ومقفل؛ التصحيح بقيد تسوية من المدير', p_month using errcode = '42501'; end if;
  -- (4) الحساب الخادمي
  c := public.reward_sheet_compute(p_month, d);
  select coalesce(array_agg(v), '{}') into bad from jsonb_array_elements_text(c->'issues') v;
  calc_n := jsonb_array_length(c->'rows'); calc_tot := (c->>'total')::numeric;
  -- (5) مطابقة الكشف المصرَّح به من المتصفح مع المحسوب (لا يُكتب منه شيء)
  for e in select value from jsonb_array_elements(p_rows) loop
    if jsonb_typeof(e) <> 'object' or coalesce(e->>'cid', '') !~ '^\d{12}$'
       or coalesce(e->>'count', '') !~ '^\d{1,4}$' or coalesce(e->>'amount', '') !~ '^\d{1,7}(\.\d{1,3})?$' then
      shape_ok := false; bad := bad || ('صف غير صالح في الكشف (رقم مدني أو عدد أو مبلغ): ' || left(coalesce(e->>'name', e->>'cid', '؟'), 40));
      continue;
    end if;
    decl_n := decl_n + 1; decl_tot := decl_tot + (e->>'amount')::numeric;
    nm := left(coalesce(nullif(e->>'name', ''), e->>'cid'), 40);
    if e ? 'month' and e->>'month' is distinct from p_month then bad := bad || ('شهر غير مطابق في صف: ' || nm); end if;
    if e ? 'dept' and e->>'dept' is distinct from d then bad := bad || ('قسم غير مطابق في صف: ' || nm); end if;
    select value into x from jsonb_array_elements(c->'rows') where value->>'cid' = e->>'cid';
    if not found then bad := bad || ('سجل زائد غير مستحق (لا خطب له في سجل الشهر): ' || nm); continue; end if;
    if (e->>'count')::int <> (x->>'count')::int then
      bad := bad || ('عدد خطب غير مطابق: ' || nm || ' (في الكشف ' || (e->>'count') || ' وفي سجل الخطب ' || (x->>'count') || ')'); end if;
    if (e->>'amount')::numeric <> (x->>'amount')::numeric then
      bad := bad || ('مبلغ غير مطابق: ' || nm || ' (في الكشف ' || (e->>'amount') || ' والمحسوب ' || (x->>'amount') || ')'); end if;
    if e ? 'iban' and coalesce(e->>'iban', '') <> '' and e->>'iban' is distinct from x->>'iban' then
      bad := bad || ('الآيبان في الكشف لا يطابق سجل البنك: ' || nm); end if;
  end loop;
  for q in select v->>'cid' cid, count(*) k from jsonb_array_elements(p_rows) v where jsonb_typeof(v) = 'object' group by 1 having count(*) > 1 order by 1 loop
    bad := bad || ('تكرار شخص في الكشف: ' || q.cid || ' (' || q.k || ' مرات)');
  end loop;
  for q in select v->>'cid' cid, v->>'name' name from jsonb_array_elements(c->'rows') v
            where not exists (select 1 from jsonb_array_elements(p_rows) w where jsonb_typeof(w) = 'object' and w->>'cid' = v->>'cid') order by 1 loop
    bad := bad || ('مستحق غير مدرج في الكشف: ' || left(q.name, 40));
  end loop;
  if shape_ok and (decl_n <> calc_n or decl_tot <> calc_tot) then
    bad := bad || ('العدد والإجمالي غير مطابقين للمحسوب (في الكشف ' || decl_n || ' خطيبًا / ' || decl_tot || ' د.ك، والمحسوب ' || calc_n || ' / ' || calc_tot || ')'); end if;
  if array_length(bad, 1) > 0 then
    raise exception 'تعذّر الاعتماد (% ملاحظة): %', array_length(bad, 1),
      array_to_string(bad[1:10], '؛ ') || case when array_length(bad, 1) > 10 then '؛ …' else '' end using errcode = '22023'; end if;
  -- (5ب) الشهر الجاري: الكشف سليم لكن الاعتماد النهائي لا يُفتح قبل انتهاء الشهر بتوقيت الكويت (المراجعة متاحة قبل ذلك)
  if why is not null then raise exception '%', why using errcode = '42501'; end if;
  -- (6) الكتابة من المحسوب وحده
  insert into public.reward_history(month, cid, name, bank, iban, count, amount, source, created_by, dept)
    select p_month, v->>'cid', v->>'name', v->>'bank', v->>'iban', (v->>'count')::int, (v->>'amount')::numeric, 'system', me, d
      from jsonb_array_elements(c->'rows') v;
  get diagnostics n = row_count;
  select coalesce(sum(h.amount), 0) into tot from public.reward_history h where h.month = p_month and h.dept = d;
  if n <> calc_n or tot <> calc_tot or n <> decl_n or tot <> decl_tot then
    raise exception 'العدد والإجمالي المحفوظان لا يطابقان المحسوب؛ أُلغي الاعتماد'; end if;
  select coalesce(max(a.version), 0) + 1 into ver from public.reward_approvals a where a.month = p_month and a.dept = d;
  -- علامة سياق لهذا النداء وحده: عشوائية (244 بت)، تُكتب حيث لا تصل أدوار التطبيق، يطابقها الحارس ra_guard، ثم تُمسح فورًا.
  tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into private.enjaz_fin_ctx(txid, token, month, dept) values (txid_current(), tok, p_month, d)
    on conflict (txid) do update set token = excluded.token, month = excluded.month, dept = excluded.dept, at = now();
  perform set_config('app.reward_approve_token', tok, true);
  insert into public.reward_approvals(month, dept, version, approved_by, approved_at, rows_n, total, locked, recon, note)
    values (p_month, d, ver, me, at_ts, n, tot, true, '[]'::jsonb,
            case when cap='system_admin' then 'اعتماد نهائي: مدير النظام' else 'اعتماد نهائي: رئيس القسم' end);
  perform set_config('app.reward_approve_token', '', true);
  delete from private.enjaz_fin_ctx where txid = txid_current();
  insert into public.sensitive_audit(actor, tbl, row_key, op, new_v)
    values (me, 'reward_approvals', d || ':' || p_month || ':v' || ver, 'approve',
            jsonb_build_object('rows', n, 'sermons', c->'sermons', 'rate', c->'rate', 'capacity', cap, 'approved_at', at_ts, 'computed', 'server'));
  return jsonb_build_object('month', p_month, 'rows', n, 'total', tot, 'version', ver, 'recon', 0,
                            'approved_by', me, 'approved_at', at_ts, 'capacity', cap);
end $function$;
CREATE OR REPLACE FUNCTION public.reward_approvals_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if tg_op in ('UPDATE', 'DELETE') and coalesce(current_setting('app.enjaz_unlock', true), '') = 'owner-approved' and current_user in ('postgres', 'supabase_admin') then
    insert into public.sensitive_audit(actor, tbl, row_key, op, old_v, new_v)
      values (auth.uid(), 'reward_approvals', coalesce(old.dept, new.dept) || ':' || coalesce(old.month, new.month), 'owner_' || lower(tg_op),
              case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    raise exception 'لا يُحذف سجل اعتماد كشف (%)؛ فك الإقفال بقرار صريح من المالك فقط', old.month using errcode = '42501'; end if;
  if tg_op = 'INSERT' then
    -- (طلب المالك 1) الإدراج مقبول فقط من داخل reward_approve: الدالة تكتب علامة عشوائية لهذا النداء في private.enjaz_fin_ctx (لا تصل إليه
    -- أدوار التطبيق) وفي متغير محلي للمعاملة، والحارس يطابقهما مع رقم المعاملة والشهر والقسم؛ ثم تمسح الدالة العلامة. كون المنفّذ postgres لا يكفي.
    if current_user <> 'postgres' or not public.reward_approve_ctx_ok(new.month, new.dept) then
      raise exception 'سجل الاعتماد يُكتب من داخل دالة الاعتماد النهائي فقط؛ لا إدراج مباشر' using errcode = '42501'; end if;
    if new.approved_by is distinct from auth.uid() or not private.injaz_can_officially_approve(new.dept) then
      raise exception 'الاعتماد النهائي لرئيس القسم المعيّن أو مدير النظام فقط' using errcode='42501';
    end if;
    return new;
  end if;
  if (new.id, new.month, new.dept, new.version, new.approved_by, new.approved_at, new.rows_n, new.total, new.locked, new.recon)
     is distinct from (old.id, old.month, old.dept, old.version, old.approved_by, old.approved_at, old.rows_n, old.total, old.locked, old.recon) then
    raise exception 'لا يُعدَّل سجل اعتماد كشف (%)؛ المسموح ملاحظة التسوية فقط', old.month using errcode = '42501'; end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.sermon_correction_decide(p_ids bigint[], p_approve boolean, p_note text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c record; s record; n int := 0; d text := public.cur_dept_strict();
begin
  if not private.injaz_can_officially_approve(d) then raise exception 'اعتماد تصحيح الخطبة لرئيس القسم المعيّن أو مدير النظام فقط' using errcode = '42501'; end if;
  if p_approve is null then raise exception 'اختر الاعتماد أو الرفض' using errcode='22023'; end if;
  for c in select * from sermon_corrections where id = any(p_ids) and status = 'pending' and dept = d for update loop
    if p_approve then
      select * into s from sermons where id = c.sermon_id and dept = d for update;
      if not found then raise exception 'سجل الخطبة غير موجود في قسمك؛ لم يُعتمد التصحيح' using errcode='22023'; end if;
      if found then
        insert into sermons_cancelled(id, row_data, fri, kh_id, amount, dept, reason, correction_id, requested_by, approved_by)
          values (s.id, to_jsonb(s), s.fri, s.kh_id, s.amount, s.dept, c.reason, c.id, c.requested_by, auth.uid());
        perform set_config('app.sermon_corr', 'on', true);
        delete from sermons where id = s.id;
        perform set_config('app.sermon_corr', '', true);
      end if;
    end if;
    update sermon_corrections set status = case when p_approve then 'approved' else 'rejected' end,
      decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(coalesce(p_note,'')), '') where id = c.id;
    n := n + 1;
  end loop;
  return n;
end $function$;
revoke all on function public.reward_approve_capacity() from public,anon,authenticated;
revoke all on function public.reward_approve(text,jsonb) from public,anon;
revoke all on function public.sermon_correction_decide(bigint[],boolean,text) from public,anon;
update public.sla_rules set owner_role='رئيس القسم أو مدير النظام'
where dept='com_m' and key in ('rewards.approve','sc.decide') and owner_role='رئيس القسم';
update public.sla_rules set label='قرار رئيس القسم أو مدير النظام في طلب تصحيح سجل خطبة'
where dept='com_m' and key='sc.decide' and label='قرار رئيس القسم في طلب تصحيح سجل خطبة';
commit;

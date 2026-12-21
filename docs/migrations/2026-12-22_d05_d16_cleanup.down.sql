-- تراجع D-05 وD-16: يعيد الجداول الـ25 من الأرشيف بأعمدتها وبياناتها، والدوال العشر بنصها وصلاحياتها.
set check_function_bodies = off;
do $do$
declare r record; d text; s text;
begin
  for r in select * from private.archive_d05 order by tbl loop
    if to_regclass('private.' || quote_ident(r.tbl)) is not null then continue; end if;
    select string_agg(format('%I %s', c->>'c', c->>'t'), ', ' order by o) into d from jsonb_array_elements(r.cols) with ordinality x(c, o);
    execute format('create table private.%I (%s)', r.tbl, d);
    execute format('alter table private.%I enable row level security', r.tbl);
    execute format('insert into private.%1$I select t.* from private.archive_d05 a, jsonb_populate_recordset(null::private.%1$I, a.rows) t where a.tbl = %1$L', r.tbl);
    execute format('select md5(coalesce(string_agg(to_jsonb(t)::text, chr(10) order by to_jsonb(t)::text), '''')) from private.%I t', r.tbl) into s;
    if s is distinct from r.sum then raise exception 'restore mismatch: %', r.tbl; end if;
  end loop;
end $do$;
CREATE OR REPLACE FUNCTION private.name_tok(t text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select coalesce(array_agg(w order by o), '{}') from regexp_split_to_table(regexp_replace(regexp_replace(regexp_replace(translate(coalesce(public.norm_ar(t), ''), 'ؤئء.-_/', 'وي    '), '^\s*((الشيخ|شيخ|حافظ|مولانا|الاستاذ|السيد|الاخ|الاخت|الدكتور|الفاضل|الفاضله)\s+)+', ''), '(^|\s)(عبد|ابو|ابن|بن)\s+(?=\S)', '\1\2', 'g'), '\s+', ' ', 'g'), ' ') with ordinality z(w, o) where length(w) > 1 $function$;
revoke all on function private.name_tok(text) from public, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.finance_totals(p_from text, p_to text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare d text; m0 date; m1 date; res jsonb;
begin
  if not public.reward_can_amount() then
    raise exception 'المبالغ لمدير القسم أو لمن مُنح صلاحية الاطلاع على المبالغ' using errcode = '42501'; end if;
  d := public.cur_dept_strict();
  if d is null then raise exception 'القسم غير محدد' using errcode = '42501'; end if;
  if coalesce(p_from, '') !~ '^\d{4}-(0[1-9]|1[0-2])$' or coalesce(p_to, '') !~ '^\d{4}-(0[1-9]|1[0-2])$' or p_from > p_to then
    raise exception 'نطاق أشهر غير صالح' using errcode = '22023'; end if;
  m0 := (p_from || '-01')::date; m1 := ((p_to || '-01')::date + interval '1 month')::date;
  if m1 > m0 + interval '36 months' then raise exception 'النطاق أطول من 36 شهرًا' using errcode = '22023'; end if;
  if not exists (select 1 from public.sensitive_audit a where a.tbl = 'reward_history' and a.row_key = 'totals:' || d
                   and a.op = 'read' and a.actor = auth.uid() and a.at > now() - interval '1 day') then
    insert into public.sensitive_audit(actor, tbl, row_key, op) values (auth.uid(), 'reward_history', 'totals:' || d, 'read');
  end if;
  with months as (select to_char(g, 'YYYY-MM') ym from generate_series(m0::timestamp, (m1 - 1)::timestamp, interval '1 month') g),
  rh as (select h.month, count(*)::int n, count(distinct h.cid)::int khatibs, coalesce(sum(h.amount), 0) total, coalesce(sum(h.count), 0)::int cnt,
                count(*) filter (where not coalesce(h.iban_ok, false))::int bad_iban
           from public.reward_history h where h.dept = d and h.month >= p_from and h.month <= p_to group by h.month),
  bk as (select x.month, jsonb_object_agg(x.bank, jsonb_build_object('n', x.n, 'total', x.total) order by x.bank) banks
           from (select h.month, coalesce(nullif(btrim(h.bank), ''), 'غير محدد') bank, count(*)::int n, sum(h.amount) total
                   from public.reward_history h where h.dept = d and h.month >= p_from and h.month <= p_to group by 1, 2) x group by x.month),
  sm as (select to_char(s.fri, 'YYYY-MM') as month, count(*)::int n, coalesce(sum(s.amount), 0) amount
           from public.sermons s where s.dept = d and s.fri >= m0 and s.fri < m1 group by 1),
  ap as (select distinct on (a.month) a.month, a.version, a.total, a.rows_n, a.locked, a.approved_at
           from public.reward_approvals a where a.dept = d and a.month >= p_from and a.month <= p_to order by a.month, a.version desc),
  mr as (select m.ym as month, coalesce(rh.n, 0) n, coalesce(rh.khatibs, 0) khatibs, coalesce(rh.total, 0) total, coalesce(rh.cnt, 0) sermons_counted,
                coalesce(rh.bad_iban, 0) bad_iban, coalesce(bk.banks, '{}'::jsonb) banks, coalesce(sm.n, 0) sermons_n, coalesce(sm.amount, 0) sermons_amount,
                case when ap.month is null then null else jsonb_build_object('version', ap.version, 'total', ap.total, 'rows', ap.rows_n, 'locked', ap.locked, 'at', ap.approved_at) end approved,
                case when ap.month is null then null else coalesce(rh.total, 0) - ap.total end approved_diff
           from months m left join rh on rh.month = m.ym left join bk on bk.month = m.ym left join sm on sm.month = m.ym left join ap on ap.month = m.ym)
  select jsonb_build_object('dept', d, 'from', p_from, 'to', p_to, 'at', now(),
           'months', coalesce(jsonb_agg(to_jsonb(mr) order by mr.month), '[]'::jsonb),
           'grand', jsonb_build_object('n', coalesce(sum(mr.n), 0), 'total', coalesce(sum(mr.total), 0), 'sermons_n', coalesce(sum(mr.sermons_n), 0),
                                       'sermons_amount', coalesce(sum(mr.sermons_amount), 0), 'months_with_rows', count(*) filter (where mr.n > 0),
                                       'months_approved', count(*) filter (where mr.approved is not null)))
    into res from mr;
  return res;
end $function$;
revoke all on function public.finance_totals(text,text) from public, anon, authenticated, service_role;
grant execute on function public.finance_totals(text,text) to authenticated, service_role;
CREATE OR REPLACE FUNCTION public.jl_rec_min()
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ select 1 $function$;
revoke all on function public.jl_rec_min() from public, anon, authenticated, service_role;
grant execute on function public.jl_rec_min() to authenticated, service_role, jl_portal;
CREATE OR REPLACE FUNCTION public.person_lookup(p_cid text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare d text := public.cur_dept();
begin
  if auth.uid() is null or public.my_role() is null or not public.dept_ok(d) then
    raise exception 'البحث في فهرس الأشخاص لحساب فعّال في قسمه' using errcode = '42501'; end if;
  if coalesce(btrim(p_cid), '') !~ '^\d{12}$' then return null; end if;
  return (select p.id from public.persons p where p.cid_hmac = private.person_hmac(p_cid)
             and exists (select 1 from public.person_links l where l.person_id = p.id and l.dept = d));
end $function$;
revoke all on function public.person_lookup(text) from public, anon, authenticated, service_role;
grant execute on function public.person_lookup(text) to authenticated, service_role;
CREATE OR REPLACE FUNCTION public.radar_sla(k text)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case k when 'friday_no_khatib' then sla_esc('friday.khatib', 1) when 'booking_urgent' then sla_esc('booking.decide', 1)
    when 'booking_stale' then sla_esc('booking.close', 7) when 'permit_expiring' then sla_esc('permit.renew', 3)
    when 'sermon_correction' then sla_esc('sc.decide', 3) when 'coord_request' then sla_esc('req.reply', 4)
    when 'approval_no_permit' then sla_esc('permit.issue', 5) when 'task_overdue' then sla_esc('task.due', 5)
    when 'finance_gap' then sla_esc('rewards.approve', 14) when 'missing_data' then sla_esc('data.missing', 14) else 7 end $function$;
revoke all on function public.radar_sla(text) from public, anon, authenticated, service_role;
grant execute on function public.radar_sla(text) to authenticated, service_role, jl_portal;
CREATE OR REPLACE FUNCTION public.reward_month_sha(p_month text, p_dept text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select encode(extensions.digest(coalesce((jsonb_agg(jsonb_build_array(h.id::text, h.month, h.cid, h.name, h.bank, h.iban,
                                                                        h.count, h.amount, h.source, h.dept) order by h.cid collate "C", h.id))::text, '[]'),
                                  'sha256'), 'hex')
  from public.reward_history h where h.month = p_month and h.dept = p_dept $function$;
revoke all on function public.reward_month_sha(text,text) from public, anon, authenticated, service_role;
grant execute on function public.reward_month_sha(text,text) to service_role;
CREATE OR REPLACE FUNCTION public.si_nameok(sheet text, db text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select cardinality(a) >= 2 and (select count(*) from unnest(a) x where replace(array_to_string(si_tok(db),''), ' ', '') like '%'||x||'%')::numeric / cardinality(a) >= 0.6
  from (select si_tok(sheet) a) s
$function$;
revoke all on function public.si_nameok(text,text) from public, anon, authenticated, service_role;
grant execute on function public.si_nameok(text,text) to authenticated, service_role, jl_portal;
CREATE OR REPLACE FUNCTION public.wq_kind_review()
 RETURNS TABLE(doc_id text, old_kind text, new_kind text, at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select a.doc_id, max(a.old_kind), max(a.new_kind), max(a.at) from private.wq_kind_audit a
   where a.reviewed_at is null and auth.uid() is not null
     and exists (select 1 from public.watheqa_docs w where w.id = a.doc_id and w.dept = public.cur_dept())
   group by a.doc_id $function$;
revoke all on function public.wq_kind_review() from public, anon, authenticated, service_role;
grant execute on function public.wq_kind_review() to authenticated, service_role;
CREATE OR REPLACE FUNCTION public.wqx_drafts()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare c record;
begin
  select * into c from public.wqx_ctx();
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'no', o.no, 'to', o.to_whom, 'subj', o.subj, 'status', o.status, 'origin_doc', o.origin_doc, 'tx_ref', o.tx_ref,
      'official_no', o.official_no, 'official_doc', o.official_doc, 'copied_at', o.copied_at, 'created_at', o.created_at, 'mine', o.created_by = c.uid) order by o.created_at desc)
    from (select * from public.watheqa_outbox where dept = c.dept and status in ('manual', 'issued') order by created_at desc limit 100) o), '[]');
end $function$;
revoke all on function public.wqx_drafts() from public, anon, authenticated, service_role;
grant execute on function public.wqx_drafts() to authenticated, service_role;
CREATE OR REPLACE FUNCTION public.wqx_review_list(p_state text DEFAULT 'open'::text, p_limit integer DEFAULT 100)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare c record;
begin
  select * into c from public.wqx_ctx();
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'reason', r.reason, 'score', r.score, 'state', r.state, 'at', r.created_at, 'payload', r.payload,
      'doc', jsonb_build_object('id', d.id, 'no', d.no, 'subj', left(d.subj, 200), 'date', d.doc_date),
      'ref', case when r.kind in ('link', 'legacy_match') then (select jsonb_build_object('id', p.id, 'no', p.no, 'subj', left(p.subj, 200), 'date', p.doc_date) from public.watheqa_docs p where p.id = r.ref and p.dept = c.dept and public.wq_is_jaliyat(p.subj, p.body))
                  when r.kind = 'official_no' then (select jsonb_build_object('id', o.id, 'subj', left(o.subj, 200), 'no', o.no) from public.watheqa_outbox o where o.id::text = r.ref and o.dept = c.dept) end)
      order by r.created_at desc)
    from (select * from public.wqx_review rv where rv.dept = c.dept and rv.state = p_state
            and exists (select 1 from public.watheqa_docs v where v.id = rv.doc_id and v.dept = c.dept and public.wq_is_jaliyat(v.subj, v.body))
            and (rv.kind not in ('link', 'legacy_match') or exists (select 1 from public.watheqa_docs v where v.id = rv.ref and v.dept = c.dept and public.wq_is_jaliyat(v.subj, v.body)))
          order by rv.created_at desc limit least(greatest(p_limit, 1), 300)) r
    join public.watheqa_docs d on d.id = r.doc_id and d.dept = c.dept and public.wq_is_jaliyat(d.subj, d.body)), '[]');
end $function$;
revoke all on function public.wqx_review_list(text,integer) from public, anon, authenticated, service_role;
grant execute on function public.wqx_review_list(text,integer) to authenticated, service_role;

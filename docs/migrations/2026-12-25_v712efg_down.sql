-- تراجع v712e وf وg: يعيد الدوال كما كانت. الخطب المسجلة وملاحظاتها تبقى.
drop trigger if exists sermon_evidence_guard on public.sermons;
drop function if exists private.sermon_evidence_guard(), public.reward_mark_batch(text, jsonb), public.reward_review(text), public.reward_hold_decide(bigint, boolean, text, timestamptz), private.reward_rows(text, text), private.fs_name(text);
drop function if exists public.tx_flow(text, text), public.tx_ref_of(text, text);
CREATE OR REPLACE FUNCTION public.reward_first_live_month()
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$ select '2026-12'::text $function$;
CREATE OR REPLACE FUNCTION public.reward_sheet_compute(p_month text, p_dept text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare m0 date; m1 date; rate numeric; iss text[] := '{}'; rws jsonb := '[]'; r record; n int; why text; tot numeric := 0; ns int := 0;
begin
  if p_month is null or p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' or p_dept is null then raise exception 'شهر أو قسم غير صالح'; end if;
  m0 := (p_month || '-01')::date; m1 := (m0 + interval '1 month')::date;
  select (s.value->>'kd')::numeric into rate from public.settings s where s.key = 'sermon_rate';
  if rate is null or rate <= 0 or not public.fin_kd_ok(rate, 1000) then iss := iss || 'قيمة الخطبة المعتمدة غير مضبوطة أو غير صالحة'::text; rate := null; end if;

  select count(*) into n from (select * from public.sermons where coalesce(src, '') not in ('swap', 'temp', 'auto', 'khatib')) s where s.dept = p_dept and s.fri >= m0 and s.fri < m1 and s.who <> 'none' and s.pid !~ '^\d{12}$';
  if n > 0 then iss := iss || ('خطب مستحقة بلا رقم مدني صالح: ' || n); end if;
  select count(*) into n from (select * from public.sermons where coalesce(src, '') not in ('swap', 'temp', 'auto', 'khatib')) s where s.dept = p_dept and s.fri >= m0 and s.fri < m1 and extract(dow from s.fri) <> 5;
  if n > 0 then iss := iss || ('خطب بتاريخ ليس يوم جمعة: ' || n); end if;
  select count(*) into n from (select * from public.sermons where coalesce(src, '') not in ('swap', 'temp', 'auto', 'khatib')) s where s.dept = p_dept and s.fri >= m0 and s.fri < m1 and s.who <> 'none' and s.amount is distinct from rate;
  if n > 0 then iss := iss || ('خطب قيمتها لا تطابق قيمة الخطبة المعتمدة: ' || n || ' (يطبّق المدير القيمة على الشهر أولًا)'); end if;
  select count(*) into n from (select * from public.sermons where coalesce(src, '') not in ('swap', 'temp', 'auto', 'khatib')) s where s.dept = p_dept and s.fri >= m0 and s.fri < m1 and s.who = 'none' and s.amount <> 0;
  if n > 0 then iss := iss || ('خطب لم تُلقَ ومسجَّل لها مبلغ: ' || n); end if;
  for r in select s.pid, s.fri, max(s.name) nm, count(*) c from (select * from public.sermons where coalesce(src, '') not in ('swap', 'temp', 'auto', 'khatib')) s
            where s.dept = p_dept and s.fri >= m0 and s.fri < m1 and s.who <> 'none' and s.pid ~ '^\d{12}$'
            group by s.pid, s.fri having count(*) > 1 order by s.fri, s.pid loop
    iss := iss || ('تكرار خطيب في الجمعة نفسها: ' || left(r.nm, 40) || ' (' || to_char(r.fri, 'YYYY-MM-DD') || '، ' || r.c || ' خطب)');
  end loop;

  for r in select g.pid, g.c, g.nm, k.cid kcid, k.name kname, k.bank, k.iban, k.dept kdept
             from (select s.pid, count(*)::int c, max(s.name) nm from (select * from public.sermons where coalesce(src, '') not in ('swap', 'temp', 'auto', 'khatib')) s
                    where s.dept = p_dept and s.fri >= m0 and s.fri < m1 and s.who <> 'none' and s.pid ~ '^\d{12}$' group by s.pid) g
             left join public.khatib_bank k on k.cid = g.pid
            order by g.pid collate "C" loop
    if r.kcid is null then iss := iss || ('مستحق بلا سجل بنكي: ' || left(r.nm, 40));
    elsif r.kdept is distinct from p_dept then iss := iss || ('قسم غير مطابق: السجل البنكي لـ ' || left(coalesce(nullif(r.kname, ''), r.nm), 40) || ' في قسم آخر');
    else
      why := public.reward_iban_issue(r.iban);
      if why is not null then iss := iss || ('آيبان غير صالح (' || why || '): ' || left(coalesce(nullif(r.kname, ''), r.nm), 40)); end if;
    end if;
    rws := rws || jsonb_build_object('cid', r.pid, 'name', coalesce(nullif(r.kname, ''), r.nm), 'bank', r.bank, 'iban', r.iban,
                                     'count', r.c, 'amount', r.c * coalesce(rate, 0));
    ns := ns + r.c; tot := tot + r.c * coalesce(rate, 0);
  end loop;
  if jsonb_array_length(rws) = 0 then iss := iss || 'لا خطب مستحقة مسجَّلة لهذا الشهر'::text; end if;

  select count(*) into n from public.reward_history h
   where h.month = p_month and (h.dept = p_dept or h.cid in (select x->>'cid' from jsonb_array_elements(rws) x));
  if n > 0 then iss := iss || ('توجد سجلات مكافآت محفوظة لهذا الشهر (' || n || ')؛ لا يُعتمد فوقها'); end if;

  return jsonb_build_object('rate', rate, 'sermons', ns, 'rows', rws, 'total', tot, 'issues', to_jsonb(iss));
end $function$;
CREATE OR REPLACE FUNCTION public.req_journey(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- B9: بجلسة مستخدم لا بد من موظف فعّال والطلب ضمن نطاق قسمه؛ وإلا NULL كما لو أن الطلب غير موجود. بلا جلسة مستخدم (البوابة عبر portal_me_journey): كما كانت.
  if auth.uid() is not null and (public.my_role() is null
       or not exists (select 1 from public.requests r where r.id = p_id and public.dept_ok(r.dept))) then
    return null;
  end if;
  return public.jlm_req_journey($1);
end $function$;
revoke all on function public.req_journey(uuid) from public, anon;
CREATE OR REPLACE FUNCTION public.wq_refs_known(p text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.watheqa_docs w
     where w.no in (select (regexp_matches(translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '(?<![0-9])([0-9]{4}-[0-9]{4})(?![0-9])', 'g'))[1])
       and w.is_kw)
$function$;
revoke all on function public.reward_sheet_compute(text, text) from public, anon, authenticated;

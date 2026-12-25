-- v715e (المراجعة المستقلة 26/12/2026). كل بند أُعيد إنتاجه على نسخة محلية قبل إصلاحه: tools/sql-tests/safe_save/review.py
-- 1) تسجيل رُفض أو سُحب أو ما زال مكانه ينتظر قرارًا لا يثبت خطبة. الحكم في دالة واحدة يستعملها الحفظ والمراجعة والكشف.
--    والرقم المدني في التسجيل هو الحكم إن وُجد، فلا يُصرف لغير من سجّل (كان الاسم يكفي)
create or replace function private.sermon_proof(p_fri date, p_kh text, p_pid text, p_name text) returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select exists (select 1 from public.sermon_recs s where s.kind = 'sermon' and s.fri = p_fri and s.kh_id = p_kh and coalesce(s.path, '') <> '' and not s.proof ? 'withdrawn' and coalesce((s.proof ->> 'bytes')::numeric, 0) > 0
    and case when s.proof ? 'ref' or s.proof ? 'check' then coalesce(s.proof -> 'ref_dec' ->> 'ok', '') = 'true' else coalesce(s.proof -> 'ref_dec' ->> 'ok', '') <> 'false' end
    and case when coalesce(s.proof ->> 'civil', '') <> '' then s.proof ->> 'civil' = p_pid else private.fs_name(s.khatib) = private.fs_name(p_name) end) $$;
revoke all on function private.sermon_proof(date, text, text, text) from public, anon, authenticated;
select private.fn_patch('private.sermon_evidence_guard()'::regprocedure, $q$  select coalesce(bool_or(coalesce(s.proof ->> 'civil', '') = new.pid or private.fs_name(s.khatib) = private.fs_name(new.name)), false), count(*) > 0 into mine, other$q$, $q$  mine := private.sermon_proof(new.fri, new.kh_id, new.pid, new.name);
  select count(*) > 0 into other$q$);
-- ما احتُسب ثم رُفض تسجيله أو سُحب: لا يتغيّر وحده، ويوقف اعتماد الكشف باسمه حتى يُعاد النظر فيه
select private.fn_patch('public.reward_sheet_compute(text,text)'::regprocedure, $q$  if jsonb_array_length(rws) = 0 then iss$q$, $q$  if m0 >= date '2027-01-01' then
    for r in select s.fri, s.name nm from public.sermons s where s.dept = p_dept and s.fri >= m0 and s.fri < m1 and s.who <> 'none' and coalesce(s.src, '') not in ('swap', 'temp', 'auto', 'khatib', 'held')
        and coalesce(s.note, '') not like 'استثناء معتمد:%' and not private.sermon_proof(s.fri, s.kh_id, s.pid, s.name) order by s.fri, s.name loop
      iss := iss || ('خطبة محتسبة لم يعد لها تسجيل مقبول: ' || left(r.nm, 40) || ' (' || to_char(r.fri, 'YYYY-MM-DD') || ')'); end loop;
  end if;
  if jsonb_array_length(rws) = 0 then iss$q$);
select private.fn_patch('private.reward_rows(text,text)'::regprocedure, $q$'held', coalesce(m.src, '') = 'held',$q$, $q$'held', coalesce(m.src, '') = 'held', 'proven', m.who = 'none' or coalesce(m.note, '') like 'استثناء معتمد:%' or private.sermon_proof(m.fri, m.kh_id, m.pid, m.name),$q$);

-- 2) التسجيل دليل صرف: لا يعدّله الموظف مباشرة من المتصفح (كان يستطيع محو قرار رئيس القسم أو نقل التسجيل لمسجد آخر بلا أثر). يبقى له ما تستعمله الشاشة: الاطلاع وملاحظته. والقرارات من دوالها كما هي
revoke insert, update, delete, truncate on public.sermon_recs from authenticated, anon;
grant update (reviewed_by, reviewed_at, review_note) on public.sermon_recs to authenticated;

-- 12) نوع طلب المنسق مقفل، ومصدره كذلك، فلا يُلتف عليه بخطوتين
select private.fn_patch('private.req_kind_lock()'::regprocedure, $q$old.data ->> 'src' = 'portal' and new.data ->> 'kind' is distinct from old.data ->> 'kind' and$q$, $q$old.data ->> 'src' = 'portal' and (new.data ->> 'kind', new.data ->> 'src') is distinct from (old.data ->> 'kind', old.data ->> 'src') and$q$);

-- 13) مزامنة لم يصل فيها كتاب: «لا جديد»، لا «مكتملة»
alter table public.watheqa_sync_requests drop constraint if exists watheqa_sync_requests_outcome_check, drop constraint if exists watheqa_sync_requests_outcome_chk;
alter table public.watheqa_sync_requests add constraint watheqa_sync_requests_outcome_check check (outcome is null or outcome = any (array['complete', 'no_new', 'partial', 'att_pending', 'failed_retryable', 'failed_final', 'auth_wait', 'superseded', 'unverified']));
select private.fn_patch('public.wq_sync_close_from_settings()'::regprocedure, $q$select case when bool_or(r.status = 'dead')$q$, $q$select case when count(*) = 0 then 'no_new' when bool_or(r.status = 'dead')$q$);

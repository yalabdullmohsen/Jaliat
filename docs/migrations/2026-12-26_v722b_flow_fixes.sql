-- v722b (26/12/2026): ما أثبتته المراجعة المستقلة على النسخة 721 في دورات العمل. لا حذف ولا تعديل لصف قائم.
-- 1) إلغاء المنسق لطلبه كان يفشل دائمًا: الدالة تعمل بدور البوابة، وسياسة صلاحيات الموظفين تحجب عنه الصف. مالكها كمالك دالة التعديل، وهي تتحقق بنفسها من القسم والجالية وصاحب الطلب
alter function public.portal_me_request_cancel(text, bigint, text) owner to postgres;
revoke all on function public.portal_me_request_cancel(text, bigint, text) from public;
grant execute on function public.portal_me_request_cancel(text, bigint, text) to anon, authenticated, service_role;

-- 2) طلب تجديد ملغى لا يُخفي ما بعده
select private.fn_patch('public.pa_renew_req(text)', $a$where r.status <> 'مرفوض' and$a$, $b$where r.status not in ('مرفوض', 'ملغى') and$b$);

-- 3) كشف الشهر يذكر ما لم يُراجع قبل الاعتماد (القرار لرئيس القسم)
select private.fn_patch('public.reward_sheet_review(text)',
  $a$         || case when public.reward_can_amount()$a$,
  $b$         || case when hist or lck or fut then '{}'::jsonb else (select jsonb_build_object('unreviewed', count(*), 'unreviewed_rec', count(*) filter (where z.rec_n > 0)) from private.reward_rows(p_month, d) z where z.state <> 'future' and not coalesce((z.saved->>'done')::boolean, false)) end
         || case when public.reward_can_amount()$b$);

-- 5) تذكير نهاية الموافقة وتصاريحها تصل كل منسقي الموافقة المشتركة، كما تظهر لهم في البوابة
select private.fn_patch('public.jln_portal_expiry_push()',
  $a$    perform portal_notify(d.comm, case k when 14 then 'فُتح تجديد موافقتك اليوم' when 0 then 'انتهت موافقتك اليوم' else 'موافقتك تقترب من نهايتها' end,
      'الموافقة ' || d.no || case when k = 0 then ' تنتهي اليوم ' else ' تنتهي في ' end || to_char(d.e, 'DD/MM/YYYY') || '. افتح البوابة واضغط «تجديد»');$a$,
  $b$    perform portal_notify(t.comm, case k when 14 then 'فُتح تجديد موافقتك اليوم' when 0 then 'انتهت موافقتك اليوم' else 'موافقتك تقترب من نهايتها' end,
      'الموافقة ' || d.no || case when k = 0 then ' تنتهي اليوم ' else ' تنتهي في ' end || to_char(d.e, 'DD/MM/YYYY') || '. افتح البوابة واضغط «تجديد»')
      from (select distinct a.comm from portal_accounts a where a.active and (a.comm = d.comm or nullif(pa_family(a.comm), '') = d.comm)) t;$b$);
create or replace function private.portal_permit_push(p_comm text, p_title text, p_body text) returns void language plpgsql security definer set search_path to 'public', 'net' as $function$
declare c text;
begin
  for c in select distinct a.comm from portal_push p join portal_accounts a on a.id = p.account_id where a.active and (a.comm = p_comm or nullif(pa_family(a.comm), '') = p_comm) loop
    perform net.http_post(url := private.edge_fn_url('portal-push'), body := jsonb_build_object('comm', c, 'title', p_title, 'body', p_body, 'link', 'portal.html#permits'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select v from app_secrets where k = 'hook')));
  end loop; end $function$;
select private.fn_patch('public.act_ext_set(text[],date,text)', $a$cm text; ds text$a$, $b$cms text[] := '{}'; cm text; ds text$b$);
select private.fn_patch('public.act_ext_set(text[],date,text)', $a$n := n + 1; cm := coalesce(cm, r.data->>'comm'); end loop;$a$, $b$n := n + 1; if coalesce(r.data->>'comm', '') <> all (cms || ''::text) then cms := cms || (r.data->>'comm'); end if; end loop;$b$);
select private.fn_patch('public.act_ext_set(text[],date,text)',
  $a$  perform public.portal_notify(cm, case when p_until is null then 'يتوقف النشاط حتى تصل الموافقة' else 'يستمر النشاط مؤقتًا' end, case when p_until is null then 'انتهت الموافقة، ويتوقف النشاط حتى تصل الموافقة الجديدة.' else 'يستمر النشاط حتى ' || to_char(p_until, 'DD/MM/YYYY') || ' إلى أن تصل الموافقة الجديدة.' end);$a$,
  $b$  foreach cm in array cms loop
    perform public.portal_notify(cm, case when p_until is null then 'يتوقف النشاط حتى تصل الموافقة' else 'يستمر النشاط مؤقتًا' end, case when p_until is null then 'انتهت الموافقة، ويتوقف النشاط حتى تصل الموافقة الجديدة.' else 'يستمر النشاط حتى ' || to_char(p_until, 'DD/MM/YYYY') || ' إلى أن تصل الموافقة الجديدة.' end); end loop;$b$);

-- 6 و11) الموظف يغيّر قراره إن أخطأ، والقرار يصل المنسقَين
select private.fn_patch('public.renew_decide(text,text)',
  $a$  if r.alt is null then raise exception 'لا تعارض قائم على هذه الموافقة، حدّث القائمة'; end if;
  update public.renew_answers set comm = case when answer = p_answer then comm else alt->>'comm' end, answer = p_answer, alt = null,
      decided = jsonb_build_object('at', now(), 'by', auth.uid(), 'answer', p_answer, 'was', jsonb_build_array(jsonb_build_object('comm', r.comm, 'answer', r.answer), r.alt - 'note'))
    where doc_no = p_doc returning * into r;$a$,
  $b$  if r.alt is null and r.decided is null then raise exception 'لا تعارض قائم على هذه الموافقة، حدّث القائمة'; end if;
  if r.alt is null and r.answer = p_answer then return to_jsonb(r); end if;
  update public.renew_answers set comm = case when answer = p_answer then comm else coalesce(alt->>'comm', (select w->>'comm' from jsonb_array_elements(decided->'was') w where w->>'answer' = p_answer limit 1), comm) end, answer = p_answer, alt = null,
      staff_state = null, staff_at = null,
      decided = jsonb_build_object('at', now(), 'by', auth.uid(), 'answer', p_answer, 'was', case when r.alt is null then r.decided->'was' else jsonb_build_array(jsonb_build_object('comm', r.comm, 'answer', r.answer), r.alt - 'note') end)
        || case when r.decided is null then '{}'::jsonb else jsonb_build_object('prev', r.decided - 'was' - 'prev') end
    where doc_no = p_doc returning * into r;
  perform public.portal_notify(w->>'comm', 'قرار تجديد الموافقة', 'الموافقة ' || p_doc || ': ' || case when p_answer = 'نعم' then 'قرر القسم التجديد.' else 'قرر القسم عدم التجديد.' end) from jsonb_array_elements(r.decided->'was') w;$b$);

-- 7) طلب التجديد يُغلق حين يصدر تصريحه، كالطلب الجديد
select private.fn_patch('private.req_close_on_permit()', $a$z.data->>'kind' in ('جديد', 'نشاط غير مسجل')$a$, $b$z.data->>'kind' in ('جديد', 'نشاط غير مسجل', 'تجديد')$b$);

-- 10) سحب التجديد بعد أن بدأ الموظف العمل يصله
select private.fn_patch('public.portal_me_renew_cancel(text,text)',
  $a$  delete from renew_answers where doc_no = p_doc and comm = l.comm;
  if not found$a$,
  $b$  if exists (select 1 from renew_answers where doc_no = p_doc and comm = l.comm and coalesce(staff_state, '') <> '') then
    perform notify_team('renew_answer', 'ألغى المنسق طلب تجديد الموافقة ' || p_doc, l.comm || '. كان الطلب مؤكدًا، فأوقف العمل على كتابه.', '#renew', null); end if;
  delete from renew_answers where doc_no = p_doc and comm = l.comm;
  if not found$b$);

-- 12) تغيير اسم الجالية يشمل بقية الجداول التي تحفظه
create or replace function public.jlm_comm_rename_rest(p_old text, p_new text) returns integer language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare t text; k int := 0; c int;
begin
  foreach t in array array['public.rec_links', 'public.rec_deletions', 'public.portal_pin_requests', 'public.portal_profile_requests', 'private.mosque_comm_primary', 'private.coord_civil', 'private.substitution_expiry_notices', 'public.khatib_reserve'] loop
    execute format('update %s set comm = $1 where comm = $2', t) using p_new, p_old; get diagnostics c = row_count; k := k + c; end loop;
  return k; end $function$;
revoke all on function public.jlm_comm_rename_rest(text, text) from public, anon, authenticated, service_role;
grant execute on function public.jlm_comm_rename_rest(text, text) to jl_portal;
select private.fn_patch('public.jlm_staff_comm_rename(text,text)',
  $a$  update permit_grants set preset=replace$a$,
  $b$  k := k + public.jlm_comm_rename_rest(p_old, p_new);
  update permit_grants set preset=replace$b$);

-- 14) رفض طلب قاعة يحرر حجزه المبدئي أيضًا؛ المؤكد لا يُمس
select private.fn_patch('public.hall_req_sync()', $a$status = 'طلب بلا موافقة';$a$, $b$status in ('طلب بلا موافقة', 'مبدئي');$b$);

-- 16) عزل الأقسام صريح في جدولين كان فصلهما غير مباشر (تنبيه dept_sep اليومي)
do $do$ declare t text; begin
  foreach t in array array['permit_files', 'personal_work_followup'] loop
    execute format('drop policy if exists dept_jl on public.%I', t);
    execute format($p$create policy dept_jl on public.%I as restrictive for all to authenticated using (dept = (select cur_dept()) and ((select dept_ok((select cur_dept()))) or current_user = 'jl_portal'::name)) with check (dept = (select cur_dept()) and ((select dept_ok((select cur_dept()))) or current_user = 'jl_portal'::name))$p$, t);
  end loop; end $do$;

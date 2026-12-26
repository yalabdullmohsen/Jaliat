-- تراجع v722b: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا.
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.hall_req_sync()', $a$status in ('طلب بلا موافقة', 'مبدئي');$a$, $b$status = 'طلب بلا موافقة';$b$),
    (1, 'public.jlm_staff_comm_rename(text,text)', $a$  k := k + public.jlm_comm_rename_rest(p_old, p_new);
  update permit_grants set preset=replace$a$, $b$  update permit_grants set preset=replace$b$),
    (2, 'public.portal_me_renew_cancel(text,text)', $a$  if exists (select 1 from renew_answers where doc_no = p_doc and comm = l.comm and coalesce(staff_state, '') <> '') then
    perform notify_team('renew_answer', 'ألغى المنسق طلب تجديد الموافقة ' || p_doc, l.comm || '. كان الطلب مؤكدًا، فأوقف العمل على كتابه.', '#renew', null); end if;
  delete from renew_answers where doc_no = p_doc and comm = l.comm;
  if not found$a$, $b$  delete from renew_answers where doc_no = p_doc and comm = l.comm;
  if not found$b$),
    (3, 'private.req_close_on_permit()', $a$z.data->>'kind' in ('جديد', 'نشاط غير مسجل', 'تجديد')$a$, $b$z.data->>'kind' in ('جديد', 'نشاط غير مسجل')$b$),
    (4, 'public.renew_decide(text,text)', $a$  if r.alt is null and r.decided is null then raise exception 'لا تعارض قائم على هذه الموافقة، حدّث القائمة'; end if;
  if r.alt is null and r.answer = p_answer then return to_jsonb(r); end if;
  update public.renew_answers set comm = case when answer = p_answer then comm else coalesce(alt->>'comm', (select w->>'comm' from jsonb_array_elements(decided->'was') w where w->>'answer' = p_answer limit 1), comm) end, answer = p_answer, alt = null,
      staff_state = null, staff_at = null,
      decided = jsonb_build_object('at', now(), 'by', auth.uid(), 'answer', p_answer, 'was', case when r.alt is null then r.decided->'was' else jsonb_build_array(jsonb_build_object('comm', r.comm, 'answer', r.answer), r.alt - 'note') end)
        || case when r.decided is null then '{}'::jsonb else jsonb_build_object('prev', r.decided - 'was' - 'prev') end
    where doc_no = p_doc returning * into r;
  perform public.portal_notify(w->>'comm', 'قرار تجديد الموافقة', 'الموافقة ' || p_doc || ': ' || case when p_answer = 'نعم' then 'قرر القسم التجديد.' else 'قرر القسم عدم التجديد.' end) from jsonb_array_elements(r.decided->'was') w;$a$, $b$  if r.alt is null then raise exception 'لا تعارض قائم على هذه الموافقة، حدّث القائمة'; end if;
  update public.renew_answers set comm = case when answer = p_answer then comm else alt->>'comm' end, answer = p_answer, alt = null,
      decided = jsonb_build_object('at', now(), 'by', auth.uid(), 'answer', p_answer, 'was', jsonb_build_array(jsonb_build_object('comm', r.comm, 'answer', r.answer), r.alt - 'note'))
    where doc_no = p_doc returning * into r;$b$),
    (5, 'public.act_ext_set(text[],date,text)', $a$  foreach cm in array cms loop
    perform public.portal_notify(cm, case when p_until is null then 'يتوقف النشاط حتى تصل الموافقة' else 'يستمر النشاط مؤقتًا' end, case when p_until is null then 'انتهت الموافقة، ويتوقف النشاط حتى تصل الموافقة الجديدة.' else 'يستمر النشاط حتى ' || to_char(p_until, 'DD/MM/YYYY') || ' إلى أن تصل الموافقة الجديدة.' end); end loop;$a$, $b$  perform public.portal_notify(cm, case when p_until is null then 'يتوقف النشاط حتى تصل الموافقة' else 'يستمر النشاط مؤقتًا' end, case when p_until is null then 'انتهت الموافقة، ويتوقف النشاط حتى تصل الموافقة الجديدة.' else 'يستمر النشاط حتى ' || to_char(p_until, 'DD/MM/YYYY') || ' إلى أن تصل الموافقة الجديدة.' end);$b$),
    (6, 'public.act_ext_set(text[],date,text)', $a$n := n + 1; if coalesce(r.data->>'comm', '') <> all (cms || ''::text) then cms := cms || (r.data->>'comm'); end if; end loop;$a$, $b$n := n + 1; cm := coalesce(cm, r.data->>'comm'); end loop;$b$),
    (7, 'public.act_ext_set(text[],date,text)', $a$cms text[] := '{}'; cm text; ds text$a$, $b$cm text; ds text$b$),
    (8, 'public.jln_portal_expiry_push()', $a$    perform portal_notify(t.comm, case k when 14 then 'فُتح تجديد موافقتك اليوم' when 0 then 'انتهت موافقتك اليوم' else 'موافقتك تقترب من نهايتها' end,
      'الموافقة ' || d.no || case when k = 0 then ' تنتهي اليوم ' else ' تنتهي في ' end || to_char(d.e, 'DD/MM/YYYY') || '. افتح البوابة واضغط «تجديد»')
      from (select distinct a.comm from portal_accounts a where a.active and (a.comm = d.comm or nullif(pa_family(a.comm), '') = d.comm)) t;$a$, $b$    perform portal_notify(d.comm, case k when 14 then 'فُتح تجديد موافقتك اليوم' when 0 then 'انتهت موافقتك اليوم' else 'موافقتك تقترب من نهايتها' end,
      'الموافقة ' || d.no || case when k = 0 then ' تنتهي اليوم ' else ' تنتهي في ' end || to_char(d.e, 'DD/MM/YYYY') || '. افتح البوابة واضغط «تجديد»');$b$),
    (9, 'public.reward_sheet_review(text)', $a$         || case when hist or lck or fut then '{}'::jsonb else (select jsonb_build_object('unreviewed', count(*), 'unreviewed_rec', count(*) filter (where z.rec_n > 0)) from private.reward_rows(p_month, d) z where z.state <> 'future' and not coalesce((z.saved->>'done')::boolean, false)) end
         || case when public.reward_can_amount()$a$, $b$         || case when public.reward_can_amount()$b$),
    (10, 'public.pa_renew_req(text)', $a$where r.status not in ('مرفوض', 'ملغى') and$a$, $b$where r.status <> 'مرفوض' and$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v722b: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;
create or replace function private.portal_permit_push(p_comm text, p_title text, p_body text) returns void language plpgsql security definer set search_path to 'public', 'net' as $function$
begin
  if not exists (select 1 from portal_push p join portal_accounts a on a.id = p.account_id where a.comm = p_comm and a.active) then return; end if;
  perform net.http_post(url := private.edge_fn_url('portal-push'), body := jsonb_build_object('comm', p_comm, 'title', p_title, 'body', p_body, 'link', 'portal.html#permits'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select v from app_secrets where k = 'hook')));
end $function$;
drop function if exists public.jlm_comm_rename_rest(text, text);
-- لا يُتراجع عن مالك portal_me_request_cancel (قبله كان الإلغاء يفشل دائمًا) ولا عن سياستي dept_jl (تشديد للعزل)

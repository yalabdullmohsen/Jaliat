-- One official decision: the assigned active head or the explicitly scoped system administrator.
BEGIN;

ALTER POLICY circ_drafts_read ON public.circ_drafts USING (
  (SELECT public.my_role()) IS NOT NULL AND dept = (SELECT public.cur_dept())
  AND ("by" = (SELECT auth.uid()) OR
    (SELECT coalesce((public.injaz_approval_policy()->>'can_approve')::boolean, false)))
);

-- No direct authenticated write to published decisions by a legacy role.
-- Portal read/cancellation alert fanout and historical records are unchanged.
ALTER POLICY "decisions: head issue" ON public.decisions WITH CHECK (
  dept = (SELECT public.cur_dept())
  AND issued_by = (SELECT auth.uid())
  AND (SELECT coalesce((public.injaz_approval_policy()->>'can_approve')::boolean, false))
);
ALTER POLICY "decisions: head edit" ON public.decisions USING (
  dept = (SELECT public.cur_dept())
  AND (SELECT coalesce((public.injaz_approval_policy()->>'can_approve')::boolean, false))
) WITH CHECK (
  dept = (SELECT public.cur_dept())
  AND (SELECT coalesce((public.injaz_approval_policy()->>'can_approve')::boolean, false))
);

CREATE OR REPLACE FUNCTION public.circ_add(p_title text, p_body text, p_aud text DEFAULT 'all'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.decisions; begin
  if not coalesce(private.injaz_can_officially_approve(public.cur_dept()), false) then raise exception 'الإصدار لرئيس القسم المعيّن أو مسؤول النظام المخوّل فقط' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 2 and 200 then raise exception 'اكتب عنوان التعميم' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 2 and 6000 then raise exception 'اكتب نص التعميم' using errcode = '22023'; end if;
  if coalesce(p_aud, '') not in ('all', 'staff', 'portal') then raise exception 'اختر لمن يصل التعميم' using errcode = '22023'; end if;
  insert into public.decisions(title, body, kind, aud, issued_by) values (btrim(p_title), btrim(p_body), 'تعميم', p_aud, auth.uid()) returning * into r;
  return to_jsonb(r); end $function$;

CREATE OR REPLACE FUNCTION public.circ_decide(p_id uuid, p_ok boolean, p_reason text DEFAULT NULL::text, p_title text DEFAULT NULL::text, p_body text DEFAULT NULL::text, p_aud text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare d public.circ_drafts%rowtype; w uuid; c jsonb; t text; b text; a text;
begin
  if not coalesce(private.injaz_can_officially_approve(public.cur_dept()), false) then raise exception 'الاعتماد لرئيس القسم المعيّن أو مسؤول النظام المخوّل فقط' using errcode = '42501'; end if;
  select * into d from circ_drafts where id = p_id and dept = public.cur_dept() for update; if not found then raise exception 'التعميم غير موجود' using errcode = 'P0002'; end if;
  if d.status <> 'بانتظار' then raise exception 'التعميم %، ولا يُغيَّر', d.status using errcode = '22023'; end if;
  if p_ok is null then raise exception 'اختر الاعتماد أو الرفض' using errcode = '22023'; end if;
  if not p_ok and length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'اكتب سبب الرفض' using errcode = '22023'; end if;
  if p_ok then t := coalesce(nullif(btrim(p_title), ''), d.title); b := coalesce(nullif(btrim(p_body), ''), d.body); a := coalesce(nullif(p_aud, ''), d.aud); c := public.circ_add(t, b, a);
    update circ_drafts set status = 'معتمد', decided_by = auth.uid(), decided_at = now(), circ_id = (c->>'id')::uuid, title = t, body = b, aud = a, orig = case when (t, b, a) is distinct from (d.title, d.body, d.aud) then jsonb_build_object('title', d.title, 'body', d.body, 'aud', d.aud) end where id = p_id;
  else update circ_drafts set status = 'مرفوض', reason = left(btrim(p_reason), 600), decided_by = auth.uid(), decided_at = now() where id = p_id; end if;
  update notifications set archived_at = now() where link = '#circd:' || p_id and archived_at is null;
  select x."by" into w from circ_drafts x where x.id = p_id; perform public.notify(w, 'decision_new', case when p_ok then 'اعتُمد تعميمك وأُرسل' else 'لم يُعتمد تعميمك' end, case when p_ok then left(d.title, 160) else left('السبب: ' || btrim(p_reason), 160) end, '#circd:' || p_id);
  return jsonb_build_object('ok', true, 'circ', c->>'id'); end $function$;

CREATE OR REPLACE FUNCTION public.circ_propose(p_title text, p_body text, p_aud text DEFAULT 'all'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r uuid; h uuid; dep text := public.cur_dept();
begin
  if auth.uid() is null or not coalesce(public.dept_ok(dep), false) or coalesce(public.my_role(), 'viewer') = 'viewer' then raise exception 'كتابة التعميم لموظفي القسم' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 2 and 200 then raise exception 'اكتب عنوان التعميم' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 2 and 6000 then raise exception 'اكتب نص التعميم' using errcode = '22023'; end if;
  if coalesce(p_aud, '') not in ('all', 'staff', 'portal') then raise exception 'اختر لمن يصل التعميم' using errcode = '22023'; end if;
  select dh.user_id into h from public.dept_heads dh join public.profiles p on p.id=dh.user_id
    where dh.dept=dep and dh.ended_at is null and p.active and p.dept=dep
      and p.role in ('editor','admin') order by dh.user_id limit 1;
  -- A proposal without a registered head is still available to the authorized admin's internal queue.
  if (select count(*) from public.circ_drafts where "by" = auth.uid() and dept = dep and status = 'بانتظار') >= 5 then
    raise exception 'لديك 5 تعاميم غير مكتملة في هذا القسم' using errcode = '22023';
  end if;
  insert into public.circ_drafts(title, body, aud, dept, "by", status)
      values (btrim(p_title), btrim(p_body), p_aud, dep, auth.uid(), 'بانتظار') returning id into r;
  if h is not null then
    perform public.notify(h, 'decision_new', 'تعميم بانتظار اعتمادك من ' || public.who(auth.uid()), left(btrim(p_title), 160), '#circd:' || r);
  end if;
  return r; end $function$;

CREATE OR REPLACE FUNCTION public.circ_withdraw(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin update circ_drafts set status = 'مسحوب', decided_at = now() where id = p_id and "by" = auth.uid() and dept = public.cur_dept() and status = 'بانتظار'; if not found then raise exception 'لا يُسحب: قُرّر فيه أو ليس لك' using errcode = '22023'; end if;
  update notifications set archived_at = now() where link = '#circd:' || p_id and archived_at is null; end $function$;

CREATE OR REPLACE FUNCTION public.circ_cancel(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if not coalesce(private.injaz_can_officially_approve(public.cur_dept()), false) then raise exception 'السحب لرئيس القسم المعيّن أو مسؤول النظام المخوّل فقط' using errcode = '42501'; end if;
  update public.decisions set cancelled = true where id = p_id and dept = public.cur_dept() and kind = 'تعميم';
  if not found then raise exception 'التعميم غير موجود' using errcode = 'P0002'; end if;
  update public.notifications set archived_at = now() where link = '#circ:' || p_id and archived_at is null; end $function$;

revoke all on function public.circ_add(text,text,text) from public, anon;
revoke all on function public.circ_propose(text,text,text) from public, anon;
revoke all on function public.circ_decide(uuid,boolean,text,text,text,text) from public, anon;
revoke all on function public.circ_withdraw(uuid) from public, anon;
revoke all on function public.circ_cancel(uuid) from public, anon;
COMMIT;

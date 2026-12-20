BEGIN;
ALTER POLICY circ_drafts_read ON public.circ_drafts USING (
  (SELECT public.my_role()) IS NOT NULL AND dept = (SELECT public.cur_dept())
  AND ("by" = (SELECT auth.uid()) OR (SELECT public.is_section_head()))
);
ALTER POLICY "decisions: head issue" ON public.decisions WITH CHECK (
  (SELECT public.is_section_head()) AND issued_by = (SELECT auth.uid())
);
ALTER POLICY "decisions: head edit" ON public.decisions USING ((SELECT public.is_section_head()))
 WITH CHECK ((SELECT public.is_section_head()));
CREATE OR REPLACE FUNCTION public.circ_add(p_title text, p_body text, p_aud text DEFAULT 'all'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.decisions; begin
  if not public.is_section_head() then raise exception 'التعميم لرئيس القسم فقط' using errcode = '42501'; end if;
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
  if not public.is_section_head() then raise exception 'اعتماد التعميم لرئيس القسم فقط' using errcode = '42501'; end if;
  select * into d from circ_drafts where id = p_id and dept = public.cur_dept() for update; if not found then raise exception 'التعميم غير موجود' using errcode = 'P0002'; end if;
  if d.status <> 'بانتظار' then raise exception 'التعميم %، ولا يُغيَّر', d.status using errcode = '22023'; end if;
  if p_ok is null then raise exception 'اختر الاعتماد أو الرفض' using errcode = '22023'; end if;
  if not p_ok and length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'اكتب سبب الرفض' using errcode = '22023'; end if;
  if p_ok then t := coalesce(nullif(btrim(p_title), ''), d.title); b := coalesce(nullif(btrim(p_body), ''), d.body); a := coalesce(nullif(p_aud, ''), d.aud); c := public.circ_add(t, b, a);
    update circ_drafts set status = 'معتمد', decided_by = auth.uid(), decided_at = now(), circ_id = (c->>'id')::uuid, title = t, body = b, aud = a, orig = case when (t, b, a) is distinct from (d.title, d.body, d.aud) then jsonb_build_object('title', d.title, 'body', d.body, 'aud', d.aud) end where id = p_id;
  else update circ_drafts set status = 'مرفوض', reason = left(btrim(p_reason), 600), decided_by = auth.uid(), decided_at = now() where id = p_id; end if;
  update notifications set archived_at = now() where link = '#circd:' || p_id and user_id = auth.uid() and archived_at is null;
  select x."by" into w from circ_drafts x where x.id = p_id; perform public.notify(w, 'decision_new', case when p_ok then 'اعتُمد تعميمك وأُرسل' else 'لم يُعتمد تعميمك' end, case when p_ok then left(d.title, 160) else left('السبب: ' || btrim(p_reason), 160) end, '#circd:' || p_id);
  return jsonb_build_object('ok', true, 'circ', c->>'id'); end $function$;

CREATE OR REPLACE FUNCTION public.circ_propose(p_title text, p_body text, p_aud text DEFAULT 'all'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r uuid; h uuid;
begin
  if coalesce(public.my_role(), 'viewer') = 'viewer' then raise exception 'كتابة التعميم لموظفي القسم' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 2 and 200 then raise exception 'اكتب عنوان التعميم' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 2 and 6000 then raise exception 'اكتب نص التعميم' using errcode = '22023'; end if;
  if coalesce(p_aud, '') not in ('all', 'staff', 'portal') then raise exception 'اختر لمن يصل التعميم' using errcode = '22023'; end if;
  select user_id into h from dept_heads where dept = public.cur_dept() and ended_at is null limit 1; if h is null then raise exception 'لا رئيس قسم مسجل ليعتمد التعميم' using errcode = '22023'; end if;
  if (select count(*) from circ_drafts where by = auth.uid() and status = 'بانتظار') >= 5 then raise exception 'لديك 5 تعاميم بانتظار الاعتماد' using errcode = '22023'; end if;
  insert into circ_drafts(title, body, aud) values (btrim(p_title), btrim(p_body), p_aud) returning id into r;
  perform public.notify(h, 'decision_new', 'تعميم بانتظار اعتمادك من ' || public.who(auth.uid()), left(btrim(p_title), 160), '#circd:' || r); return r; end $function$;

CREATE OR REPLACE FUNCTION public.circ_withdraw(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin update circ_drafts set status = 'مسحوب', decided_at = now() where id = p_id and by = auth.uid() and status = 'بانتظار'; if not found then raise exception 'لا يُسحب: قُرّر فيه أو ليس لك' using errcode = '22023'; end if;
  update notifications set archived_at = now() where link = '#circd:' || p_id and archived_at is null; end $function$;

CREATE OR REPLACE FUNCTION public.circ_cancel(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if not public.is_section_head() then raise exception 'سحب التعميم لرئيس القسم فقط' using errcode = '42501'; end if;
  update public.decisions set cancelled = true where id = p_id and dept = public.cur_dept();
  if not found then raise exception 'التعميم غير موجود' using errcode = 'P0002'; end if;
  update public.notifications set archived_at = now() where link = '#circ:' || p_id and archived_at is null; end $function$;
COMMIT;

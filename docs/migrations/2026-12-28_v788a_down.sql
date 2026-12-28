-- تراجع v788a: يعود الإرسال كما كان. دالة portal-push تبقى على نسختها (تقصر الإرسال على المنسق ونائبه)، فلا يصل الخطيب المشترك ما لا يخصه. الجدولان يبقيان (سجل ما أُرسل)، ولا يُحذف صف
drop function if exists public.portal_me_notices(text, uuid[], boolean);
create or replace function public.portal_notify(p_comm text, p_title text, p_body text) returns void
language plpgsql security definer set search_path to 'public', 'net' as $function$
begin
  if not exists (select 1 from portal_push p join portal_accounts a on a.id = p.account_id where a.comm = p_comm and a.active) then return; end if;
  perform net.http_post(url := private.edge_fn_url('portal-push'),
    body := jsonb_build_object('comm', p_comm, 'title', p_title, 'body', p_body),
    headers := jsonb_build_object('Content-Type','application/json','x-hook',(select v from app_secrets where k = 'hook')), timeout_milliseconds := 20000);
end $function$;
create or replace function private.portal_permit_push(p_comm text, p_title text, p_body text) returns void
language plpgsql security definer set search_path to 'public', 'net' as $function$
declare c text;
begin
  for c in select distinct a.comm from portal_push p join portal_accounts a on a.id = p.account_id where a.active and (a.comm = p_comm or nullif(pa_family(a.comm), '') = p_comm) loop
    perform net.http_post(url := private.edge_fn_url('portal-push'), body := jsonb_build_object('comm', c, 'title', p_title, 'body', p_body, 'link', 'portal.html#permits'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select v from app_secrets where k = 'hook')), timeout_milliseconds := 20000);
  end loop; end $function$;
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.portal_push_sub(text,text,text,text)', $a$declare a portal_accounts := pa_acc(p_s, true);
begin if a.role not in ('منسق', 'نائب') and not (a.role = 'شيخ' and pa_is_khatib(a.civil)) then raise exception 'الإشعارات للمنسق ونائبه والخطيب'; end if;
  $a$, $b$declare a portal_accounts := pa_acc(p_s);
begin $b$),
    (1, 'private.portal_notify_circular(uuid,text)', $a$ -- v788a: التعميم في قائمة إشعارات البوابة، لمن فعّل إشعارات الجوال ولمن لم يفعّلها
 begin insert into private.portal_notices(dept, title, body, link, ref) select p_dept, 'تعميم جديد من القسم', coalesce(d.title, ''), 'msg/circ', d.id from public.decisions d where d.id = p_id and not exists (select 1 from private.portal_notices n where n.ref = p_id);
 exception when others then raise warning 'circular notice: %', sqlstate; end;
 if not exists (select 1 from public.portal_push s join$a$, $b$ if not exists (select 1 from public.portal_push s join$b$),
    (2, 'public.sermon_note_push_trg()', $a$perform portal_notify(new.comm, case when new.kind = 'lesson' then case when coalesce(new.review_note,'') <> '' then 'ملاحظة القسم على تسجيل الدرس' else 'اطّلع القسم على تسجيل الدرس' end when coalesce(new.review_note,'') <> '' then$a$, $b$perform portal_notify(new.comm, case when coalesce(new.review_note,'') <> '' then$b$),
    (3, 'public.swap_tell_coord(uuid,text,date)', $a$where a.comm = c and a.active and a.role in ('منسق', 'نائب')) into dev;
  if true then -- القائمة تصل الجميع، و«أُبلغ المنسق» لمن وصل جواله وحده$a$, $b$where a.comm = c and a.active) into dev;
  if dev then$b$),
    (4, 'public.swap_tell_coord(uuid,text,date)', $a$  end if;
  if dev then update public.khatib_swaps set note = s.note || '، أُبلغ المنسق' where id = s.id; end if;$a$, $b$    update public.khatib_swaps set note = s.note || '، أُبلغ المنسق' where id = s.id; end if;$b$),
    (5, 'public.jln_portal_sermon_window_push()', $a$from portal_accounts a where a.active and a.comm is not null loop$a$, $b$from portal_accounts a join portal_push p on p.account_id = a.id where a.active and a.comm is not null loop$b$),
    (6, 'public.jln_portal_topic_push()', $a$from portal_accounts a where a.active and a.comm is not null loop$a$, $b$from portal_accounts a join portal_push p on p.account_id = a.id where a.active loop$b$),
    (7, 'public.permits_portal_push_trg()', $a$private.permit_push_body(new.data->>'mosque', new.data->>'sheikh', new.until), 'permit/' || new.id); end if;$a$, $b$private.permit_push_body(new.data->>'mosque', new.data->>'sheikh', new.until)); end if;$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v788a: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;
drop function if exists private.portal_permit_push(text, text, text, text);
drop function if exists private.portal_notice_push(uuid);
drop function if exists private.portal_notice_add(text, text, text, text);
drop function if exists private.portal_notice_for(private.portal_notices, public.portal_accounts);

-- المطابق يصدر ويصل المنسق فورًا بلا موظف، وغير المكتمل يذهب إلى رئيس القسم ليسنده (أمر يوسف 22/12/2026)
-- 1) إشعار البوابة يفتح «التصاريح» مباشرة، وتصاريح الكتاب الواحد إشعار واحد
create or replace function private.portal_permit_push(p_comm text, p_title text, p_body text) returns void language plpgsql security definer set search_path to 'public', 'net' as $$
begin
  if not exists (select 1 from portal_push p join portal_accounts a on a.id = p.account_id where a.comm = p_comm and a.active) then return; end if;
  perform net.http_post(url := private.edge_fn_url('portal-push'), body := jsonb_build_object('comm', p_comm, 'title', p_title, 'body', p_body, 'link', 'portal.html#permits'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select v from app_secrets where k = 'hook')));
end $$;
revoke all on function private.portal_permit_push(text, text, text) from public;
create or replace function public.permits_portal_push_trg() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare c text;
begin
  if coalesce(new.act_id, '') = '' or current_setting('permit.batch', true) = 'on' then return new; end if;
  select a.data->>'comm' into c from acts a where a.id = new.act_id;
  if coalesce(c, '') <> '' then perform private.portal_permit_push(c, 'صدر تصريح نشاطكم', 'التصريح ' || coalesce(new.no, '') || '، ' || coalesce(new.data->>'mosque', '') || '، ساري حتى ' || to_char(new.until, 'DD/MM/YYYY')); end if;
  return new; end $$;
do $m$ begin
  perform private.fn_patch('private.permit_auto_reply(text,text,uuid)', 'perform set_config(''app.dept'', dp, true);
  rd :=', 'perform set_config(''app.dept'', dp, true); perform set_config(''permit.batch'', ''on'', true);
  rd :=');
  -- 2) درس له تصريح من هذه الموافقة (أو أطول منها) محسوم قبل أي ملاحظة: كان التنبيه يسبق هذا الفحص فيظهر «يحتاج مراجعتك» لما صدر
  perform private.fn_patch('private.permit_auto_reply(text,text,uuid)', '    -- د) ما يخص النشاط
    if a.id', '    if a.id is not null and not newact and st is distinct from ''excluded'' then
      select p2.no into other from public.permits p2 where p2.act_id = a.id and not coalesce(p2.revoked, false) and (p2.data->''book''->>''no'' = l.no or p2.until >= e) limit 1;
      if found then why := ''له تصريح ساري: '' || other; st := ''skipped''; can := false; end if; end if;
    -- د) ما يخص النشاط
    if a.id');
  execute replace(pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure), '      if why is null then
        select p2.no into other from public.permits p2 where p2.act_id = a.id and not coalesce(p2.revoked, false) and (p2.data->''book''->>''no'' = l.no or p2.until >= e) limit 1;
        if found then why := ''له تصريح ساري: '' || other; st := ''skipped''; end if; end if;
', '');
  -- 3) غير المكتمل لرئيس القسم، ورابطه يفتح قائمة التصاريح وفيها «إسناد لموظف»
  perform private.fn_patch('private.permit_auto_reply(text,text,uuid)', '''موافقة تحتاج مراجعتك قبل التصريح: ''', '''موافقة تحتاج استكمالًا، أسندها لموظف: ''');
  perform private.fn_patch('private.permit_auto_reply(text,text,uuid)', '''#wq:'' || w.id); end loop; end if;', '''#pau:'' || w.id); end loop; end if;
  for r in select y.data->>''comm'' c, count(*) n, min(p2.no) no, min(p2.data->>''mosque'') mos, max(p2.until) u, string_agg(p2.data->>''sheikh'', ''، '' order by p2.no) sh from public.permit_auto x join public.permits p2 on p2.id = x.permit_id join public.acts y on y.id = x.act_id where x.letter_id = l.id and x.state = ''issued'' and p2.issued_at = now() group by 1 loop
    perform private.portal_permit_push(r.c, case when r.n = 1 then ''صدر تصريح نشاطكم'' else ''صدرت تصاريح أنشطتكم'' end, case when r.n = 1 then ''التصريح '' || r.no || ''، '' || coalesce(r.mos, '''') || ''، ساري حتى '' || to_char(r.u, ''DD/MM/YYYY'') else left(''عددها '' || r.n || '': '' || r.sh, 160) end); end loop;
  perform set_config(''permit.batch'', '''', true);');
end $m$;
create or replace function public.permit_notify_recipients() returns setof uuid language sql stable security definer set search_path to 'public' as $$
  with h as (select d.user_id id from dept_heads d join profiles p on p.id = d.user_id and p.active where d.dept = coalesce(nullif(current_setting('app.dept', true), ''), 'com_m') and d.ended_at is null)
  select id from h union all
  select p.id from profiles p where p.active and not exists (select 1 from h) and case when exists (select 1 from settings where key = 'permit_notify_users') then p.id::text in (select jsonb_array_elements_text(coalesce((select value->'ids' from settings where key = 'permit_notify_users'), '[]'::jsonb))) else (p.role = 'admin' or coalesce(p.can_permit, false)) end $$;
do $m$ begin
  perform private.fn_patch('private.notif_settle()', 'x.link like ''#wq:%'' or x.link = ''#permits'' then', 'x.link ~ ''^#(wq|pau):'' or x.link = ''#permits'' then');
  if to_regprocedure('private.notif_settle()') is not null then execute replace(pg_get_functiondef('private.notif_settle()'::regprocedure), 'x.link = ''#wq:'' || a.reply_id or', 'x.link in (''#wq:'' || a.reply_id, ''#pau:'' || a.reply_id) or'); end if;
end $m$;

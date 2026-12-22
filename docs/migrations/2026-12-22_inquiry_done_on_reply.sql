-- الاستفسار يكتمل بالرد عليه (قرار يوسف 22/12/2026): لا إجراء بعده. يصل المنسقَ نص الرد نفسه لا «الحالة: مكتمل»، ولا يتكرر إشعاره إن أُغلق بعد رد سابق.
create or replace function private.req_inquiry_done() returns trigger language plpgsql set search_path to 'pg_catalog' as $f$
declare t text := btrim(coalesce(new.data->>'reply', ''));
begin
  if new.data->>'src' = 'portal' and new.data->>'kind' = 'استفسار' and new.status in ('جديد', 'قيد المراجعة') and t <> '' and t is distinct from btrim(coalesce(old.data->>'reply', ''))
    and t not in ('تم استلام طلبكم، وجاري عمل اللازم.', 'تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها.', 'تم عمل اللازم لطلبكم، وجزاكم الله خيرًا.') then new.status := 'مكتمل'; end if;
  return new;
end $f$;
revoke all on function private.req_inquiry_done() from public, anon, authenticated;
drop trigger if exists req_a_inquiry_done on public.requests;
create trigger req_a_inquiry_done before update of data on public.requests for each row execute function private.req_inquiry_done();

do $m$ declare d text := pg_get_functiondef('public.req_portal_push_trg'::regproc); a text := '  if new.status is distinct from old.status then'; begin
  if strpos(d, 'استفسار') = 0 then
    if strpos(d, a) = 0 then raise exception 'لم يوجد موضع التعديل'; end if;
    execute replace(d, a, '  if new.data->>''kind'' = ''استفسار'' and new.status = ''مكتمل'' and old.status in (''جديد'', ''قيد المراجعة'') then
    if coalesce(new.data->>''reply'','''') <> '''' and new.data->>''reply'' is distinct from old.data->>''reply'' then perform portal_notify(c, ''ردّ جديد من قسم الجاليات'', n || '': '' || left(new.data->>''reply'', 120)); end if;
    if coalesce(new.data->>''reply'','''') <> '''' then return new; end if;
  end if;
' || a);
  end if; end $m$;

update public.requests set status = 'مكتمل', updated_at = now() where data->>'src' = 'portal' and data->>'kind' = 'استفسار' and status in ('جديد', 'قيد المراجعة') and btrim(coalesce(data->>'reply', '')) not in ('', 'تم استلام طلبكم، وجاري عمل اللازم.', 'تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها.', 'تم عمل اللازم لطلبكم، وجزاكم الله خيرًا.');

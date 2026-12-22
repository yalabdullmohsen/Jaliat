-- إشعار انتهى سببه يُؤرشف تلقائيًا (لا يُحذف): تصريح صدر، درس أُلغي، كتاب وصل رده، طلب تغيّرت حالته، ومزامنة عادت (22/12/2026)
create or replace function private.notif_settle() returns int language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare n int := 0; c int; last timestamptz;
begin
  update notifications x set archived_at = now() where x.archived_at is null and x.kind = 'permit_missing' and case
      when x.link like '#wq:%' or x.link = '#permits' then exists (select 1 from permit_auto a where (x.link = '#wq:' || a.reply_id or x.link = '#permits' and a.letter_no = substring(x.title from '\d{4}-\d{4,5}')))
        and not exists (select 1 from permit_auto a where (x.link = '#wq:' || a.reply_id or x.link = '#permits' and a.letter_no = substring(x.title from '\d{4}-\d{4,5}')) and a.state in ('review', 'waiting'))
      when x.link like '#act:%' then not exists (select 1 from acts a where '#act:' || a.id = x.link and a.data->>'status' = 'مجدول') or exists (select 1 from permits p where '#act:' || p.act_id = x.link and not p.revoked and p.issued_at >= x.created_at)
      else false end;
  get diagnostics c = row_count; n := n + c;
  -- كتابنا وصل رده: يبقى إشعار الرد وحده
  update notifications x set archived_at = now() where x.archived_at is null and x.kind = 'wq_new' and exists (select 1 from watheqa_docs w join watheqa_docs r on r.parent = w.id and r.dir = 'in' where x.link = '#wq:' || w.id and w.dir = 'out');
  get diagnostics c = row_count; n := n + c;
  update notifications x set archived_at = now() where x.archived_at is null and x.kind = 'wqx_approval' and exists (select 1 from notifications y where y.user_id = x.user_id and y.link = x.link and y.kind = 'wq_ok');
  get diagnostics c = row_count; n := n + c;
  update notifications x set archived_at = now() from requests q where x.archived_at is null and x.kind = 'request_new' and x.link = '#req:' || q.id and q.status <> 'جديد';
  get diagnostics c = row_count; n := n + c;
  -- ملخص المعلّق يومي: يبقى آخر يوم
  update notifications x set archived_at = now() where x.archived_at is null and x.kind in ('pending_items', 'request_waiting') and exists (select 1 from notifications y where y.user_id = x.user_id and y.kind = x.kind and y.link = x.link and (y.created_at, y.id) > (x.created_at, x.id));
  get diagnostics c = row_count; n := n + c;
  begin select (value->>'last')::timestamptz into last from settings where key = 'watheqa_sync'; exception when others then last := null; end;
  update notifications x set archived_at = now() where x.archived_at is null and x.kind in ('wq_sync_late', 'wqx_alert_stale', 'wqx_alert_sync_pending') and x.created_at < last;
  get diagnostics c = row_count; n := n + c;
  update notifications x set archived_at = now() where x.archived_at is null and x.kind = 'health' and x.created_at < now() - interval '1 day' and not exists (select 1 from health_events h where h.status = 'مفتوح' and h.key like 'cron%');
  get diagnostics c = row_count; return n + c;
end $$;
revoke all on function private.notif_settle() from public;
select cron.schedule('injaz-notif-settle', '*/10 * * * *', 'select private.notif_settle()');
select private.notif_settle();

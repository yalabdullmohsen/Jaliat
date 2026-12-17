-- الحالة: طُبّق في 18/12/2026 بموافقة يوسف.
-- حذف تقرير الخطبة الملغى من القاعدة: الجدول الفارغ sermon_reports و20 دالة. بموافقة يوسف الصريحة 18/12/2026.
-- بلا CASCADE: يتوقف الحذف إن وُجد فيه صف أو اعتمد عليه شيء. الاسترجاع: 2026-12-18_v411_drop_khutbah_report.down.sql
do $chk$ begin if exists (select 1 from public.sermon_reports) then raise exception 'الجدول ليس فارغًا'; end if; end $chk$;
select private.fn_patch('public.portal_me_requests(text)'::regprocedure, $x$    select jsonb_build_object('k', 'sreport', 'id', s.id, 'at', s.created_at, 'kind', s.kind, 'title', s.title, 'day', s.day, 'mosque', s.mosque,
      'st', case s.status when 'جديد' then 'w' when 'ملاحظة' then 'note' else 'ok' end, 'reason', case when s.status = 'ملاحظة' then s.review->>'note' end)
      from sermon_reports s where s.comm = a.comm and (co or s.account_id = a.id) and s.created_at > now() - interval '180 days'
    union all
$x$, '');
select private.fn_patch('public.jlm_staff_portal_inbox()'::regprocedure, $x$    select jsonb_build_object('k', 'sreport', 'id', s.id, 'comm', s.comm, 'who', s.coord, 'pk', 'c:' || coalesce(s.comm, ''), 'at', s.created_at,
      'sum', jsonb_build_object('kind', s.kind, 'khatib', s.khatib, 'mosque', s.mosque, 'day', s.day, 'title', s.title))
      from sermon_reports s where s.status = 'جديد'
    union all
$x$, '');
drop trigger sr_notify on public.sermon_reports;
drop function public.sr_notify();
drop function public.portal_sreport_remind();
drop function public.jln_portal_sreport_remind();
drop function public.staff_sreports(text);
drop function public.jlm_staff_sreports(text);
drop function public.staff_sreport_review(bigint,text,text);
drop function public.jlm_staff_sreport_review(bigint,text,text);
drop function public.portal_me_sreport(text,jsonb);
drop function public.jlm_portal_me_sreport(text,jsonb);
drop function public.portal_me_sreport_ctx(text);
drop function public.jlm_portal_me_sreport_ctx(text);
drop function public.portal_me_sreport_media(text,bigint,jsonb);
drop function public.jlm_portal_me_sreport_media(text,bigint,jsonb);
drop function public.portal_me_sreports_mine(text);
drop function public.jlm_portal_me_sreports_mine(text);
drop function public.sr_media(portal_accounts,jsonb,jsonb);
drop function public.sr_path_ok(portal_accounts,text);
drop function public.sr_int(jsonb,text,integer,integer,text);
drop function public.sr_items(jsonb);
drop function public.sr_civil_ok(text);
drop table public.sermon_reports;

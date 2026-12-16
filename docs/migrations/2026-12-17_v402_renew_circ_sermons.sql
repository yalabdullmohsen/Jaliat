-- v402 (مطبّق على القاعدة 16/12/2026): التجديد قبل أسبوعين بسببه، وتذكير يوم يفتح؛ تعميم الموظف باعتماد رئيس القسم؛ لا تنبيه نقص خطب قبل 1/1/2027
create or replace function public.doc_renew_why(p_dept text, p_doc text) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $function$
  with td as (select (now() at time zone 'Asia/Kuwait')::date d), l as (select count(*) n, bool_or(x.due) due, min(x.until) u from lesson_due(p_dept, p_doc) x),
  e as (select case when l.n > 0 then case when l.due then null else l.u end else (select max(private.iso_date(x->>'end')) from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when p_dept = 'com_m' then 'docs' else p_dept || ':docs' end and x->>'no' = p_doc) end u from l)
  select 'موافقتك سارية حتى ' || to_char(e.u, 'DD/MM/YYYY') || '. يفتح التجديد في ' || to_char(e.u - 14, 'DD/MM/YYYY') || '، قبل انتهائها بأسبوعين.' from e, td where e.u > td.d + 14 $function$;
-- portal_submit: «تجديد» بلا موافقة محددة مرفوض، والموافقة من جاليته، ثم doc_renew_why (private.fn_patch)
create or replace function public.jln_portal_expiry_push() returns void language plpgsql security definer set search_path to 'public' as $function$
declare d record; k int; td date := (now() at time zone 'Asia/Kuwait')::date;
begin for d in select x.comm, x.no, coalesce(z.u, x.e) e from (select distinct on (x->>'no') x->>'comm' comm, x->>'no' no, (x->>'end')::date e from refs r, jsonb_array_elements(r.data->'list') x where r.id = public.jl_ref('docs') and x->>'end' ~ '^\d{4}-\d{2}-\d{2}$' order by x->>'no', x->>'end' desc) x
    left join (select q.doc, min(q.until) u from lesson_due(public.cur_dept()) q group by q.doc) z on z.doc = x.no
   where coalesce(z.u, x.e) - td in (14, 3, 0) and not exists (select 1 from renew_answers a where a.doc_no = x.no) and pa_renew_req(x.no) is null loop
    k := d.e - td;
    perform portal_notify(d.comm, case k when 14 then 'فُتح تجديد موافقتك اليوم' when 0 then 'انتهت موافقتك اليوم' else 'موافقتك تقترب من نهايتها' end,
      'الموافقة ' || d.no || case when k = 0 then ' تنتهي اليوم ' else ' تنتهي في ' end || to_char(d.e, 'DD/MM/YYYY') || '. افتح البوابة واضغط «تجديد»');
  end loop; end $function$;
-- الخطب والمكافآت من 1/1/2027: tracking_epochs.rewards = 2027-01-01، ويقرؤه jln_daily_notify وexec_dashboard وjln_portal_sreport_remind وjln_portal_sermon_window_push عبر trk_since
update public.tracking_epochs set since = '2027-01-01' where kind = 'rewards';
create table if not exists public.circ_drafts (id uuid primary key default gen_random_uuid(), title text not null, body text not null, aud text not null check (aud in ('all','staff','portal')), dept text not null default public.cur_dept(),
  by uuid not null default auth.uid(), at timestamptz not null default now(), status text not null default 'بانتظار' check (status in ('بانتظار','معتمد','مرفوض','مسحوب')), reason text, decided_by uuid, decided_at timestamptz, circ_id uuid, orig jsonb);
alter table public.circ_drafts enable row level security;
revoke all on public.circ_drafts from public, anon, authenticated; grant select on public.circ_drafts to authenticated;
drop policy if exists circ_drafts_read on public.circ_drafts;
create policy circ_drafts_read on public.circ_drafts for select to authenticated using ((select my_role()) is not null and dept = (select cur_dept()) and (by = (select auth.uid()) or (select is_section_head())));
-- الدوال: circ_propose(title, body, aud) للموظف، circ_decide(id, ok, reason, title, body, aud) لرئيس القسم وحده والرفض بسبب، circ_withdraw(id) للكاتب. ممنوحة لـauthenticated فقط
-- سؤال المكافآت 11 لعبد الكريم وحده، و14 مغلق بعبارة التحويل (أمر يوسف 16/12/2026)
revoke all on function public.doc_renew_why(text, text) from public, anon;
revoke all on function public.jln_portal_expiry_push() from public, anon;

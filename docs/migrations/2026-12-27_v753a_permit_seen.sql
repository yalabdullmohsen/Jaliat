-- v753a (طلب يوسف 27/12/2026): من لم يفعّل الإشعارات يرى عند دخوله البوابة ما صدر له من تصاريح ولم يره بعد، على أي جهاز دخل منه.
-- سطر لكل حساب وتصريح رآه: المنسق ونائبه كلٌّ بحسابه، فرؤية أحدهما لا تُخفي التنبيه عن الآخر.
create table if not exists private.portal_permit_seen (
  account_id uuid not null references public.portal_accounts(id) on delete cascade,
  permit_id uuid not null references public.permits(id) on delete cascade,
  seen_at timestamptz not null default now(), primary key (account_id, permit_id));
create index if not exists portal_permit_seen_permit on private.portal_permit_seen (permit_id);
alter table private.portal_permit_seen enable row level security;
revoke all on private.portal_permit_seen from public;
create or replace function public.portal_me_permit_seen(p_s text, p_ids uuid[] default '{}') returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare a public.portal_accounts := public.pa_acc(p_s, true); td date := (now() at time zone 'Asia/Kuwait')::date;
begin
  if coalesce(a.role, '') not in ('منسق', 'نائب') then return jsonb_build_object('ok', false); end if;
  if cardinality(p_ids) > 0 then   /* ما لجاليته وحدها، والسجل لحسابه وحده */
    insert into private.portal_permit_seen (account_id, permit_id)
      select a.id, p.id from public.permits p join public.acts x on x.id = p.act_id
      where p.id = any (p_ids[1:500]) and x.dept = a.dept and (x.data->>'comm' = a.comm or x.data->>'comm' = nullif(public.pa_family(a.comm), ''))
      on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true, 'seen', (select coalesce(jsonb_agg(s.permit_id), '[]') from private.portal_permit_seen s join public.permits p on p.id = s.permit_id where s.account_id = a.id and p.issued_at > now() - interval '40 days'));
end $f$;
revoke all on function public.portal_me_permit_seen(text, uuid[]) from public;
grant execute on function public.portal_me_permit_seen(text, uuid[]) to anon, authenticated, service_role;
-- نص الإشعار (أمره 27/12/2026): المسجد والمحاضر والمدة، ثم كيف يتابع. الضغط عليه يفتح «التصاريح»
create or replace function private.permit_push_body(p_mos text, p_lect text, p_until date, p_n bigint default 1) returns text language sql immutable set search_path to 'pg_catalog' as $f$
  select case when p_n > 1 then 'عددها ' || p_n || coalesce('، للمحاضرين: ' || left(nullif(p_lect, ''), 90) || case when length(p_lect) > 90 then '…' else '' end, '')
              else concat_ws('، ', nullif(regexp_replace(coalesce(p_mos, ''), '، محافظة.*$', ''), ''), 'المحاضر: ' || nullif(p_lect, ''), 'ساري حتى ' || to_char(p_until, 'DD/MM/YYYY')) end
      || E'.\nاضغط هنا للعرض والتنزيل، وللمتابعة لاحقًا: بوابة إنجاز ثم «التصاريح».' $f$;
revoke all on function private.permit_push_body(text, text, date, bigint) from public;
do $do$ declare r record; d text; begin
  for r in select * from (values
    (1, 'public.permits_portal_push_trg()', $x$'التصريح ' || coalesce(new.no, '') || '، ' || coalesce(new.data->>'mosque', '') || '، ساري حتى ' || to_char(new.until, 'DD/MM/YYYY')$x$, $x$private.permit_push_body(new.data->>'mosque', new.data->>'sheikh', new.until)$x$),
    (2, 'private.permit_auto_reply(text,text,uuid)', $x$'التصريح ' || r.no || '، ' || coalesce(r.mos, '') || '، ساري حتى ' || to_char(r.u, 'DD/MM/YYYY') else left('عددها ' || r.n || ': ' || r.sh, 160) end$x$, $x$private.permit_push_body(r.mos, r.sh, r.u) else private.permit_push_body(null, r.sh, null, r.n) end$x$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v753a: % ليست كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;

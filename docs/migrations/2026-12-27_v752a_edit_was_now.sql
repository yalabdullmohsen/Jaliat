-- v752a (طلب يوسف 27/12/2026: «شنو كانت، شنو صارت»): بعد اعتماد تعديل النشاط تبقى بطاقته تعرض القيمة السابقة والحالية من سجل التعديل
create or replace function private.act_edit_done(r public.requests) returns jsonb language plpgsql stable set search_path to 'pg_catalog', 'public' as $f$
declare l record; mos jsonb; ch jsonb;
begin
  if r.status is distinct from 'معتمد' then return '{}'; end if;
  select x.before b, x.after a, x.at into l from private.act_edit_log x where x.req_id = r.id and x.act_id = r.data->>'act_ref' order by x.id desc limit 1;
  if l.b is null then return '{}'; end if;
  select data->'list' into mos from public.refs where id = case when r.dept = 'com_m' then '' else r.dept || ':' end || 'mosques';
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('k', k.t, 'days', case when k.f = 'days' then true end, 'from', v.b, 'to', v.a)) order by k.i) into ch
    from (values (1, 'status', 'الحالة'), (2, 'comm', 'المنسق'), (3, 'lect', 'المحاضر'), (4, 'mosque', 'المسجد'), (5, 'days', 'الأيام'), (6, 'time', 'الوقت')) k(i, f, t),
    lateral (select case when k.f = 'days' and coalesce((l.b->>'daily')::boolean, false) then 'يوميًا'
                         when k.f = 'mosque' then coalesce((select m->>'name' from jsonb_array_elements(mos) m where m->>'id' = l.b->>'mosque' limit 1), l.b->>'mosRaw', '') else coalesce(l.b->>k.f, '') end b,
                    case when k.f = 'mosque' then coalesce((select m->>'name' from jsonb_array_elements(mos) m where m->>'id' = l.a->>'mosque' limit 1), l.a->>'mosRaw', '') else coalesce(l.a->>k.f, '') end a) v
    where v.a is distinct from v.b;
  return case when ch is null then '{}'::jsonb else jsonb_build_object('changes', ch, 'done_at', l.at) end;
end $f$;
revoke all on function private.act_edit_done(public.requests) from public;
create or replace function public.act_edit_preview(p_req uuid) returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select private.act_edit_match(r) || private.act_edit_done(r) from private.req_staff(p_req, array['تعديل', 'إيقاف']) r $f$;

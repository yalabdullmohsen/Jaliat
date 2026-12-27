-- تراجع v743a: يعيد الجدول والدوال إلى نصها السابق حرفيًا. لا يمس أي تسجيل.
create table if not exists public.mosque_geo (dept text not null, mosque text not null, lat numeric not null, lng numeric not null, rec_id uuid, set_by uuid, set_at timestamptz not null default now(), primary key (dept, mosque));
alter table public.mosque_geo enable row level security;
revoke all on public.mosque_geo from anon, authenticated;
CREATE OR REPLACE FUNCTION private.geo_m(a1 numeric, n1 numeric, a2 numeric, n2 numeric)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
  select round(6371000 * 2 * asin(least(1, sqrt(power(sin(radians((a2 - a1)::float8) / 2), 2) + cos(radians(a1::float8)) * cos(radians(a2::float8)) * power(sin(radians((n2 - n1)::float8) / 2), 2)))))::int $function$
;
CREATE OR REPLACE FUNCTION public.rec_geo(g jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
declare la numeric; ln numeric; ac int; t timestamptz;
begin
  if g is null or jsonb_typeof(g) <> 'object' then return null; end if;
  if coalesce(g->>'lat', '') ~ '^-?\d{1,3}(\.\d{1,12})?$' and coalesce(g->>'lng', '') ~ '^-?\d{1,3}(\.\d{1,12})?$' then
    la := round((g->>'lat')::numeric, 4); ln := round((g->>'lng')::numeric, 4);
    if abs(la) > 90 or abs(ln) > 180 then return jsonb_build_object('err', 'bad'); end if;
    ac := case when coalesce(g->>'acc', '') ~ '^\d{1,7}$' then (g->>'acc')::int end;
    begin t := (g->>'at')::timestamptz; exception when others then t := null; end;
    return jsonb_strip_nulls(jsonb_build_object('lat', la, 'lng', ln, 'acc', ac, 'at', t));
  end if;
  return jsonb_build_object('err', case when g->>'err' in ('denied', 'off', 'timeout', 'none') then g->>'err' else 'none' end);
end $function$
;
CREATE OR REPLACE FUNCTION private.rec_ref(p_dept text, p_mosque text, p_khatib text, g jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare m public.mosque_geo; d int; n int;
begin
  if g ? 'lat' then
    if coalesce((g->>'acc')::numeric, 9999) > 1500 then return '{}'; end if;
    select * into m from public.mosque_geo where dept = p_dept and mosque = p_mosque; if m.lat is null then return '{}'; end if;
    d := private.geo_m((g->>'lat')::numeric, (g->>'lng')::numeric, m.lat, m.lng);
    return case when d > 250 + coalesce((g->>'acc')::numeric, 0) then jsonb_build_object('ref', 'out', 'ref_m', d) else '{}'::jsonb end;
  end if;
  select count(*) into n from public.sermon_recs r where r.dept = p_dept and public.lsn_tok(r.khatib) = public.lsn_tok(p_khatib) and r.created_at > greatest(now() - interval '90 days', '2026-12-16 12:00+03') and not coalesce(r.proof->'geo' ? 'lat', false) and not coalesce(r.proof ?| array['withdrawn', 'ref_dec'], false);
  return case when n >= 2 then jsonb_build_object('ref', 'nogeo', 'ref_n', n + 1) else '{}'::jsonb end; end $function$
;
CREATE OR REPLACE FUNCTION public.mosque_geo_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if public.my_role() is null then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('mosque', mosque, 'lat', lat, 'lng', lng, 'at', set_at)), '[]') from public.mosque_geo where dept = public.cur_dept() and public.dept_ok(dept));
end $function$
;
CREATE OR REPLACE FUNCTION public.mosque_geo_set(p_rec uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r public.sermon_recs; g jsonb;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then raise exception 'غير مخوّل' using errcode = '42501'; end if;
  select * into r from public.sermon_recs where id = p_rec; g := r.proof->'geo';
  if r.id is null or r.dept is distinct from public.cur_dept() or not coalesce(public.dept_ok(r.dept), false) then raise exception 'التسجيل غير موجود'; end if;
  if g->>'lat' is null or btrim(coalesce(r.mosque, '')) = '' then raise exception 'لا موقع مع هذا التسجيل'; end if;
  if coalesce((g->>'acc')::int, 99999) > 200 then raise exception 'دقة هذا الموقع لا تكفي لاعتماده'; end if;
  insert into public.mosque_geo (dept, mosque, lat, lng, rec_id, set_by) values (r.dept, r.mosque, (g->>'lat')::numeric, (g->>'lng')::numeric, r.id, auth.uid())
  on conflict (dept, mosque) do update set lat = excluded.lat, lng = excluded.lng, rec_id = excluded.rec_id, set_by = excluded.set_by, set_at = now();
  return jsonb_build_object('ok', true);
end $function$
;
CREATE OR REPLACE FUNCTION public.rec_ref_decide(p_rec uuid, p_ok boolean, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare r sermon_recs;
begin
  select * into r from sermon_recs where id = p_rec for update;
  if r.id is null or r.dept is distinct from public.cur_dept() then raise exception 'التسجيل غير موجود'; end if;
  if not (coalesce(public.is_dept_head(r.dept), false) or coalesce(public.is_owner(), false)) then raise exception 'القرار لرئيس القسم' using errcode = '42501'; end if;
  update sermon_recs set proof = coalesce(proof, '{}') || jsonb_build_object('ref_dec', jsonb_strip_nulls(jsonb_build_object('ok', p_ok, 'by', auth.uid(), 'at', now(), 'note', nullif(left(btrim(coalesce(p_note, '')), 300), '')))) where id = p_rec;
  perform public.portal_notify(r.comm, case when p_ok then 'قُبل التسجيل' else 'لم يُحتسب التسجيل' end, concat_ws(' · ', r.khatib, r.mosque, to_char(r.fri, 'DD/MM/YYYY'), nullif(btrim(coalesce(p_note, '')), '')));
  return jsonb_build_object('ok', true); end $function$
;
revoke all on function private.geo_m(numeric, numeric, numeric, numeric), private.rec_ref(text, text, text, jsonb), public.rec_geo(jsonb), public.mosque_geo_list(), public.mosque_geo_set(uuid), public.rec_ref_decide(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.mosque_geo_list(), public.mosque_geo_set(uuid), public.rec_ref_decide(uuid, boolean, text) to authenticated, service_role;
grant execute on function public.rec_geo(jsonb) to service_role;
do $mig$ declare r record; d text; o oid; begin
  for r in select * from (values
    (0, 'public', 'jlm_portal_me_sermon', $a$  if chk is not null then pf := pf || jsonb_build_object('check', chk); end if;
$a$, $b$  if chk is not null then pf := pf || jsonb_build_object('check', chk); end if;
  if rec_geo(p->'geo') is not null then pf := pf || jsonb_build_object('geo', rec_geo(p->'geo')); end if;
$b$),
    (1, 'public', 'jlm_portal_me_sermon', $a$  if coalesce(p->>'wall','') ~ '^\d{1,5}$' then pf := pf || jsonb_build_object('wall', (p->>'wall')::int); end if;
$a$, $b$  if coalesce(p->>'wall','') ~ '^\d{1,5}$' then pf := pf || jsonb_build_object('wall', (p->>'wall')::int); end if;
  pf := pf || private.rec_ref(a.dept, case when useT then tk.mosque when off then mos_o else left(coalesce(p->>'mosque',''),120) end, left(trim(p->>'khatib'),80), coalesce(pf->'geo', '{}'));
$b$),
    (2, 'public', 'jlm_portal_me_sermon', $a$ || trim(p->>'khatib'), '#sermrec', null);
$a$, $b$ || trim(p->>'khatib'), '#sermrec', null);
  if not coalesce(pf->'geo' ? 'lat', false) then perform portal_notify(a.comm, 'تسجيل بلا موقع', trim(p->>'khatib') || ': وصل التسجيل بلا موقع. اسمحوا بالموقع قبل التسجيل القادم، وبعد ثلاث مرات يُحال إلى رئيس القسم.'); end if;
  if pf ? 'ref' then perform notify(h.user_id, 'rec_refer', case pf->>'ref' when 'out' then 'تسجيل خارج المسجد' else 'تسجيلات متكررة بلا موقع' end, a.comm || '، ' || trim(p->>'khatib'), '#sermrec') from dept_heads h where h.dept = a.dept and h.ended_at is null; end if;
$b$),
    (3, 'private', 'kh_sync', $a$    update rec_links set mosque = new.data->>'mosque' where kind = 'sermon' and mosque = old.data->>'mosque';
$a$, $b$    update rec_links set mosque = new.data->>'mosque' where kind = 'sermon' and mosque = old.data->>'mosque';
    if not exists (select 1 from mosque_geo where dept = new.dept and mosque = new.data->>'mosque') then update mosque_geo set mosque = new.data->>'mosque' where dept = new.dept and mosque = old.data->>'mosque'; end if;
$b$),
    (4, 'public', 'read_pack', $a$'rec_open_list','my_perms'$a$, $b$'rec_open_list','mosque_geo_list','my_perms'$b$)
  ) x(i, s, f, a, b) order by i loop
    select p.oid into strict o from pg_proc p where p.pronamespace = r.s::regnamespace and p.proname = r.f;
    d := pg_get_functiondef(o);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v743a: % ليس كما هو متوقع (%)', r.f, r.i; end if;
    execute replace(d, r.a, r.b);
  end loop; end $mig$;
update public.data_sources set tables = array_append(tables, 'mosque_geo') where entity = 'mosques' and not 'mosque_geo' = any (tables);

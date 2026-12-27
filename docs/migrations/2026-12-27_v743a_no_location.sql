-- v743a (أمر يوسف 27/12/2026): إلغاء الموقع الجغرافي للتسجيلات كاملًا.
-- لا يُحفظ موقع مع التسجيل، ولا تنبيه «بلا موقع» للمنسق، ولا إحالة لرئيس القسم بسببه. لا يمس أي تسجيل محفوظ ولا قرارًا سابقًا.
set local lock_timeout = '10s';
do $mig$ declare r record; d text; o oid; begin
  for r in select * from (values
    (0, 'public', 'jlm_portal_me_sermon', $a$  if rec_geo(p->'geo') is not null then pf := pf || jsonb_build_object('geo', rec_geo(p->'geo')); end if;
$a$, $b$$b$),
    (1, 'public', 'jlm_portal_me_sermon', $a$  pf := pf || private.rec_ref(a.dept, case when useT then tk.mosque when off then mos_o else left(coalesce(p->>'mosque',''),120) end, left(trim(p->>'khatib'),80), coalesce(pf->'geo', '{}'));
$a$, $b$$b$),
    (2, 'public', 'jlm_portal_me_sermon', $a$  if not coalesce(pf->'geo' ? 'lat', false) then perform portal_notify(a.comm, 'تسجيل بلا موقع', trim(p->>'khatib') || ': وصل التسجيل بلا موقع. اسمحوا بالموقع قبل التسجيل القادم، وبعد ثلاث مرات يُحال إلى رئيس القسم.'); end if;
$a$, $b$$b$),
    (3, 'public', 'jlm_portal_me_sermon', $a$  if pf ? 'ref' then perform notify(h.user_id, 'rec_refer', case pf->>'ref' when 'out' then 'تسجيل خارج المسجد' else 'تسجيلات متكررة بلا موقع' end, a.comm || '، ' || trim(p->>'khatib'), '#sermrec') from dept_heads h where h.dept = a.dept and h.ended_at is null; end if;
$a$, $b$$b$),
    (4, 'private', 'kh_sync', $a$    if not exists (select 1 from mosque_geo where dept = new.dept and mosque = new.data->>'mosque') then update mosque_geo set mosque = new.data->>'mosque' where dept = new.dept and mosque = old.data->>'mosque'; end if;
$a$, $b$$b$),
    (5, 'public', 'read_pack', $a$'rec_open_list','mosque_geo_list','my_perms'$a$, $b$'rec_open_list','my_perms'$b$)
  ) x(i, s, f, a, b) order by i loop
    select p.oid into strict o from pg_proc p where p.pronamespace = r.s::regnamespace and p.proname = r.f;
    d := pg_get_functiondef(o);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v743a: % ليس كما هو متوقع (%)', r.f, r.i; end if;
    execute replace(d, r.a, r.b);
  end loop; end $mig$;
do $chk$ begin
  if exists (select 1 from public.mosque_geo) then raise exception 'v743a: جدول مواقع المساجد ليس فارغًا'; end if;
  if exists (select 1 from public.sermon_recs where proof ? 'ref' and not proof ?| array['ref_dec', 'withdrawn']) then raise exception 'v743a: إحالة تنتظر قرارًا'; end if;
end $chk$;
drop function public.mosque_geo_set(uuid);
drop function public.mosque_geo_list();
drop function public.rec_ref_decide(uuid, boolean, text);
drop function private.rec_ref(text, text, text, jsonb);
drop function private.geo_m(numeric, numeric, numeric, numeric);
drop function public.rec_geo(jsonb);
drop table public.mosque_geo;
update public.data_sources set tables = array_remove(tables, 'mosque_geo') where entity = 'mosques';

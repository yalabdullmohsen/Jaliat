-- v380 (15/12/2026، قرار يوسف: «خل التسجيل حتى لو دقيقة أو دقيقتين، حنا بعدين ندقق»)
-- 1) لا يُرفض تسجيل لقصر مدته أو لعدم تطابق حجمه معها؛ يُقبل ويُعلَّم للتدقيق في proof.check: low (صوت ناقص)، short (أقل من دقيقة)، time، big.
-- 2) التسجيل القصير أو الناقص لا يمنع تسجيل الخطبة الحقيقية للمسجد نفسه (jl_rec_full: 5 دقائق فأكثر وبلا علامة).
-- 3) تسجيل دون اتصال في غير الجمعة وما بعدها بيومين يُحفظ بيومه ولا يُنسب لجمعة ماضية (كالتسجيل المتصل).
-- 4) طلب الحساب بالهاتف ممن رقمه المدني في كشف الخطباء يُسجَّل «شيخ/خطيب» باسمه، لا طلب موظف بلا اسم. والموافقة تبقى للقسم.
create or replace function public.jl_rec_min() returns integer language sql stable set search_path to 'public' as $f$ select 1 $f$;

create or replace function public.jl_rec_full(p_secs integer, p_proof jsonb) returns boolean language sql immutable set search_path to 'pg_catalog' as $f$
  select coalesce(p_secs, 0) >= 300 and coalesce(p_proof->>'check', '') = '' $f$;
revoke all on function public.jl_rec_full(integer, jsonb) from public, anon, authenticated;

do $do$
declare s text; n int;
  procedure_missing constant text := 'لم يُعثر على النص المتوقع: ';
  r record;
begin
  s := pg_get_functiondef('public.jlm_portal_me_sermon(text,jsonb)'::regprocedure);
  for r in select * from (values
    (1, $q$    if sc is null or sc < jl_rec_min() or sc > 3700 then return jsonb_build_object('ok',false,'msg','مدة التسجيل غير صحيحة، سجّل كاملاً'); end if;
    if ob.sz < sc * 300 or ob.sz > sc * 40000 then return jsonb_build_object('ok',false,'msg','التسجيل لا يطابق مدته، سجّل مباشرة من البوابة'); end if;
$q$, $q$    chk := case when sc is null or sc > 3700 then 'time' end; sc := least(greatest(coalesce(sc, 0), 0), 3700);
$q$),
    (2, $q$    if sc is null or sc < jl_rec_min() or sc > extract(epoch from (now() - tk.started_at))::int + 90 then return jsonb_build_object('ok',false,'msg','مدة التسجيل غير صحيحة، سجّل كاملاً'); end if;
$q$, $q$    chk := case when sc is null or sc > extract(epoch from (now() - tk.started_at))::int + 90 then 'time' end; sc := least(greatest(coalesce(sc, 0), 0), extract(epoch from (now() - tk.started_at))::int + 90);
$q$),
    (3, $q$    if ob.sz < sc * 300 or ob.sz > sc * 40000 then return jsonb_build_object('ok',false,'msg','التسجيل لا يطابق مدته، سجّل مباشرة من البوابة'); end if;
$q$, ''),
    (4, $q$inr boolean := true; rd date;$q$, $q$inr boolean := true; rd date; chk text;$q$),
    (5, $q$fri_o := rd - ((extract(dow from rd)::int + 2) % 7);$q$, $q$fri_o := case when (extract(dow from rd)::int + 2) % 7 <= 2 then rd - ((extract(dow from rd)::int + 2) % 7) else rd end;$q$),
    (6, $q$kind = 'sermon' and fri = fri_o and mosque = mos_o)$q$, $q$kind = 'sermon' and fri = fri_o and mosque = mos_o and jl_rec_full(secs, proof))$q$),
    (7, $q$kind = 'lesson' and fri = fri_o)$q$, $q$kind = 'lesson' and fri = fri_o and jl_rec_full(secs, proof))$q$),
    (8, $q$kind = 'sermon' and fri = tk.fri and mosque = tk.mosque)$q$, $q$kind = 'sermon' and fri = tk.fri and mosque = tk.mosque and jl_rec_full(secs, proof))$q$),
    (9, $q$kind = 'lesson' and fri = tk.fri)$q$, $q$kind = 'lesson' and fri = tk.fri and jl_rec_full(secs, proof))$q$),
    (10, $q$  insert into sermon_recs(comm,$q$, $q$  chk := coalesce(chk, case when coalesce(sc, 0) = 0 or ob.sz < sc * 1000 then 'low' when ob.sz > sc * 40000 then 'big' when sc < 60 then 'short' end);
  if chk is not null then pf := pf || jsonb_build_object('check', chk); end if;
  if coalesce(p->>'wall','') ~ '^\d{1,5}$' then pf := pf || jsonb_build_object('wall', (p->>'wall')::int); end if;
  insert into sermon_recs(comm,$q$)) v(i, a, b) order by i loop
    n := (length(s) - length(replace(s, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '% % (%)', procedure_missing, r.i, n; end if;
    s := replace(s, r.a, r.b);
  end loop;
  execute s;

  s := pg_get_functiondef('public.jlm_portal_sermon_start(text,jsonb)'::regprocedure);
  if position($q$fri = f and mosque = m)$q$ in s) = 0 then raise exception 'sermon_start'; end if;
  execute replace(s, $q$fri = f and mosque = m)$q$, $q$fri = f and mosque = m and jl_rec_full(secs, proof))$q$);
  s := pg_get_functiondef('public.jlm_portal_lesson_start(text,jsonb)'::regprocedure);
  if position($q$kind = 'lesson' and fri = t) then$q$ in s) = 0 then raise exception 'lesson_start'; end if;
  execute replace(s, $q$kind = 'lesson' and fri = t) then$q$, $q$kind = 'lesson' and fri = t and jl_rec_full(secs, proof)) then$q$);
  s := pg_get_functiondef('public.jlm_portal_sermon_window(text)'::regprocedure);
  if position($q$fri = (w->>'fri')::date)$q$ in s) = 0 then raise exception 'sermon_window'; end if;
  execute replace(s, $q$fri = (w->>'fri')::date)$q$, $q$fri = (w->>'fri')::date and jl_rec_full(secs, proof))$q$);
end $do$;

-- مطابقة صاحب الطلب بكشف خطباء الجاليات بالرقم المدني (الأساسي أو الاحتياط)
create or replace function public.jl_khatib_by_civil(p_civil text)
returns table(name text, comm text, label text, mosques text) language sql stable security definer set search_path to 'public' as $f$
  with k as (select case when x.data->>'pid' = p_civil then x.data->>'pri' else x.data->>'bak' end nm, x.data->>'comm' cm, x.data->>'label' lb, x.data->>'mosque' mq
               from khatibs x where length(coalesce(p_civil, '')) = 12 and p_civil in (x.data->>'pid', x.data->>'bid'))
  select max(nm), (select max(l.comm) from coord_links l where l.active and l.comm = max(k.cm)), max(lb), string_agg(mq, '، ' order by mq) from k having count(*) > 0 and coalesce(max(nm), '') <> '' $f$;
revoke all on function public.jl_khatib_by_civil(text) from public, anon, authenticated;

create or replace function public.portal_staff_signup_req(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare c text := pa_digits(p->>'civil'); pin text := pa_digits(p->>'pin'); ph text := right(pa_digits(p->>'phone'), 8); k record;
begin
  if length(c) <> 12 then return jsonb_build_object('ok', false, 'msg', 'الرقم المدني 12 رقماً'); end if;
  if length(pin) < 4 or length(pin) > 8 then return jsonb_build_object('ok', false, 'msg', 'الرمز السري من 4 إلى 8 أرقام'); end if;
  if (select count(*) from portal_signups where created_at > now() - interval '1 hour') > 30 then return jsonb_build_object('ok', false, 'msg', 'طلبات كثيرة، حاول بعد قليل'); end if;
  if exists (select 1 from portal_signups where civil = c and status = 'pending') then return jsonb_build_object('ok', true, 'pending', true); end if;
  select * into k from jl_khatib_by_civil(c);
  if found then
    insert into portal_signups(kind, comm, name, civil, phone, pin_hash, lang, notes)
      values ('sheikh', k.comm, left(k.name, 80), c, left(trim(p->>'phone'), 20), crypt(pin, gen_salt('bf')), left(k.label, 40), left('مطابق لكشف الخطباء: ' || k.mosques, 300));
    perform notify_team('portal_signup', 'طلب حساب شيخ/خطيب في بوابة إنجاز', k.name || ' · ' || coalesce(k.comm, 'حدّد الجالية عند الموافقة'), '#portal', null);
    return jsonb_build_object('ok', true, 'pending', true);
  end if;
  insert into portal_signups(kind, comm, name, civil, phone, pin_hash) values ('staff', null, left(coalesce(nullif(trim(p->>'name'), ''), 'طلب حساب بالهاتف ' || ph), 80), c, left(trim(p->>'phone'), 20), crypt(pin, gen_salt('bf')));
  perform notify_team('portal_signup', 'طلب حساب في بوابة إنجاز (هاتف غير مسجّل لمنسق)', 'الهاتف ' || ph || '، حدّد الجالية عند الموافقة', '#portal', null);
  return jsonb_build_object('ok', true, 'pending', true);
end $f$;

-- الطلبات العالقة من المسار القديم: تُسمّى وتُصنّف فقط، وتبقى بانتظار موافقة القسم
update public.portal_signups g set kind = 'sheikh', name = left(k.name, 80), comm = k.comm, lang = left(k.label, 40), notes = left('مطابق لكشف الخطباء: ' || k.mosques, 300)
  from public.portal_signups g2 cross join lateral public.jl_khatib_by_civil(g2.civil) k
 where g.id = g2.id and g.status = 'pending' and g.kind = 'staff';

-- 5) التسجيل الناقص الصوت لا يُحسب تنفيذًا للدرس (مطابق add219)
do $do$
declare s text := pg_get_functiondef('public.act_exec(text[])'::regprocedure); a text := $q$where r.kind = 'lesson' and r.act_id is not null$q$;
begin
  if position(a in s) = 0 then raise exception 'act_exec'; end if;
  if s not like '%''check''%' then execute replace(s, a, a || $q$ and coalesce(r.proof->>'check', '') <> 'low'$q$); end if;
end $do$;

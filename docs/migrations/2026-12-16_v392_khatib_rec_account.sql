-- v392 (16/12/2026، طلب يوسف): حساب تسجيل للخطيب والمحاضر من رابط عام واحد (portal.html#rec) مفتوح في أي وقت ولأي أحد.
-- الحساب للتسجيل فقط: دور «مسجّل» برابط kind='any' (خطبة الجمعة والدروس). لا يرى إلا تسجيلاته ودروس جاليته بلا أسماء غيره.
-- من رقمه غير موجود في كشف الخطباء يُقبل تسجيله ويُعلَّم للموظف (proof.open_unv)، ولا يمنع تسجيل الخطيب الحقيقي.
-- الإيقاف وتعيين رمز جديد من «حسابات البوابة» القائمة عند الموظف (staff_portal_accounts).
-- يحتاج private.fn_patch (ترحيل renewal_permit_link).
alter table public.rec_links drop constraint if exists rec_links_kind_check;
alter table public.rec_links add constraint rec_links_kind_check check (kind in ('sermon', 'lesson', 'any'));

create or replace function public.pa_rec_open(p_id uuid) returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select exists (select 1 from rec_links where account_id = p_id and kind = 'any') $f$;
/* الرقم معروف للقسم: في كشف الخطباء أو حساب شيخ معتمد أو قائمة المنسقين */
create or replace function public.pa_rec_known(p_phone text) returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with z as (select right(pa_digits(p_phone), 8) d) select length((select d from z)) = 8 and (
    exists (select 1 from khatibs, z where d in (right(pa_digits(data->>'pph'), 8), right(pa_digits(data->>'bph'), 8)))
    or exists (select 1 from portal_accounts, z where role in ('شيخ', 'منسق', 'نائب') and active and right(pa_digits(phone), 8) = d)) $f$;

create or replace function public.portal_rec_join(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare ph text := right(pa_digits(p->>'phone'), 8); pin text := pa_digits(p->>'pin'); nm text := left(regexp_replace(trim(coalesce(p->>'name', '')), '\s+', ' ', 'g'), 80); cm text := trim(coalesce(p->>'comm', '')); a portal_accounts; rid uuid; t text;
begin
  perform set_config('app.dept', 'com_m', true);
  if length(coalesce(ph, '')) <> 8 then return jsonb_build_object('ok', false, 'msg', 'اكتب رقم الهاتف كاملًا'); end if;
  if length(coalesce(pin, '')) not between 4 and 8 then return jsonb_build_object('ok', false, 'msg', 'الرمز السري من 4 إلى 8 أرقام'); end if;
  if (select count(*) from portal_login_log where not ok and at > now() - interval '10 minutes') > 60 then return jsonb_build_object('ok', false, 'msg', 'محاولات كثيرة، حاول بعد قليل'); end if;
  select * into a from portal_accounts where civil = 'recp:' || ph order by active desc, created_at desc limit 1;
  if coalesce(p->>'new', '') <> '1' then
    if a.id is null then return jsonb_build_object('ok', false, 'none', true, 'msg', 'لا يوجد حساب تسجيل بهذا الرقم، أنشئ حسابك أولًا'); end if;
    if not a.active then return jsonb_build_object('ok', false, 'msg', 'أوقف القسم هذا الحساب، تواصل معه للاستفسار'); end if;
    if a.fails >= 5 and a.last_fail > now() - interval '15 minutes' then return jsonb_build_object('ok', false, 'msg', 'أُوقف الدخول 15 دقيقة بسبب محاولات خاطئة'); end if;
    if a.pin_hash is null then return jsonb_build_object('ok', false, 'none', true, 'msg', 'أعاد القسم تعيين رمزك، اختر رمزًا جديدًا'); end if;
    if a.pin_hash <> crypt(pin, a.pin_hash) then
      update portal_accounts set fails = case when last_fail < now() - interval '15 minutes' then 1 else fails + 1 end, last_fail = now() where id = a.id;
      insert into portal_login_log(ok) values (false); return jsonb_build_object('ok', false, 'msg', 'رقم الهاتف أو الرمز غير صحيح'); end if;
    update portal_accounts set fails = 0, last_login = now() where id = a.id; rid := a.id;
  else
    if a.id is not null and not (a.active and a.pin_hash is null) then return jsonb_build_object('ok', false, 'have', true, 'msg', 'لهذا الرقم حساب، ادخل برمزك السري'); end if;
    if length(nm) < 5 or position(' ' in nm) = 0 then return jsonb_build_object('ok', false, 'msg', 'اكتب اسمك كاملًا'); end if;
    if not exists (select 1 from coord_links where active and comm = cm and dept = 'com_m') then return jsonb_build_object('ok', false, 'msg', 'اختر الجالية من القائمة'); end if;
    if (select count(*) from portal_accounts where civil like 'recp:%' and created_at > now() - interval '10 minutes') >= 60 or (select count(*) from portal_accounts where civil like 'recp:%' and created_at > now() - interval '1 day') >= 400 then return jsonb_build_object('ok', false, 'msg', 'محاولات كثيرة، حاول بعد قليل'); end if;
    /* أعاد القسم تعيين الرمز: يختار رمزًا جديدًا على حسابه نفسه */
    if a.id is not null then update portal_accounts set pin_hash = crypt(pin, gen_salt('bf')), fails = 0, last_login = now() where id = a.id; rid := a.id;
    else
    insert into portal_accounts(comm, civil, name, phone, role, pin_hash, dept, last_login) values (cm, 'recp:' || ph, nm, ph, 'مسجّل', crypt(pin, gen_salt('bf')), 'com_m', now()) returning id into rid;
    insert into rec_links(account_id, comm, kind, khatib) values (rid, cm, 'any', nm);
    end if;
  end if;
  t := encode(gen_random_bytes(24), 'hex'); insert into portal_sessions(token, account_id, expires) values (t, rid, now() + interval '1 year');
  return jsonb_build_object('ok', true, 's', t);
exception when unique_violation then return jsonb_build_object('ok', false, 'have', true, 'msg', 'لهذا الرقم حساب، ادخل برمزك السري');
end $f$;

/* حد الرفع لحسابات التسجيل: يُستدعى من دالة الرفع قبل إصدار رابطها */
create or replace function public.rec_upload_gate(p_acc uuid) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select case when pa_rec_open(p_acc) and (select count(*) from storage.objects o where o.bucket_id = 'requests' and o.name like 'portal/' || p_acc || '/%' and o.created_at > now() - interval '1 day') >= 10 then 'وصلت إلى حد التسجيلات اليوم، حاول غدًا' end $f$;

revoke all on function public.pa_rec_open(uuid), public.pa_rec_known(text), public.portal_rec_join(jsonb), public.rec_upload_gate(uuid) from public, anon, authenticated;
grant execute on function public.portal_rec_join(jsonb) to anon, authenticated;
grant execute on function public.rec_upload_gate(uuid) to service_role;
grant execute on function public.pa_rec_open(uuid) to jl_portal;

create or replace function public.pa_rec_ok(a portal_accounts, p_kind text, p_mosque text, p_act text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select a.role <> 'مسجّل' or exists (select 1 from rec_links l where l.account_id = a.id and (l.kind = 'any' or l.kind = p_kind
    and (p_kind = 'lesson' and l.act_id = p_act or p_kind = 'sermon' and l.mosque = p_mosque))) $f$;
revoke all on function public.pa_rec_ok(portal_accounts, text, text, text) from public, anon, authenticated;
select private.fn_patch('public.jl_rec_full(integer,jsonb)', 'and not coalesce(p_proof ? ''withdrawn'', false)', 'and not coalesce(p_proof ?| array[''withdrawn'', ''open_unv''], false)');

/* خطبة الجمعة: يختار المسجد بنفسه، وتبدأ في أي وقت (القائم)، ووقتها الحقيقي يظهر للموظف */
select private.fn_patch('public.jlm_portal_sermon_start(text,jsonb)', $a$if a.role = 'مسجّل' then m :=$a$, $b$if pa_rec_open(a.id) and not exists (select 1 from refs r, jsonb_array_elements(r.data->'list') x where r.id = public.jl_ref('mosques') and x->>'name' = m) then return jsonb_build_object('ok',false,'msg','اختر المسجد من القائمة'); end if;
  if a.role = 'مسجّل' and not pa_rec_open(a.id) then m :=$b$);
/* الدرس: أي يوم ما دامت موافقته أو تصريحه ساريًا */
select private.fn_patch('public.jlm_portal_lesson_start(text,jsonb)', $a$(a.role = 'شيخ' and data->>'comm' = pa_family(a.comm))$a$, $b$(a.role in ('شيخ', 'مسجّل') and data->>'comm' = pa_family(a.comm))$b$);
select private.fn_patch('public.jlm_portal_lesson_start(text,jsonb)', $a$if not coalesce((rs->>'any_day')::boolean, false) and not ($a$, $b$if not coalesce((rs->>'any_day')::boolean, false) and not pa_rec_open(a.id) and not ($b$);
/* الحفظ */
select private.fn_patch('public.jlm_portal_me_sermon(text,jsonb)', $a$(a.role = 'شيخ' and data->>'comm' = pa_family(a.comm))$a$, $b$(a.role in ('شيخ', 'مسجّل') and data->>'comm' = pa_family(a.comm))$b$);
select private.fn_patch('public.jlm_portal_me_sermon(text,jsonb)', $a$where l.account_id = a.id and l.kind = k)$a$, $b$where l.account_id = a.id and l.kind in (k, 'any'))$b$);
select private.fn_patch('public.jlm_portal_me_sermon(text,jsonb)', $a$'kind', l.kind, 'mosque'$a$, $b$'kind', nullif(l.kind, 'any'), 'phone', a.phone, 'mosque'$b$);
select private.fn_patch('public.jlm_portal_me_sermon(text,jsonb)', $a$if (select count(*) from sermon_recs where comm = a.comm and created_at > now() - interval '1 day') >= 15 then$a$, $b$if pa_rec_open(a.id) and (select count(*) from sermon_recs where account_id = a.id and created_at > now() - interval '1 day') >= 6 then return jsonb_build_object('ok',false,'msg','وصلت إلى حد التسجيلات اليوم، حاول غدًا'); end if;
  if not pa_rec_open(a.id) and (select count(*) from sermon_recs where comm = a.comm and not coalesce(proof ? 'open', false) and created_at > now() - interval '1 day') >= 15 then$b$);
select private.fn_patch('public.jlm_portal_me_sermon(text,jsonb)', $a$  if coalesce(p->>'wall','') ~$a$, $b$  if pa_rec_open(a.id) then
    pf := pf || jsonb_build_object('open', true) || case when pa_rec_known(a.phone) then '{}'::jsonb else jsonb_build_object('open_unv', true) end;
    if k = 'sermon' and extract(dow from (ra at time zone 'Asia/Kuwait')) <> 5 then pf := pf || jsonb_build_object('in_rule', false); end if;
    if k = 'lesson' and useT then pf := pf || jsonb_build_object('in_rule', (select coalesce((x.data->>'daily')::boolean, false) or coalesce((x.data->'days') @> to_jsonb(extract(dow from (ra at time zone 'Asia/Kuwait'))::int), false) from acts x where x.id = tk.act_id)); end if;
  end if;
  if coalesce(p->>'wall','') ~$b$);
/* صاحب رابط أو حساب التسجيل يرى تسجيلاته هو فقط */
select private.fn_patch('public.jlm_portal_me_sermons(text)', $a$(a.role <> 'شيخ' or account_id = a.id)$a$, $b$(a.role not in ('شيخ', 'مسجّل') or account_id = a.id)$b$);
select private.fn_patch('public.jlp_portal_me(text)', $a$  if a.role = 'مسجّل' then
$a$, $b$  if a.role = 'مسجّل' and pa_rec_open(a.id) then
    return jsonb_build_object('ok', true, 'comm', a.comm, 'rec_only', true, 'me', jsonb_build_object('name', a.name, 'role', a.role), 'rec', jsonb_build_object('kind', 'any', 'khatib', a.name),
      'mosques', (select coalesce(jsonb_agg(jsonb_build_object('name', n) order by n), '[]') from (select distinct m->>'name' n from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and coalesce(m->>'name', '') <> '') z),
      'acts', (select coalesce(jsonb_agg(z.j order by z.mine desc, z.j->>'mosque'), '[]') from (select pa_lect_match(ac.data->>'lect', a.name) mine, jsonb_strip_nulls(jsonb_build_object('id', ac.id, 'type', ac.data->>'type', 'title', ac.data->>'title',
          'mosque', coalesce((select m->>'name' from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'id' = ac.data->>'mosque' limit 1), ac.data->>'mosRaw', ''), 'days', ac.data->'days', 'daily', ac.data->'daily', 'time', ac.data->>'time',
          'lect', case when pa_lect_match(ac.data->>'lect', a.name) then ac.data->>'lect' end, 'status', public.act_effective_status(ac.data, ac.dept))) j
        from acts ac where ac.dept = a.dept and ac.data->>'comm' in (a.comm, pa_family(a.comm)) and coalesce(ac.data->>'status','') not in ('ملغى','موقوف','مكتمل') and public.act_effective_status(ac.data, ac.dept) not in ('منتهٍ','مؤجل')) z));
  end if;
  if a.role = 'مسجّل' then
$b$);

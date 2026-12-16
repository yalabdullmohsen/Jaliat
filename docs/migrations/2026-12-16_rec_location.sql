-- v390: الموقع التقريبي لتسجيل الخطبة أو الدرس (proof.geo)، وموقع المسجد المعتمد. لا يُرفض تسجيل بسبب الموقع. مطبّق على الإنتاج 16/12/2026.
create table if not exists public.mosque_geo (dept text not null, mosque text not null, lat numeric not null, lng numeric not null, rec_id uuid, set_by uuid, set_at timestamptz not null default now(), primary key (dept, mosque));
alter table public.mosque_geo enable row level security;
revoke all on public.mosque_geo from anon, authenticated;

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

CREATE OR REPLACE FUNCTION public.jlm_portal_me_sermon(p_s text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc(p_s, true); nid uuid; pth text := p->>'path'; ra timestamptz := nullif(p->>'recorded_at','')::timestamptz; k text := case when p->>'kind' = 'lesson' then 'lesson' else 'sermon' end; rq uuid := nullif(p->>'req_id','')::uuid;
  tk sermon_tickets; sc int := nullif(p->>'secs','')::int; useT boolean; ob record; pf jsonb; w jsonb; actn text;
  off boolean := coalesce(p->>'offline','') = '1'; act_o acts; mos_o text; fri_o date; inr boolean := true; rd date; chk text; ls jsonb;
begin
  if pth is null or pth not like 'portal/' || a.id || '/%' then return jsonb_build_object('ok',false,'msg','سجّل أولاً'); end if;
  select o.created_at, coalesce((o.metadata->>'size')::bigint, 0) sz into ob from storage.objects o where o.bucket_id = 'requests' and o.name = pth;
  if ob.created_at is null then return jsonb_build_object('ok',false,'msg','لم يصل التسجيل، أعد المحاولة'); end if;
  useT := not off and (k = 'sermon' or (k = 'lesson' and rq is null));
  if off then
    -- recording saved on the phone without internet and sent later: the time is the phone's claim, kept in the proof and flagged for the team
    if ra is null or ra < now() - interval '7 days' or ra > now() + interval '5 minutes' then return jsonb_build_object('ok',false,'msg','تاريخ التسجيل غير صحيح، سجّل من جديد'); end if;
    chk := case when sc is null or sc > 3700 then 'time' end; sc := least(greatest(coalesce(sc, 0), 0), 3700);
    if ob.created_at < ra then return jsonb_build_object('ok',false,'msg','تاريخ التسجيل غير صحيح، سجّل من جديد'); end if;
    if rq is not null then
      mos_o := left(coalesce(p->>'mosque',''),120); fri_o := nullif(p->>'fri','')::date;
    elsif k = 'sermon' then
      mos_o := left(trim(coalesce(p->>'mosque','')),120);
      if not exists (select 1 from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'name' = mos_o) then return jsonb_build_object('ok',false,'msg','اختر المسجد من القائمة'); end if;
      rd := (ra at time zone 'Asia/Kuwait')::date; fri_o := case when (extract(dow from rd)::int + 2) % 7 <= 2 then rd - ((extract(dow from rd)::int + 2) % 7) else rd end;
      if exists (select 1 from sermon_recs where comm = a.comm and kind = 'sermon' and fri = fri_o and mosque = mos_o and jl_rec_full(secs, proof)) then return jsonb_build_object('ok',false,'msg','أُرسلت خطبة هذا المسجد لهذه الجمعة'); end if;
      w := fri_window(fri_o); inr := ra between (w->>'opens')::timestamptz and (w->>'closes')::timestamptz;
    else
      select * into act_o from acts where id = p->>'act' and (data->>'comm' = a.comm or (a.role = 'شيخ' and data->>'comm' = pa_family(a.comm)));
      if act_o.id is null or (a.role = 'شيخ' and not pa_lect_match(act_o.data->>'lect', a.name)) then return jsonb_build_object('ok',false,'msg','اختر الدرس من قائمة دروسك'); end if;
      rd := (ra at time zone 'Asia/Kuwait')::date; fri_o := rd;
      inr := coalesce((act_o.data->>'daily')::boolean, false) or (act_o.data->'days') @> to_jsonb(extract(dow from rd)::int);
      ls := lesson_rec_state(act_o.id); inr := inr or coalesce((ls->>'any_day')::boolean, false);
      if exists (select 1 from sermon_recs where act_id = act_o.id and kind = 'lesson' and fri = fri_o and jl_rec_full(secs, proof)) then return jsonb_build_object('ok',false,'msg','أُرسل تسجيل هذا الدرس اليوم'); end if;
      mos_o := coalesce((select m->>'name' from refs r, jsonb_array_elements(r.data->'list') m where r.id = public.jl_ref('mosques') and m->>'id' = act_o.data->>'mosque'), act_o.data->>'mosRaw', '');
    end if;
  elsif useT then
    select * into tk from sermon_tickets where id = nullif(p->>'ticket','')::uuid and account_id = a.id and kind = k;
    if tk.id is null then return jsonb_build_object('ok',false,'msg', case when k = 'lesson' then 'يُقبل تسجيل الدرس المباشر في يومه فقط' else 'يُقبل تسجيل خطبة الجمعة المباشر وقت الصلاة فقط' end); end if;
    if tk.used_at is not null then return jsonb_build_object('ok',false,'msg','أُرسل هذا التسجيل من قبل'); end if;
    if now() > tk.closes + interval '45 minutes' then return jsonb_build_object('ok',false,'msg','انتهت مهلة إرسال هذا التسجيل'); end if;
    chk := case when sc is null or sc > extract(epoch from (now() - tk.started_at))::int + 90 then 'time' end; sc := least(greatest(coalesce(sc, 0), 0), extract(epoch from (now() - tk.started_at))::int + 90);
    if ob.created_at < tk.started_at + make_interval(secs => greatest(sc - 120, 0)) then return jsonb_build_object('ok',false,'msg','يُقبل التسجيل المباشر فقط، لا يمكن إرفاق ملف جاهز'); end if;
    if k = 'sermon' and exists (select 1 from sermon_recs where comm = a.comm and kind = 'sermon' and fri = tk.fri and mosque = tk.mosque and jl_rec_full(secs, proof)) then return jsonb_build_object('ok',false,'msg','أُرسلت خطبة هذا المسجد لهذه الجمعة'); end if;
    if k = 'lesson' and exists (select 1 from sermon_recs where act_id = tk.act_id and kind = 'lesson' and fri = tk.fri and jl_rec_full(secs, proof)) then return jsonb_build_object('ok',false,'msg','أُرسل تسجيل هذا الدرس اليوم'); end if;
    ra := tk.started_at;
  else
    if coalesce(p->>'live','') <> '1' or ra is null or ra < now() - interval '12 hours' or ra > now() + interval '5 minutes' then return jsonb_build_object('ok',false,'msg','يُقبل التسجيل المباشر من البوابة فقط'); end if;
  end if;
  if a.role = 'شيخ' then p := p || jsonb_build_object('khatib', a.name, 'civil', a.civil, 'phone', a.phone); end if;
  if a.role = 'مسجّل' and not exists (select 1 from rec_links l where l.account_id = a.id and l.kind = k) then return jsonb_build_object('ok',false,'msg','رابط التسجيل لا يخص هذا النوع'); end if;
  if a.role = 'مسجّل' then p := p || (select jsonb_strip_nulls(jsonb_build_object('khatib', l.khatib, 'kind', l.kind, 'mosque', case when l.kind = 'sermon' then l.mosque end, 'act', l.act_id)) from rec_links l where l.account_id = a.id); end if;
  if coalesce(trim(p->>'khatib'),'') = '' then return jsonb_build_object('ok',false,'msg', case when k = 'lesson' then 'اكتب اسم المحاضر' else 'اكتب اسم الخطيب' end); end if;
  if rq is not null and not exists (select 1 from rec_requests where id = rq and comm = a.comm and status = 'open') then return jsonb_build_object('ok',false,'msg','الطلب غير متاح'); end if;
  if (select count(*) from sermon_recs where comm = a.comm and created_at > now() - interval '1 day') >= 15 then return jsonb_build_object('ok',false,'msg','حاول لاحقاً'); end if;
  if useT and k = 'sermon' then w := fri_window(tk.fri); end if;
  if useT and k = 'lesson' then actn := (select data->>'n' from acts where id = tk.act_id); end if;
  if off and act_o.id is not null then actn := act_o.data->>'n'; end if;
  pf := jsonb_build_object('started', ra, 'ended', ra + make_interval(secs => coalesce(sc,0)), 'uploaded', ob.created_at, 'sent', now(), 'secs', sc, 'bytes', ob.sz,
    'by', a.name, 'by_role', a.role, 'civil', left(regexp_replace(coalesce(p->>'civil',''), '\D', '', 'g'), 12), 'phone', left(regexp_replace(coalesce(p->>'phone',''), '\D', '', 'g'), 15), 'live', true,
    'offline', (off and coalesce(p->>'online','') <> '1'),
    'rule', case when off then 'offline' when not useT then 'request' when k = 'sermon' then 'friday' else 'lesson_day' end,
    'win_open', w->'opens', 'win_close', w->'closes', 'act_n', actn,
    'in_rule', case when off then inr when not useT then true when k = 'sermon' then ra between (w->>'opens')::timestamptz and (w->>'closes')::timestamptz else true end);
  chk := coalesce(chk, case when coalesce(sc, 0) = 0 or ob.sz < sc * 1000 then 'low' when ob.sz > sc * 40000 then 'big' when sc < 60 then 'short' end);
  if chk is not null then pf := pf || jsonb_build_object('check', chk); end if;
  if rec_geo(p->'geo') is not null then pf := pf || jsonb_build_object('geo', rec_geo(p->'geo')); end if;
  if off and act_o.id is not null and not coalesce((ls->>'ok')::boolean, true) then pf := pf || jsonb_build_object('shut', ls->>'why'); end if;
  if coalesce(p->>'wall','') ~ '^\d{1,5}$' then pf := pf || jsonb_build_object('wall', (p->>'wall')::int); end if;
  insert into sermon_recs(comm, account_id, khatib, mosque, fri, lang, path, secs, recorded_at, kind, req_id, act_id, proof)
  values (a.comm, a.id, left(trim(p->>'khatib'),80), case when useT then tk.mosque when off then mos_o else left(coalesce(p->>'mosque',''),120) end,
          case when useT then tk.fri when off then fri_o else nullif(p->>'fri','')::date end, left(coalesce(p->>'lang',''),30), pth, sc, ra, k, rq, case when useT then tk.act_id when off then act_o.id end, pf) returning id into nid;
  if useT then update sermon_tickets set used_at = now(), rec_id = nid where id = tk.id; end if;
  if rq is not null then update rec_requests set status = 'done', rec_id = nid where id = rq; end if;
  perform notify_team('sermon_rec', case when k = 'lesson' then 'تسجيل درس جديد' else 'تسجيل خطبة جديد' end || case when off and coalesce(p->>'online','') <> '1' then ' (سُجّل دون اتصال)' when off and not inr then ' (خارج الوقت)' else '' end, a.comm || '، ' || trim(p->>'khatib'), '#sermrec', null);
  perform sermon_call(jsonb_build_object('id', nid));
  return jsonb_build_object('ok',true);
end $function$
;

revoke all on function public.rec_geo(jsonb), public.mosque_geo_list(), public.mosque_geo_set(uuid), public.jlm_portal_me_sermon(text, jsonb) from public, anon;
grant execute on function public.mosque_geo_list(), public.mosque_geo_set(uuid) to authenticated;

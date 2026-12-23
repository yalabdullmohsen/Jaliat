-- 23/12/2026 (أمر يوسف): التصريح التلقائي يكمل دورته وحده. يعرف الدرس المسجل برقم كتاب آخر، ويسجّل الدرس الجديد الكامل من كتابنا، ويضيف المحاضر المضاف، ويمنع التصريح المكرر.
create or replace function private.mosque_same(p_dept text, p_a text, p_b text) returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select p_a = p_b or exists (select 1 from public.mosques_n a, public.mosques_n b where a.dept = p_dept and b.dept = p_dept and a.id = p_a and b.id = p_b and coalesce(a.area, '') <> '' and public.norm_ar(a.area) = public.norm_ar(b.area)
    and (' ' || private.mosque_key(a.name) || ' ' like '% ' || private.mosque_key(b.name) || ' %' or ' ' || private.mosque_key(b.name) || ' ' like '% ' || private.mosque_key(a.name) || ' %')) $f$;
create or replace function private.pa_act_any(p_dept text, p_seg text, p_lbl text, p_add boolean) returns table(c int, i text) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with z as (select x.id, exists (select 1 from public.permits p where p.act_id = x.id and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date) live
      from public.acts x join public.mosques_n q on q.dept = x.dept and q.id = x.data->>'mosque' where x.dept = p_dept and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and private.pa_match(p_seg, x.data->>'lect', q.name, private.pa_int_days(x.data), x.data->>'time')
        and (p_add or strpos(coalesce(p_lbl, ''), ' · ') = 0 or cardinality(regexp_split_to_array(x.data->>'lect', '\s*[/،]\s*|\s+و\s+')) = cardinality(regexp_split_to_array(split_part(p_lbl, ' · ', 1), '\s*[/،]\s*|\s+و\s+'))))
  select case when count(*) filter (where live) = 1 then 1 else count(*)::int end, coalesce(min(id) filter (where live), min(id)) from z $f$;
create or replace function private.pa_row_new(p_dept text, p_actions text, p_lbl text, p_seg text) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare p text[] := string_to_array(p_lbl, ' · '); lc text; tm text; ds int[]; cm text; k int; m public.mosques_n;
begin
  if cardinality(p) is distinct from 4 or p[2] <> 'درس ديني' then return null; end if;
  lc := btrim(regexp_replace(p[1], '\s+', ' ', 'g'));
  if length(lc) > 90 or exists (select 1 from regexp_split_to_table(lc, ' / ') z where z !~ '^[ء-يً-ْ]+( [ء-يً-ْ]+)+$') then return null; end if;
  tm := (regexp_match(p[4], '^(?:(?:الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)(?: و(?=ال)|و(?=ال)| )?)+(بعد صلاة (?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعة))$'))[1]; if tm is null then return null; end if;
  ds := private.pa_days(private.pa_cmp(left(p[4], length(p[4]) - length(tm)))); if cardinality(ds) = 0 then return null; end if;
  -- المسجد من السجل وحده: الصف كله محاضر ثم درس ديني ثم المسجد فالمنطقة فالمحافظة بلا زيادة
  select count(*), min(q.id) into k, cm from public.mosques_n q where q.dept = p_dept and q.in_ref and coalesce(q.area, '') <> '' and coalesce(q.gov, '') <> ''
    and p_seg ~ ('^' || private.pa_cmp(lc) || 'درسديني(مسجد|جامع)?' || private.pa_cmp(regexp_replace(q.name, '^(مسجد|جامع)\s+', '')) || private.pa_cmp(q.area) || '(ق[0-9]{1,2})?' || private.pa_cmp(q.gov) || '(الاحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|السبت)');
  if k <> 1 then return null; end if; select * into m from public.mosques_n q where q.dept = p_dept and q.id = cm;
  -- موعد مشغول بنشاط آخر: قد يكون الدرس نفسه باسم مكتوب بطريقة أخرى، فيحسمه الموظف
  if exists (select 1 from public.acts x where x.dept = p_dept and x.data->>'mosque' = m.id and coalesce(x.data->>'status', '') = 'مجدول' and private.pa_int_days(x.data) && ds and private.pa_cmp(x.data->>'time') = private.pa_cmp(tm)) then return null; end if;
  -- الجالية من هاتف منسقها المكتوب في تأشيرة الكتاب
  select count(distinct c->>'comm'), min(c->>'comm') into k, cm from public.refs r, jsonb_array_elements(r.data->'list') c where r.id = private.ref_id(p_dept, 'coords') and coalesce(c->>'status', '') <> 'سابق' and coalesce(c->>'comm', '') <> ''
    and right(regexp_replace(coalesce(c->>'phone', ''), '\D', '', 'g'), 8) in (select z[1] from regexp_matches(coalesce(p_actions, ''), '(?<![0-9])([4569][0-9]{7})(?![0-9])', 'g') z);
  if k <> 1 then return null; end if;
  return jsonb_build_object('lect', lc, 'mosRaw', m.name, 'area', m.area, 'gov', m.gov, 'days', to_jsonb(ds), 'time', tm, 'type', 'درس ديني', 'title', '', 'comm', cm);
end $f$;
revoke all on function private.mosque_same(text, text, text), private.pa_act_any(text, text, text, boolean), private.pa_row_new(text, text, text, text) from public;
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$declare w public.watheqa_docs; l public.watheqa_docs;$x$, $x$declare ad text; lbl_ text; same_ boolean; w public.watheqa_docs; l public.watheqa_docs;$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$  -- مدة صريحة في الرد تخالف كتابنا:$x$, $x$  -- «اعتبارًا من تاريخ الموافقة»: البداية تاريخ الرد نفسه، لا تاريخ كتابنا ولا نهاية الموافقة السابقة
  if doc is null and rd is not null and public.wqx_norm(w.body) ~ 'من تاريخ (ال)?موافق' then s := rd; e := (rd + interval '6 months')::date - 1; end if;
  -- مدة صريحة في الرد تخالف كتابنا:$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$      if cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;$x$, $x$      -- الدرس مسجل برقم كتاب آخر: يُعرف بمحاضره ومسجده ويومه ووقته معًا
      if cnt = 0 then select z.c, z.i into cnt, k from private.pa_act_any(dp, r.seg, lbl_, public.wqx_norm(l.subj) ~ 'اضافه') z; end if;
      if cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$    if r.seg is null then why := coalesce(why, 'جدول كتابنا غير مقروء آليًا');$x$, $x$    lbl_ := private.pa_row_label(dp, l.body, r.n);
    if r.seg is null then why := coalesce(why, 'جدول كتابنا غير مقروء آليًا');$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$        else why := coalesce(why, 'لا نشاط ولا طلب بوابة يطابق الصف ' || r.n || ' في كتابنا'); end if;$x$, $x$        else ra := private.pa_row_new(dp, l.actions, lbl_, r.seg);   -- درس جديد كامل البيانات في كتابنا الرسمي: يُسجَّل نشاطه منه
          if ra is null then why := coalesce(why, 'لا نشاط ولا طلب بوابة يطابق الصف ' || r.n || ' في كتابنا'); end if; end if;$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$'comm', coalesce(rq.data->>'comm', ''), 'mosque'$x$, $x$'comm', coalesce(rq.data->>'comm', ra->>'comm', ''), 'mosque'$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$' على الطلب ط-' || rq.no);$x$, $x$coalesce(' على الطلب ط-' || rq.no, ''));$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$    -- المستثنى بنص الرد لا يصدر له تصريح ولو قرر المخوّل:$x$, $x$    if q->>'d' in ('ok', 'unclear') and r.seg ~ 'بعدصلاهالعشاء' and public.wqx_norm(w.body) ~ 'ينتهي (ال)?(درس|دروس|نشاط)( [^ ]+){0,2} (مع|قبل|عند) اذان (صلاه )?العشاء' then
      q := q || jsonb_build_object('d', 'time', 'why', 'الوقت بعد صلاة العشاء يخالف شرط الموافقة: ينتهي الدرس عند أذان العشاء', 'todo', 'اتفق مع المنسق على وقت آخر، ثم أرسل كتابًا جديدًا بالموعد'); det := det || jsonb_build_object('dec', 'time', 'todo', q->>'todo'); end if;
    -- المستثنى بنص الرد لا يصدر له تصريح ولو قرر المخوّل:$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$    if a.id is not null and not newact and st is distinct from 'excluded' then
$x$, $x$    -- كتاب إضافة محاضر: يُضاف اسمه إلى النشاط، والتصريح الساري يتبعه وحده
    if a.id is not null and not newact and why is null and wait0 is null and q->>'d' = 'ok' and public.wqx_norm(l.subj) ~ 'اضافه (محاضر|شيخ|الشيخ|خطيب)' and not (cfg->'hold' ? a.id) then
      ad := btrim((regexp_match(lbl_, '(?:^|/ ?)([^/()·]{5,60}?) ?\(إضافة\)'))[1]);
      if ad is null then why := 'اسم المحاضر المضاف غير واضح في الجدول';
      else
        if strpos(private.lect_key(a.data->>'lect'), private.lect_key(ad)) = 0 then
          update public.acts x set data = x.data || jsonb_build_object('lect', (x.data->>'lect') || ' / ' || ad) where x.id = a.id returning * into a;
          insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (p_by, case when p_by is null then 'auto' else 'permit' end, 'acts', a.id, 'auto_add_lecturer', jsonb_build_object('letter', l.no, 'reply', w.no, 'lect', ad)); end if;
        select p2.no into other from public.permits p2 where p2.act_id = a.id and not coalesce(p2.revoked, false) and p2.until >= t order by p2.until desc limit 1;
        if found then why := 'أُضيف ' || ad || ' إلى التصريح الساري ' || other; st := 'skipped'; can := false; end if; end if; end if;
    if a.id is not null and not newact and st is distinct from 'excluded' then
$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$(p2.data->'book'->>'no' = l.no or p2.until >= e) limit 1;
      if found then why := 'له تصريح ساري: ' || other; st := 'skipped'; can := false; end if; end if;$x$, $x$(p2.data->'book'->>'no' = l.no or p2.until >= e - case when s = e then 0 else 30 end) limit 1;
      if found and st is distinct from 'skipped' then why := 'له تصريح ساري: ' || other; st := 'skipped'; can := false; end if; end if;
    -- المحاضر لا يكون في مسجدين في وقت واحد: المسجد نفسه باسم آخر مغطى بتصريحه، وغيره يُراجع
    if a.id is not null and why is null and coalesce(a.data->>'rep', 'weekly') in ('', 'weekly') then
      select p2.no, private.mosque_same(dp, x.data->>'mosque', a.data->>'mosque') and p2.until >= e - 30 into other, same_ from public.permits p2 join public.acts x on x.id = p2.act_id where p2.dept = dp and not coalesce(p2.revoked, false) and p2.until >= greatest(s, t) and x.id <> a.id and coalesce(x.data->>'status', '') = 'مجدول'
         and private.lect_key(x.data->>'lect') = private.lect_key(a.data->>'lect') and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') order by 2 desc nulls last limit 1;
      if found and same_ then why := 'له تصريح ساري: ' || other; st := 'skipped'; can := false;
      elsif found then why := 'للمحاضر تصريح ساري في اليوم والوقت نفسيهما: ' || other; end if; end if;$x$);
select private.fn_patch('private.permit_auto_reply(text,text,uuid)'::text, $x$  -- إشعار واحد للكتاب يجمع دروسه:$x$, $x$  -- كل دروس الكتاب لها تصاريح سارية: تُسجَّل الموافقة وحدها فلا يبقى الكتاب مطلوبًا
  if doc is null and s0 is not null and e0 is not null and n_iss = 0 and exists (select 1 from public.permit_auto x where x.letter_id = l.id and x.state = 'skipped' and x.act_id is not null) and not exists (select 1 from public.permit_auto x where x.letter_id = l.id and x.state not in ('skipped', 'excluded', 'dismissed')) then
    update public.refs f set data = jsonb_set(f.data, '{list}', (f.data->'list') || (select jsonb_build_array(jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(y.data->>'type', ''), 'درس ديني') || '، ' || coalesce(y.data->>'comm', ''), 'comm', coalesce(y.data->>'comm', ''), 'start', s0::text, 'end', e0::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end))
        from public.permit_auto x join public.acts y on y.id = x.act_id where x.letter_id = l.id and x.state = 'skipped' order by x.id limit 1))
      where f.id = private.ref_id(dp, 'docs') and not exists (select 1 from jsonb_array_elements(f.data->'list') x where x->>'no' in (l.no, w.no)) and exists (select 1 from public.permit_auto x join public.acts y on y.id = x.act_id where x.letter_id = l.id and x.state = 'skipped'); end if;
  -- إشعار واحد للكتاب يجمع دروسه:$x$);
select private.fn_patch('public.permit_excluded_guard()'::text, $x$  if dup is not null then raise exception 'لهذا الدرس تصريح ساري من الموافقة نفسها: %', dup using errcode = '23505'; end if;$x$, $x$  if dup is not null then raise exception 'لهذا الدرس تصريح ساري من الموافقة نفسها: %', dup using errcode = '23505'; end if;
  -- الدرس نفسه بمحاضره ومسجده ويومه ووقته لا يصدر له تصريح ثان ينتهي مع الساري، ولو تكرر نشاطه أو كتابه
  if not coalesce(new.revoked, false) and coalesce(new.data->>'rep', 'weekly') in ('', 'weekly') and private.days_of(new.data) <> '[]' then
    select p.no into dup from public.permits p join public.acts x on x.id = p.act_id join public.acts y on y.id = new.act_id where p.dept = new.dept and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date and p.until >= new.until - 30 and coalesce(p.data->>'rep', 'weekly') in ('', 'weekly')
      and x.data->>'mosque' = y.data->>'mosque' and private.lect_key(p.data->>'sheikh') = private.lect_key(new.data->>'sheikh') and private.days_of(p.data) = private.days_of(new.data) and private.pa_cmp(regexp_replace(p.data->>'time', '^[^،]*،\s*', '')) = private.pa_cmp(regexp_replace(new.data->>'time', '^[^،]*،\s*', '')) limit 1;
    if dup is not null then raise exception 'لهذا الدرس تصريح ساري: %. ألغه أولًا إن أردت بديلًا عنه', dup using errcode = '23505'; end if; end if;$x$);
select private.fn_patch('private.wq_cond_odd(text)'::text, $x$تقام الحلقات تحت اشراف امام المسجد$x$, $x$تقام (الحلقات|الحلقه|الدروس|الدرس|الانشطه|النشاط) تحت اشراف امام المسجد$x$);

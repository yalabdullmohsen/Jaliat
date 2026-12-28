-- v778b: JL-20270101-005 صدر واسم مسجده «: تعليم القرآن - جزء عمبلقيس…» (عنوان الدرس ملتصق بالمسجد)، والتشويه مرّر تكرار تصريح ساري للدرس نفسه.
-- 1) نص المسجد الذي يحمل عنوان الدرس يُستبدل باسمه من سجل المساجد إن عُرف، وإلا يُمنع الإصدار. 2) تصريح ثانٍ للمحاضر والمسجد واليوم والوقت والكتاب وتاريخ النهاية نفسها يُمنع إلا إن كان بديلًا مصرحًا به (replaces).
-- ومعه: اسم صاحب الطلب في «إبلاغ بنتيجة طلب حساب» في سجل الإنجاز. التراجع: 2026-12-28_v778b_down.sql
do $do$ declare d text; a text; b text;
begin
  d := pg_get_functiondef('private.permit_header_guard()'::regprocedure);
  a := $a$begin
  if coalesce(new.revoked, false)$a$;
  b := $b$declare v_m text; v_n text;
begin
  if not coalesce(new.revoked, false) and (tg_op = 'INSERT' or new.data->>'mosque' is distinct from old.data->>'mosque')
     and new.data->>'mosque' ~ '^\s*[:：،–-]|درس ديني|دروس دينية|محاضرة دينية|دورة علمية|تعليم القرآن|جزء عم' then
    v_n := public.norm_ar(split_part(new.data->>'mosque', '،', 1));
    select 'مسجد ' || m.name || concat('، ' || nullif(m.area, '')) || concat('، محافظة ' || nullif(m.gov, '')) into v_m
      from public.mosques_n m where m.dept = coalesce(new.dept, 'com_m') and m.in_ref and length(m.name_norm) > 5 and right(v_n, length(m.name_norm)) = m.name_norm order by length(m.name_norm) desc limit 1;
    if v_m is null then raise exception 'اسم المسجد يحمل عنوان الدرس، صحّحه قبل الإصدار' using errcode = '22023'; end if;
    new.data := jsonb_set(new.data, '{mosque}', to_jsonb(v_m));
  end if;
  if coalesce(new.revoked, false)$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v778b: رأس حارس الاسم غير متوقع'; end if;
  execute replace(d, a, b);
  d := pg_get_functiondef('public.permits_nodup()'::regprocedure);
  a := $a$errcode='23505'; end if;
  return new;$a$;
  b := $b$errcode='23505'; end if;
  if new.revoked is not true then
    select p.no into v_no from public.permits p where p.revoked is not true and p.dept is not distinct from new.dept and p.until = new.until and p.no is distinct from new.data->>'replaces'
      and p.data->>'sheikh' = new.data->>'sheikh' and split_part(p.data->>'mosque', '،', 1) = split_part(new.data->>'mosque', '،', 1)
      and p.data->'days' = new.data->'days' and p.data->>'time' = new.data->>'time' and p.data->'book'->>'no' = new.data->'book'->>'no' limit 1;
    if v_no is not null then raise exception 'لهذا الدرس تصريح ساري رقم % بالكتاب نفسه وحتى التاريخ نفسه', v_no using errcode = '23505'; end if;
  end if;
  return new;$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v778b: نص منع التكرار غير متوقع'; end if;
  d := replace(d, a, b);
  if d !~ E'AS \\$function\\$\\s*begin' then raise exception 'v778b: بداية منع التكرار غير متوقعة'; end if;
  execute regexp_replace(d, E'(AS \\$function\\$\\s*)begin', E'\\1declare v_no text;\nbegin');
  d := pg_get_functiondef('public.staff_deeds(date, date)'::regprocedure);
  a := $a$'portal_signups') then regexp_replace(a.summary, '^[^·]*·\s*', '')$a$;
  b := $b$'portal_signups') then coalesce(nullif(regexp_replace(a.summary, '^[^·]*·\s*', ''), ''), (select g.name from portal_signups g where a.tbl = 'portal_signups' and g.id::text = a.row_id))$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v778b: نص سجل الإنجاز غير متوقع'; end if;
  execute replace(d, a, b);
end $do$;

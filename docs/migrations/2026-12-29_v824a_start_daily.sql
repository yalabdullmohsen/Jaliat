-- v824a: كتابنا «اعتبارًا من 01/01/2027 ولمدة 6 أشهر» (2612-7942، 2612-7944) كان تصريحه يبدأ من تاريخ الرد فينتهي قبل موعده، و«يوميًا بعد صلاة الفجر» (2612-8128) لا يُقرأ
do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('private.permit_auto_reply', $x$      s := coalesce(s, rd); e := (s + interval '6 months')::date - 1;
$x$, $x$      -- «اعتبارًا من 01/01/2027 ولمدة 6 أشهر» في كتابنا، والبداية بعد رد الجهة: يبدأ التصريح من تاريخنا لا من تاريخ الرد
      if s is null then m3 := regexp_match(regexp_replace(translate(public.wqx_norm(l.body), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\s+', ' ', 'g'), 'اعتبارا من (?:تاريخ )?(0?[1-9]|[12][0-9]|3[01])/(0?[1-9]|1[0-2])/(20[0-9]{2}) ?م? ?و?لمده \(?(?:6|سته)\)? ?اشهر');
        if m3 is not null and public.wqx_norm(w.body) !~ '(من تاريخ|من اليوم|من الان|ابتداء|اعتبارا)' and make_date(m3[3]::int, m3[2]::int, 1) + (m3[1]::int - 1) between rd + 1 and rd + 92 then s := make_date(m3[3]::int, m3[2]::int, 1) + (m3[1]::int - 1); end if; end if;
      s := coalesce(s, rd); e := (s + interval '6 months')::date - 1;
$x$),
    ('private.pa_days', $x$select coalesce(array_agg(d order by d), '{}') from$x$, $x$select case when p ~ '(العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مباركالكبير)يوميا([|]|بعد|من[0-9]|منالساعه|بين|$)' and p !~ '(عدا|استثن)' and regexp_replace(p, 'صلاهالجمعه|والجمعه', '', 'g') !~ '(الاحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|السبت)' then '{0,1,2,3,4,5,6}'::int[] else coalesce(array_agg(d order by d), '{}') end from$x$),
    ('private.pa_when', $x$  m := regexp_match(z, g || '(?:ايام|يوم|كل)*$x$, $x$  z := regexp_replace(z, '(' || g || ')يوميا(?=بعد|من[0-9]|منالساعه|بين)', '\1الاحدوالاثنينوالثلاثاءوالاربعاءوالخميسوالجمعهوالسبت');   -- «يوميًا» بلا استثناء: الأيام السبعة
  m := regexp_match(z, g || '(?:ايام|يوم|كل)*$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v824a: % ليست كما هو متوقع: %', r.fn, left(r.a, 60); end if;
    execute replace(d, r.a, r.b); end loop; end $do$;

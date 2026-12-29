-- v826a (29/12/2026): برنامج «درس ديني (تعليم القرآن)» قبل اسم المسجد (2612-8128) لا يمنع قراءة الصف، و«حلقة» في الكتاب تبقى حلقة في النشاط والتصريح ويبدأ تصريحها من يومها كالدرس
do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('private.pa_row_read', $x$شهريه|الكريم|الشريف|$x$, $x$شهريه|تعليمالقران|تحفيظالقران|الكريم|الشريف|$x$),
    ('private.pa_row_read', $x$when rest ~ '^دورة' then 'دورة علمية' else$x$, $x$when rest ~ '^دورة' then 'دورة علمية' when rest ~ '^حلق' and rest ~ '(تحفيظ|القرآن)' then 'حلقة تحفيظ' else$x$),
    ('private.permit_auto_issue', $x$if a->>'type' ~ 'درس' then while$x$, $x$if a->>'type' ~ 'درس|حلق' and jsonb_array_length(ds) > 0 then while$x$),
    ('private.permit_auto_reply', $x$coalesce(a.data->>'type', '') !~ 'درس' and m is null$x$, $x$coalesce(a.data->>'type', '') !~ 'درس|حلق' and m is null$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v826a: % ليست كما هو متوقع: %', r.fn, left(r.a, 60); end if;
    execute replace(d, r.a, r.b); end loop; end $do$;

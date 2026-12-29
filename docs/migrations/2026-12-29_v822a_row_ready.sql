-- v822a: كتب أُرسلت وتنتظر ردها (29/12/2026) كانت ستقف عند وصول الموافقة: المسجد باسمه الآخر في السجل (aka) بلا كلمة «مسجد»، وبعد «(تجديد)» و«للبنين»، و«الجليب» هي «جليب الشيوخ»،
-- والجالية من طلب البوابة المذكور في التأشيرة أو من اسم الجمعية أو المركز في موضوع الكتاب
do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('private.pa_row_read', $x$select array_agg(a.id) into ids from public.mosques_n a where a.dept = p_dept and a.in_ref and$x$, $x$select array_agg(distinct a.id) into ids from (select b.id, b.dept, b.in_ref, b.area, b.gov, b.name from public.mosques_n b where b.dept = p_dept
    union all select b.id, b.dept, b.in_ref, b.area, b.gov, u.k from public.refs rf, jsonb_array_elements(rf.data->'list') e, jsonb_array_elements_text(case when jsonb_typeof(e->'aka') = 'array' then e->'aka' else '[]' end) u(k), public.mosques_n b where rf.id = private.ref_id(p_dept, 'mosques') and b.dept = p_dept and b.id = e->>'id') a where a.dept = p_dept and a.in_ref and$x$),
    ('private.pa_row_read', $x$|الكريم|الشريف|علميه|العربيه)'$x$, $x$|الكريم|الشريف|علميه|العربيه|جديد|للبنين|للبنات|للرجال|للنساء)'$x$),
    ('private.pa_row_read', $x$from (select private.pa_cmp(a.area) r,$x$, $x$from (select regexp_replace(private.pa_cmp(a.area), '^(الجليب|جليبالشيوخ)$', '(الجليب|جليبالشيوخ)') r,$x$),
    ('private.pa_row_read', $x$  if k = 0 then select count(distinct z.c), min(z.c) into k, cm from (select a.data->>'comm' c from public.acts a,$x$, $x$  -- ثم جالية طلب البوابة المذكور في تأشيرتنا (ط53)، ثم الجمعية أو المركز المسمى في موضوع الكتاب
  if k = 0 then select count(distinct z.data->>'comm'), min(z.data->>'comm') into k, cm from public.requests z where z.dept = p_dept and coalesce(z.data->>'comm', '') <> '' and z.no::text in (select g[1] from private.wq_notes(p_actions) y, regexp_matches(y.note, '(?:^|[^ء-ي])ط ?-? ?([0-9]{1,5})\s*$') g where y.own); end if;
  if k = 0 then select count(distinct c->>'comm'), min(c->>'comm') into k, cm from public.refs r, jsonb_array_elements(r.data->'list') c, public.watheqa_docs l where r.id = private.ref_id(p_dept, 'coords') and l.dept = p_dept and l.dir = 'out' and l.no = p_no and coalesce(c->>'status', '') <> 'سابق'
    and c->>'comm' ~ '^(جمعية|مركز) ' and strpos(private.pa_cmp(coalesce(l.subj, '')), private.pa_cmp(split_part(c->>'comm', ' - ', 1))) > 0; end if;
  if k = 0 then select count(distinct z.c), min(z.c) into k, cm from (select a.data->>'comm' c from public.acts a,$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v822a: % ليست كما هو متوقع: %', r.fn, left(r.a, 60); end if;
    execute replace(d, r.a, r.b); end loop; end $do$;

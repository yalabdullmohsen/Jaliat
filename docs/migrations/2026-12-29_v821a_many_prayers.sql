-- v821a: موعد بأكثر من صلاة («بعد صلاة الفجر والجمعة والمغرب») و«بين المغرب والعشاء» يُقرآن من جدول الكتاب ويصدر تصريحهما وحده. والتعارض يُكشف ولو في صلاة واحدة منها،
-- واستثناء صلاة واحدة أو الموافقة عليها وحدها، ونشاط مسجل بصلاة واحدة منها: للموظف
-- وقتان يلتقيان: النص نفسه، أو صلاة مشتركة بينهما («بعد المغرب» مع «بعد العصر والمغرب»). و«بين المغرب والعشاء» وقت المغرب
create or replace function private.time_meets(p_a text, p_b text) returns boolean language sql immutable set search_path to 'pg_catalog', 'public' as $f$
  with z as (select regexp_replace(private.pa_cmp(p_a), 'بين(صلاتي)?المغربوالعشاء', 'المغرب') a, regexp_replace(private.pa_cmp(p_b), 'بين(صلاتي)?المغربوالعشاء', 'المغرب') b)
  select z.a = z.b or exists (select 1 from regexp_matches(z.a, 'ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)', 'g') x, regexp_matches(z.b, 'ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)', 'g') y where x[1] = y[1]) from z $f$;
revoke all on function private.time_meets(text, text) from public, anon, authenticated;
do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('private.pa_when', $x$(بعدصلاه(?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعه)|من(?:الساعه)?$x$, $x$(بعدصلاه(?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعه)(?:و(?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعه))*|بين(?:صلاتي)?المغربوالعشاء|من(?:الساعه)?$x$),
    ('private.pa_when', $x$  if m[5] ~ '^بعد' then tm :=$x$, $x$  if m[5] ~ '^بين' then tm := case when m[5] ~ 'صلاتي' then 'بين صلاتي المغرب والعشاء' else 'بين المغرب والعشاء' end;
  elsif m[5] ~ '^بعد' and m[5] ~ 'وال' then   -- أكثر من صلاة: «بعد صلاة الفجر والجمعة والمغرب»
    select array_agg(q[1] order by o) into h from regexp_matches(substr(m[5], 8), 'ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)', 'g') with ordinality r(q, o);
    if cardinality(h) <> (select count(distinct u) from unnest(h) u) then return null; end if;
    tm := 'بعد صلاة ' || (select string_agg(case when o = 1 then 'ال' else 'وال' end || replace(u, 'جمعه', 'جمعة'), ' ' order by o) from unnest(h) with ordinality v(u, o));
  elsif m[5] ~ '^بعد' then tm :=$x$),
    ('private.pa_row_read', $x$private.pa_cmp(regexp_replace(a.data->>'time', '^.*،', '')) = tc
$x$, $x$private.time_meets(regexp_replace(a.data->>'time', '^.*،', ''), p_when->>'time')
$x$),
    ('private.pa_row_read', $x$ = rep and not p_when ? 'date'
$x$, $x$ = rep and not p_when ? 'date' and private.pa_cmp(regexp_replace(a.data->>'time', '^.*،', '')) = tc
$x$),
    ('private.permit_auto_reply', $x$and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') limit 1;$x$, $x$and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.time_meets(x.data->>'time', a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') limit 1;$x$),
    ('private.permit_auto_reply', $x$select p2.no, private.mosque_same(dp, x.data->>'mosque', a.data->>'mosque') and p2.until$x$, $x$select p2.no, private.mosque_same(dp, x.data->>'mosque', a.data->>'mosque') and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and p2.until$x$),
    ('private.permit_auto_reply', $x$and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and (coalesce($x$, $x$and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.time_meets(x.data->>'time', a.data->>'time') and (coalesce($x$),
    ('private.permit_auto_reply', $x$and r.seg ~ 'بعدصلاهالعشاء' and$x$, $x$and r.seg ~ 'بعدصلاه(ال(فجر|ظهر|عصر|مغرب|جمعه)(وال(فجر|ظهر|عصر|مغرب|جمعه))*و)?العشاء' and$x$),
    ('private.pa_row_info', $x$'pr', (select case when cardinality(z) = 1 then$x$, $x$'pr', (select case when cardinality(z) = 1 and p_seg !~ '(بعد|قبل)(صلاه)?ال(فجر|صبح|ظهر|عصر|مغرب|عشاء|جمعه)و(بعد)?(صلاه)?ال(فجر|صبح|ظهر|عصر|مغرب|عشاء|جمعه)' then$x$),
    ('private.pa_dates_past', $x$t := replace(t, 'صلاة الجمعة', '');$x$, $x$t := regexp_replace(t, 'صلاة ال(فجر|ظهر|عصر|مغرب|عشاء|جمعة)( وال(فجر|ظهر|عصر|مغرب|عشاء|جمعة))*', '', 'g');$x$),
    ('private.permit_cut_why', $x$rt is not null and rt <> tm; end if;$x$, $x$rt is not null and replace(rt, 'بينصلاتي', 'بين') <> replace(tm, 'بينصلاتي', 'بين'); end if;$x$),
    ('private.permit_auto_reply', $x$why := 'تكرار الدرس في الكتاب غير تكراره في النشاط'; end if;$x$, $x$why := 'تكرار الدرس في الكتاب غير تكراره في النشاط'; end if;
    if a.id is not null and not newact and why is null and wn->>'time' ~ '( وال|^بين)' and replace(private.pa_cmp(regexp_replace(a.data->>'time', '^.*،', '')), 'بينصلاتي', 'بين') <> replace(private.pa_cmp(wn->>'time'), 'بينصلاتي', 'بين') then why := 'وقت الدرس في الكتاب (' || (wn->>'time') || ') غير وقته في النشاط'; end if;$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v821a: % ليست كما هو متوقع: %', r.fn, left(r.a, 60); end if;
    execute replace(d, r.a, r.b); end loop; end $do$;

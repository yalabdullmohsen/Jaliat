-- v823a: درس مسجل بيومين أو صلاتين وكتابنا يكتبه صفين (2612-7938، 2612-7939، 2612-7943) كان يقف «تعارض» مع نشاطه نفسه. الآن يصدر له تصريح واحد إن وافقت الجهة على صفوفه كلها، والموافقة على بعضها للموظف.
-- والمنع من المستثنى يشمل تصريحًا بأكثر من صلاة إحداها مستثناة
do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('private.pa_row_read', $x$k int; x record; tc text;
$x$, $x$k int; x record; tc text; grp jsonb; mine text[]; cut_ constant text := '(العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مباركالكبير)(ايام|يوم|كل)*(ال)?(احد|اثنين|ثلاثاء|اربعاء|خميس|جمعه|سبت).*$';
$x$),
    ('private.pa_row_read', $x$        and (select array_agg(private.pa_cmp(z) order by private.pa_cmp(z)) from regexp_split_to_table(lc, ' / ') z) = (select array_agg(private.pa_cmp(y) order by private.pa_cmp(y)) from regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y) me
$x$, $x$        and (select array_agg(regexp_replace(private.pa_cmp(z), '^مولانا|مولانا$', '') order by regexp_replace(private.pa_cmp(z), '^مولانا|مولانا$', '')) from regexp_split_to_table(lc, ' / ') z) = (select array_agg(regexp_replace(private.pa_cmp(y), '^مولانا|مولانا$', '') order by regexp_replace(private.pa_cmp(y), '^مولانا|مولانا$', '')) from regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y) me,
        coalesce(nullif(a.data->>'rep', ''), 'weekly') = rep and not p_when ? 'date' and (select array_agg(regexp_replace(private.pa_cmp(z), '^مولانا|مولانا$', '') order by regexp_replace(private.pa_cmp(z), '^مولانا|مولانا$', '')) from regexp_split_to_table(lc, ' / ') z) = (select array_agg(regexp_replace(private.pa_cmp(y), '^مولانا|مولانا$', '') order by regexp_replace(private.pa_cmp(y), '^مولانا|مولانا$', '')) from regexp_split_to_table(a.data->>'lect', '\s*[/،]\s*') y) sl, private.pa_int_days(a.data) xd, regexp_replace(a.data->>'time', '^.*،', '') xt
$x$),
    ('private.pa_row_read', $x$    if x.me then return jsonb_build_object('act', x.id); end if;
$x$, $x$    if x.me then return jsonb_build_object('act', x.id); end if;
    -- نشاط واحد بأكثر من يوم أو صلاة وكتابنا يكتبه صفوفًا: هو نفسه إن غطّت صفوف المحاضر والمسجد أنفسهما مواعيده كلها بلا زيادة ولا نقص
    if x.sl then
      select jsonb_agg(distinct g.n) filter (where g.w is not null), array_agg(distinct d.v || g.pr order by d.v || g.pr) into grp, mine from (select z.n, w.w, u.p[1] pr from public.watheqa_docs l, private.pa_rows(l.body) z, lateral (select private.pa_when(private.pa_row_raw(l.body, z.n, z.seg)) w) w, regexp_matches(private.pa_cmp(w.w->>'time'), 'ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)', 'g') u(p)
          where l.dept = p_dept and l.dir = 'out' and l.no = p_no and w.w->>'rep' = rep and w.w->>'time' ~ '^بعد' and not w.w ? 'date' and regexp_replace(z.seg, cut_, '') = regexp_replace(private.pa_cmp(p_raw), cut_, '')) g, lateral jsonb_array_elements_text(g.w->'days') d(v);
      if jsonb_array_length(grp) > 1 and private.pa_cmp(x.xt) ~ '^بعد(صلاه)?ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)(و(بعد)?(صلاه)?ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه))*$' and mine = (select array_agg(distinct d || u.p[1] order by d || u.p[1]) from unnest(x.xd) d, regexp_matches(private.pa_cmp(x.xt), 'ال(فجر|ظهر|عصر|مغرب|عشاء|جمعه)', 'g') u(p)) then return jsonb_build_object('act', x.id, 'grp', grp); end if; end if;
$x$),
    ('private.permit_auto_reply', $x$covrv boolean; covok boolean;$x$, $x$covrv boolean; covok boolean; grp jsonb;$x$),
    ('private.permit_auto_reply', $x$wn := private.pa_when(raw); cov := false;$x$, $x$wn := private.pa_when(raw); cov := false; grp := null;$x$),
    ('private.permit_auto_reply', $x$cnt := 1; k := ra->>'act'; ra := null; end if;$x$, $x$cnt := 1; k := ra->>'act'; grp := ra->'grp'; ra := null; end if;$x$),
    ('private.permit_auto_reply', $x$    continue when p_key is not null and p_key <> k and p_key <> 'row:' || r.n;
$x$, $x$    -- نشاط تجمعه عدة صفوف: تصريحه واحد، ولا يصدر إلا إن وافقت الجهة عليها كلها
    if grp is not null and exists (select 1 from jsonb_array_elements_text(grp) g where coalesce(rd_->'rows'->g->>'d', '') <> 'ok') then a := null; k := 'row:' || r.n;
      if q->>'d' not in ('no', 'time') then why := coalesce(why, 'الدرس مسجل بأكثر من موعد ولم توافق الجهة عليها كلها، عدّل مواعيده في النشاط ثم أصدر'); end if; end if;
    continue when p_key is not null and p_key <> k and p_key <> 'row:' || r.n;
$x$),
    ('private.permit_cut_why', $x$replace(tm, 'صلاه', '')) = 0;$x$, $x$replace(tm, 'صلاه', '')) = 0 and not private.time_meets(coalesce(private.pa_when(private.pa_row_raw(l.body, r.n, r.seg))->>'time', ''), tm);$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v823a: % ليست كما هو متوقع: %', r.fn, left(r.a, 60); end if;
    execute replace(d, r.a, r.b); end loop; end $do$;

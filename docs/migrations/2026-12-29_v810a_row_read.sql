-- v810a (29/12/2026): برنامج «تعليم القرآن الكريم ودرس ديني» الملتصق باسم المحاضر لا يُحسب من اسمه (كتاب 2612-3396 كان سيصدر بأسماء خاطئة)،
-- والمسجد يُعرف ولو كُتبت قطعته في منطقته بالسجل أو زيد بعد اسمه «رضي الله عنه».
do $do$ declare d text := pg_get_functiondef('private.pa_row_read(text,text,text,text,jsonb)'::regprocedure); a text := $x$at_ := regexp_instr(raw, '(درس|دروس|محاضر|دورة|حلقة|مسجد|جامع)');$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v810a: private.pa_row_read(text,text,text,text,jsonb) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$at_ := regexp_instr(raw, '(درس|دروس|محاضر|دورة|حلقة|مسجد|جامع|(?:ال)?(?:تعليم|تحفيظ|تفسير|تلاوة|تجويد)|حلقات|شرح(?!بيل)|برنامج|القرآن)');$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.pa_row_read(text,text,text,text,jsonb)'::regprocedure); a text := $x$|| '(قطعه[0-9]+(شارع[0-9]+)?|ق[0-9]+)?' || private.pa_cmp(a.area) || '(قطعه[0-9]+|ق[0-9]+)?'$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v810a: private.pa_row_read(text,text,text,text,jsonb) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$|| '(رضياللهعنه(ما)?)?' || (select case when z.s is null then '(قطعه[0-9]+(شارع[0-9]+)?|ق[0-9]+)?' || z.r || '(قطعه[0-9]+|ق[0-9]+)?'
        -- قطعة السجل تُترك في الكتاب أو تُكتب هي نفسها، وقطعة أخرى مسجد آخر
        else '((قطعه|ق)' || z.s || '(?![0-9]))?' || regexp_replace(z.r, '(قطعه|ق)[0-9]+$', '') || '((قطعه|ق)' || z.s || '(?![0-9]))?' end from (select private.pa_cmp(a.area) r, (regexp_match(private.pa_cmp(a.area), '(?:قطعه|ق)([0-9]+)$'))[1] s) z)$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.pa_row_label(text,text,integer)'::regprocedure); a text := $x$r := regexp_replace(r, '(درس ديني|$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v810a: private.pa_row_label(text,text,integer) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$r := regexp_replace(r, '((?:تعليم|تحفيظ) القرآن الكريم ودرس ديني|درس ديني|$x$); end $do$;

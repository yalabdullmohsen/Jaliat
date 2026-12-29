-- v818b: عبارات معتادة في ردود الجهات ليست شرطًا يوقف التصريح: «وضرورة…»، «بضوابط…»، «بتعميم فتح وغلق المسجد»، و«بتعامين» خطأ مطبعي (2612-6307، 2611-4810، 2609-0816، 2610-4852)
do $do$ declare d text := pg_get_functiondef('private.wq_cond_odd(text)'::regprocedure); a text := $x$(بشرط|شريطه|علي|ان|مع|ومع|$x$; b text := $x$(و)?(العمل ب|ب)?التعميم الخاص بفتح وغلق المسجد|$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) or length(d) - length(replace(d, b, '')) <> length(b) then raise exception 'v818b: wq_cond_odd ليست كما هو متوقع'; end if;
  execute replace(replace(d, a, $x$(وضروره|بضوابط|وضوابط|وبضوابط|بتعامين|بشرط|شريطه|علي|ان|مع|ومع|$x$), b, $x$(و)?(العمل ب|ب)?التعميم الخاص بفتح وغلق المسجد|(و)?(العمل )?بتعميم فتح وغلق المسجد|$x$); end $do$;

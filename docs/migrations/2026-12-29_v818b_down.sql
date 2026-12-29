-- تراجع v818b
do $do$ declare d text := pg_get_functiondef('private.wq_cond_odd(text)'::regprocedure); a text := $x$(وضروره|بضوابط|وضوابط|وبضوابط|بتعامين|بشرط|شريطه|علي|ان|مع|ومع|$x$; b text := $x$(و)?(العمل ب|ب)?التعميم الخاص بفتح وغلق المسجد|(و)?(العمل )?بتعميم فتح وغلق المسجد|$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) or length(d) - length(replace(d, b, '')) <> length(b) then raise exception 'v818b down: wq_cond_odd ليست كما هو متوقع'; end if;
  execute replace(replace(d, a, $x$(بشرط|شريطه|علي|ان|مع|ومع|$x$), b, $x$(و)?(العمل ب|ب)?التعميم الخاص بفتح وغلق المسجد|$x$); end $do$;

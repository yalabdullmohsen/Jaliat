-- v827b (29/12/2026): عنوان المحاضرة في متن الكتاب ليس مدة. «تجديد الإيمان» كان يُسقط منع التصريح بعد تاريخ المحاضرة
do $do$ declare d text := pg_get_functiondef('private.permit_dates_why(text,text,date)'::regprocedure); a text := $x$      and l.body !~ '(لمدة (سنة|عام|شهر)$x$; b text := $x$      and regexp_replace(l.body, 'بعنوان «[^»]*»( و«[^»]*»)*', ' ', 'g') !~ '(لمدة (سنة|عام|شهر)$x$; begin
  if strpos(d, b) > 0 then return; end if;
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v827b: permit_dates_why ليست كما هو متوقع'; end if;
  execute replace(d, a, b); end $do$;

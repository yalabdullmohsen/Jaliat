-- تراجع v780c
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure); a text := $a$case when y.nt and not y.bl then 'اكتب الوقت في التصريح كما في النشاط' else 'افتح كتاب الموافقة: إن كان درسًا آخر فيه فأضف نشاطه، وإلا صحّح التصريح أو النشاط' end$a$; b text := $b$'قرار بشري: راجع كتاب الموافقة، ثم صحّح التصريح أو النشاط'$b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v780c down: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;

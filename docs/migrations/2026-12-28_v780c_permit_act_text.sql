-- v780c: الإجراء بحسب الحالة: تصريح بلا وقت يُكتب وقته، والمختلف قد يكون درسًا آخر في الكتاب لم يُضف نشاطه. التراجع: 2026-12-28_v780c_down.sql
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure); a text := $a$'قرار بشري: راجع كتاب الموافقة، ثم صحّح التصريح أو النشاط'$a$; b text := $b$case when y.nt and not y.bl then 'اكتب الوقت في التصريح كما في النشاط' else 'افتح كتاب الموافقة: إن كان درسًا آخر فيه فأضف نشاطه، وإلا صحّح التصريح أو النشاط' end$b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v780c: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;

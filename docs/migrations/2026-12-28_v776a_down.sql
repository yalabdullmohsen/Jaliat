-- تراجع v776a: النص السابق حرفيًا
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure);
  a text := $a$select case when private.names_far(z.nm, b.name) then 'bank_other' else 'bank_name' end, case when private.names_far(z.nm, b.name) then 'الآيبان قد يكون باسم شخص آخر' else 'اسم الخطيب يختلف في سجل الآيبان' end, b.dept, z.nm, 'في سجل الآيبان: ' || coalesce(b.name, ''), case when private.names_far(z.nm, b.name) then 'لا يُصرف قبل التأكد من صاحب الحساب' else 'قارن الاسمين وتأكد أنهما للشخص نفسه قبل الصرف' end, 'iban', z.id$a$;
  b text := $b$select 'bank_name', 'اسم صاحب الآيبان يختلف عن سجل الخطباء للرقم المدني نفسه', b.dept, z.nm, 'في سجل الآيبان: ' || coalesce(b.name, ''), 'تأكد من الاسم قبل الصرف', 'iban', z.id$b$;
begin if strpos(d, a) = 0 then raise exception 'v776a down: النص المتوقع غير موجود'; end if; execute replace(d, a, b); end $do$;
drop function if exists private.names_far(text, text);

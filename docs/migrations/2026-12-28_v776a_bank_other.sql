-- v776a: الآيبان المسجل باسم شخص آخر كان مدفونًا بين تسعة أسماء اختلفت كتابتها فقط (28/12/2026). يُفصل بعنوان وإجراء واضحين ويظهر أولًا.
-- لا يُخفى شيء ولا يُغيَّر حساب ولا استحقاق: الكل يبقى للمراجعة. قراءة فقط. التراجع: 2026-12-28_v776a_down.sql
create or replace function private.names_far(a text, b text) returns boolean language sql immutable set search_path to 'pg_catalog', 'public' as $f$
  /* لا شبه بين الاسمين في أي جزء. على البيانات الفعلية: الشخص الآخر 0.06، وأبعد اختلاف كتابة 0.33. والفارغ يُعد بعيدًا */
  select coalesce(greatest(extensions.word_similarity(x, y), extensions.word_similarity(y, x)), 0) < 0.2
    from (select regexp_replace(public.wqx_norm(a), '(^|\s)ال', '\1', 'g') x, regexp_replace(public.wqx_norm(b), '(^|\s)ال', '\1', 'g') y) z $f$;
revoke all on function private.names_far(text, text) from public, anon, authenticated;
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure);
  a text := $a$select 'bank_name', 'اسم صاحب الآيبان يختلف عن سجل الخطباء للرقم المدني نفسه', b.dept, z.nm, 'في سجل الآيبان: ' || coalesce(b.name, ''), 'تأكد من الاسم قبل الصرف', 'iban', z.id$a$;
  b text := $b$select case when private.names_far(z.nm, b.name) then 'bank_other' else 'bank_name' end, case when private.names_far(z.nm, b.name) then 'الآيبان قد يكون باسم شخص آخر' else 'اسم الخطيب يختلف في سجل الآيبان' end, b.dept, z.nm, 'في سجل الآيبان: ' || coalesce(b.name, ''), case when private.names_far(z.nm, b.name) then 'لا يُصرف قبل التأكد من صاحب الحساب' else 'قارن الاسمين وتأكد أنهما للشخص نفسه قبل الصرف' end, 'iban', z.id$b$;
begin if strpos(d, a) = 0 then raise exception 'v776a: النص المتوقع غير موجود'; end if; execute replace(d, a, b); end $do$;

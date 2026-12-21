-- SEC-AUTO-01: تحقق حي (قراءة فقط) أن الاعتماد التلقائي لا يلمس المنسقين ولا النواب.
-- قرار 16/12/2026: المنسق ونائبه يعتمدهما الموظف المخوّل دائمًا. فرع kind='coord' في portal_auto_decide يجب أن يعيد
-- «يحتاج قرار الموظف» قبل أي إدراج، وما عدا 'sheikh' يعيد الشيء نفسه. يرمي استثناء إن اختلّ الشرط.
do $$
declare b text; i_ret int; i_ins int; i_coord int; w text[];
begin
  select regexp_replace(prosrc, '\s+', ' ', 'g') into b from pg_proc where proname = 'portal_auto_decide' and pronamespace = 'public'::regnamespace;
  if b is null then raise exception 'portal_auto_decide غير موجودة'; end if;
  i_coord := position('elsif g.kind = ''coord'' then' in b);
  i_ret := position('return ''يحتاج قرار الموظف''' in substr(b, i_coord));
  i_ins := position('insert into portal_accounts' in b);
  if i_coord = 0 or i_ret = 0 or i_ret > 40 then raise exception 'فرع coord لا يعيد «يحتاج قرار الموظف» فورًا'; end if;
  if position('else return ''يحتاج قرار الموظف''' in b) = 0 then raise exception 'الفرع الأخير (نائب وغيره) لا يحتاج قرار الموظف'; end if;
  if i_coord + i_ret >= i_ins then raise exception 'الإدراج في portal_accounts يسبق الرجوع'; end if;
  if (select count(*) from portal_signups where kind in ('coord', 'deputy') and notes like '%اعتُمد تلقائيًا%' and decided_at > timestamptz '2026-12-16 20:00+03') > 0
    then raise exception 'اعتماد تلقائي لمنسق أو نائب بعد القرار'; end if;
  raise notice 'سليم: المنسقون والنواب ينتظرون قرار الموظف';
end $$;

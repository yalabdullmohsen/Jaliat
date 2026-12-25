-- لا يُطبَّق إلا بموافقة صريحة من المالك. يفرض الخطوة الثانية على من ربط جهازه، ومن لم يربطه يعمل كالمعتاد.
-- الترتيب: يُشغَّل، ثم يربط المالك جهازه ويحفظ رموزه، ثم يفعل رئيس القسم الشيء نفسه. الإطفاء الفوري: update public.settings set value='{"on":false}' where key='mfa';
select private.fn_patch('public.my_role()'::regprocedure, 'where id = auth.uid() and active', 'where id = auth.uid() and active and private.mfa_pass()');
insert into public.settings(key, value) values ('mfa', '{"on":true}') on conflict (key) do update set value = excluded.value;

create function t(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'فشل: %', m; end if; end $$;
create function ip(a text) returns void language sql as $$ select set_config('request.headers', json_build_object('cf-connecting-ip', a)::text, false) $$;
create function err(q text) returns text language plpgsql as $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
create table r(k text, id uuid);
select ip('a');
insert into r select 'ok', (staff_pw_forgot(' USER2 ', '+965 5000 0001', 'Newpass-123456')->>'id')::uuid;
select t((select phone_ok from private.pw_resets where id = (select id from r where k = 'ok')), 'هاتف مطابق بأرقام عربية');
select t((select encrypted_password from auth.users where id::text like '%2') = 'old', 'لا تتغير الكلمة قبل الموافقة');
select t((select body from notifications) like '%مطابق للمسجل%' and (select link from notifications) like '#pwreset:%', 'إشعار المالك');
-- لا يكشف وجود الحساب، والمالك والموقوف لا طلب لهما
select t(staff_pw_forgot('nobody', '90000001', 'Newpass-123456') ? 'id' and staff_pw_forgot('user1', '50000000', 'Newpass-123456') ? 'id' and staff_pw_forgot('user5', '50000003', 'Newpass-123456') ? 'id', 'رد واحد');
select t((select count(*) from private.pw_resets) = 1 and (select count(*) from notifications) = 1, 'لا طلب لغير معروف أو مالك أو موقوف');
select t(staff_pw_status(gen_random_uuid()) = '{"st":"pending"}' and staff_pw_status((select id from r where k = 'ok')) = '{"st":"pending"}', 'الحالة لا تكشف');
-- هاتف مخالف من مكان آخر: طلب مستقل بتحذير ولا يمحو الأول
select ip('b'); insert into r select 'bad', (staff_pw_forgot('user2', '51234567', 'Attacker-123456')->>'id')::uuid;
select t((select phone_ok = false from private.pw_resets where id = (select id from r where k = 'bad')) and (select count(*) from private.pw_resets where status = 'pending') = 2, 'الهاتف المخالف');
select t((select count(*) from notifications) = 1, 'إشعار واحد للحساب كل ساعة');
select t(staff_pw_forgot('nobody', '90000001', 'Newpass-123456')->>'code' ~ '^\d{4}$', 'رمز للمجهول أيضًا');
-- من الشبكة نفسها بلا معرّف السابق: لا يستبدل طلب صاحبة الحساب
select ip('a'); insert into r select 'same', (staff_pw_forgot('user2', '50000001', 'Attacker-123456')->>'id')::uuid;
select t((select status from private.pw_resets where id = (select id from r where k = 'ok')) = 'pending', 'لا استبدال من الشبكة نفسها');
select staff_pw_forgot('user2', '50000001', 'Attacker-123456', (select id from r where k = 'same'));
select t((select status from private.pw_resets where id = (select id from r where k = 'same')) = 'replaced' and staff_pw_status((select id from r where k = 'same')) = '{"st":"pending"}', 'الجهاز نفسه يستبدل طلبه، والحالة لا تكشف');
-- غير المالك لا يرى ولا يقرر
select set_config('t.uid', '00000000-0000-0000-0000-000000000003', false);
select t(err('select staff_pw_list()') like 'لمالك%' and err(format('select staff_pw_decide(%L, true)', (select id from r where k = 'ok'))) like 'لمالك%', 'غير المالك');
select t(not has_function_privilege('anon', 'staff_pw_decide(uuid,boolean)', 'execute') and not has_function_privilege('anon', 'staff_pw_list()', 'execute') and has_function_privilege('anon', 'staff_pw_forgot(text,text,text,uuid)', 'execute'), 'المنح');
select t(not has_table_privilege('authenticated', 'private.pw_resets', 'select'), 'الجدول مغلق');
select set_config('t.uid', '00000000-0000-0000-0000-000000000001', false);
select t(jsonb_array_length(staff_pw_list()) = 3 and staff_pw_list()->0->>'code' ~ '^\d{4}$' and staff_pw_list()::text !~ 'hash', 'قائمة المالك');
select staff_pw_decide((select id from r where k = 'ok'), true);
select t((select encrypted_password = extensions.crypt('Newpass-123456', encrypted_password) from auth.users where id::text like '%2'), 'الكلمة الجديدة تعمل');
select t(not exists (select 1 from auth.sessions where user_id::text like '%2') and (select count(*) from auth.sessions) = 4, 'خرجت أجهزته وحده');
select t((select status from private.pw_resets where id = (select id from r where k = 'bad')) = 'replaced' and not exists (select 1 from private.pw_resets where pass_hash is not null), 'البقية تُغلق ولا بصمة تبقى');
select t(staff_pw_status((select id from r where k = 'ok')) = '{"st":"approved","u":"user2"}', 'الحالة بعد الموافقة');
select t(err(format('select staff_pw_decide(%L, true)', (select id from r where k = 'ok'))) like 'انتهى%', 'لا قرار مرتين');
select t((select count(*) from sensitive_audit where op = 'password_forgot_ok') = 1, 'سجل التدقيق');
-- نسي اسم المستخدم: يُعرف من هاتفه، والرفض لا يغيّر شيئًا، والمنتهي لا يُعتمد
select ip('c'); insert into r select 'ph', (staff_pw_forgot('', '50000001', 'Another-123456')->>'id')::uuid;
select t((select uid::text like '%2' from private.pw_resets where id = (select id from r where k = 'ph')), 'من الهاتف');
select staff_pw_decide((select id from r where k = 'ph'), false);
select t((select encrypted_password = extensions.crypt('Newpass-123456', encrypted_password) from auth.users where id::text like '%2'), 'الرفض لا يغيّر');
insert into r select 'old', (staff_pw_forgot('user3', '55500001', 'Another-123456')->>'id')::uuid;
select t((select phone_ok is null from private.pw_resets where id = (select id from r where k = 'old')), 'بلا هاتف مسجل');
update private.pw_resets set created_at = now() - interval '3 days' where id = (select id from r where k = 'old');
select t(staff_pw_status((select id from r where k = 'old'))->>'st' = 'pending' and err(format('select staff_pw_decide(%L, true)', (select id from r where k = 'old'))) like 'انتهى%' and staff_pw_list() = '[]', 'المنتهي');
-- الحدود
select t(err($$select staff_pw_forgot('user2','123','Newpass-123456')$$) like 'اكتب رقم%' and err($$select staff_pw_forgot('user2','50000001','short')$$) like 'كلمة المرور%', 'المدخلات');
select ip('d'); select staff_pw_forgot('user4', '55500002', 'Newpass-123456') from generate_series(1, 20);
select t((select count(*) from private.pw_resets p where uid::text like '%4' and status = 'pending') = 5 and err($$select staff_pw_forgot('user4','55500002','Newpass-123456')$$) like 'طلبات كثيرة%', 'الحد والإعادة');
-- طلب معتمد لحساب حُذف
select t(account_request_status((select id from account_requests where username = 'ghost'), 'ghost') = 'gone' and account_request_status((select id from account_requests where username = 'user2'), 'user2') = 'approved', 'الحساب المحذوف');
-- بعد الرفض يصل إشعار الطلب التالي ولو خلال الساعة
select t(exists (select 1 from notifications where link = '#pwreset:' || (select id from r where k = 'ph')), 'إشعار بعد البت');
-- المنتهي تُمحى بصمته من المهمة المجدولة
update private.pw_resets set created_at = now() - interval '3 days' where status = 'pending'; select private.minute_tick();
select t(not exists (select 1 from private.pw_resets where pass_hash is not null), 'بصمة المنتهي');

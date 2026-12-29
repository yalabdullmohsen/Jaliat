-- الأسماء والأرقام وهمية
create function u(n int) returns uuid language sql immutable as $$ select ('10000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function cv(n int) returns text language sql immutable as $$ select repeat(n::text, 12) $$;
insert into coord_links values ('جالية أ', true, 'com_m'), ('جالية ب', true, 'com_m'), ('جالية ج', true, 'com_w');
insert into refs values ('coords', '{"list":[{"comm":"جالية أ","name":"سالم النموذج","phone":"50000001","status":"حالي"},{"comm":"جالية ب","name":"موقوف تجريبي","phone":"50000009","status":"موقوف"}]}');
insert into portal_accounts(id, comm, civil, name, phone, role, active, dept) values (u(1),'جالية أ',cv(1),'سالم النموذج التجريبي','50000001','منسق',true,'com_m'),(u(2),'جالية أ',cv(2),'خطيب العينة الأول','50000002','شيخ',true,'com_m'),
 (u(3),'جالية ب','rec:abc','مسجل تجريبي هنا','50000003','مسجّل',true,'com_m'),(u(4),'جالية ج',cv(4),'حساب قسم آخر','50000004','منسق',true,'com_w'),(u(5),'جالية أ','staff:x','موظف القسم','','القسم',true,'com_m'),
 (u(6),'جالية ب',cv(6),'موقوف تجريبي','50000009','منسق',false,'com_m'),(u(7),'جالية أ',cv(7),'ثنائي القسمين هنا','50000007','نائب',true,'com_m'),(u(8),'جالية ج',cv(7),'ثنائي القسمين هنا','50000007','نائب',true,'com_w');
insert into khatibs values ('k1', jsonb_build_object('mosque','التجربة','pri','خطيب العينة الأول','pid',cv(2),'pph','50000002'), 'com_m'), ('k2', jsonb_build_object('mosque','الثاني','pri','شخص مختلف تمامًا','pid',cv(9)), 'com_m');
insert into khatib_bank values (cv(2),'خطيب العينة الأول','KW-A'), (cv(8),'صاحب آيبان آخر','KW-B'); insert into portal_sessions select 't' || n, u(n), now() + interval '1 day' from generate_series(1, 4) n;
create function sv(n int, p jsonb) returns text language plpgsql as $$ begin return staff_account_save(u(n), p)::text; exception when others then return 'E:' || sqlerrm; end $$;
create function ch(k text, w text, n text) returns jsonb language sql as $$ select jsonb_build_object(k, jsonb_build_object('was', w, 'now', n)) $$;
create function ok(b boolean, m text) returns void language plpgsql as $$ begin if b is distinct from true then raise exception 'FAIL: %', m; end if; end $$;
-- الصلاحيات
select ok(sv(1, ch('phone','50000001','50000011')) like 'E:غير مصرح%','بلا دور'); set t.role = 'viewer'; select ok(jsonb_array_length(staff_accounts()) = 5,'المطّلع يرى القائمة') ; select ok(sv(1, ch('phone','50000001','50000011')) like 'E:غير مصرح%','المطّلع لا يعدّل');
set t.role = 'editor'; select ok((staff_accounts())::text !~ cv(1) and (staff_accounts())::text ~ '••••1111','الرقم المدني مخفي في القائمة'); select ok((staff_accounts())::text !~ 'قسم آخر|موظف القسم','حسابات قسمه وحده');
select ok(staff_account_get(u(1))->>'civil' = cv(1),'فتح الحساب'); select staff_account_get(u(1)); select ok((select count(*) from sensitive_audit) = 1,'يُسجَّل الاطلاع مرة في اليوم');
select ok(sv(4, ch('phone','50000004','50000044')) like 'E:الحساب غير موجود%' and sv(5, ch('name','موظف القسم','اسم آخر هنا')) like 'E:الحساب غير موجود%','قسم آخر وحساب القسم');
-- التعديل ونشره
select ok(sv(1, ch('phone','50000001','٥٠٠٠٠٠١١')) like '%true%','الهاتف بأرقام عربية'); select ok((select data->'list'->0->>'phone' from refs) = '50000011','وصل قائمة المنسقين'); select ok((select count(*) from audit where summary ~ 'الهاتف') = 1,'السجل'); select ok((select expires > now() from portal_sessions where token = 't1'),'الهاتف لا يُنهي جلسة المنسق');
select ok(sv(1, ch('phone','50000001','50000012')) like 'E:تغيّر الحساب%','لا كتابة فوق تعديل سابق'); select ok(sv(1, ch('phone','50000011','123')) like 'E:%8 أرقام%','هاتف ناقص'); select ok(sv(1, '{"dept":{"was":"com_m","now":"x"}}') like 'E:صيغة%','حقل غير مسموح');
select ok(sv(1, ch('role','منسق','القسم')) like 'E:الصفة%' and sv(1, ch('comm','جالية أ','جالية ج')) like 'E:الجالية%','صفة أو جالية ممنوعة');
select ok(sv(1, ch('comm','جالية أ','جالية ب')) like '%true%','تغيير الجالية يُنهي الجلسة'); select ok((select expires <= now() from portal_sessions where token = 't1'),'تغيير الجالية يُنهي الجلسة');
-- سجل الآيبان لا ينتقل لشخص آخر
select ok(sv(1, ch('civil',cv(1),cv(2))) like 'E:الرقم المدني مسجّل لحساب آخر: خطيب%','رقم حساب آخر'); select ok(sv(1, ch('civil',cv(1),cv(8))) like 'E:هذا الرقم المدني مسجّل%آيبان آخر%','رقم له آيبان باسم آخر'); select ok(sv(1, ch('civil',cv(1),cv(9))) like 'E:هذا الرقم%','رقم في كشف الخطباء باسم آخر');
select ok(sv(2, ch('name','خطيب العينة الأول','شخص جديد مختلف')) like 'E:هذا الرقم%','اسم شخص آخر على رقم له آيبان'); select ok(sv(2, ch('name','خطيب العينة الأول','خطيب العينة الاول الكامل')) like '%true%','تصحيح الاسم يصل الكشف'); select ok((select data->>'pri' from khatibs where id = 'k1') = 'خطيب العينة الاول الكامل','تصحيح الاسم يصل الكشف');
select ok(sv(2, ch('civil',cv(2),cv(3))) like '%true%','تصحيح رقم الشخص نفسه يحفظ آيبانه'); select ok((select iban from khatib_bank where cid = cv(3)) = 'KW-A' and (select count(*) from khatib_bank) = 2,'تصحيح رقم الشخص نفسه يحفظ آيبانه');
-- قسمان، والمسجّل، والموقوف
select ok(sv(7, ch('phone','50000007','50000077')) like 'E:%قسم آخر%' and sv(7, '{"active":{"was":true,"now":false}}') like '%true%','حساب في قسمين'); select ok((select phone from portal_accounts where id = u(8)) = '50000007','القسم الآخر لم يتغير');
select ok(sv(3, ch('role','مسجّل','منسق')) like 'E:حساب التسجيل%' and sv(3, ch('phone','50000003','50000033')) like '%true%','هاتف المسجّل يُنهي جلسته'); select ok((select expires <= now() from portal_sessions where token = 't3'),'هاتف المسجّل يُنهي جلسته');
select ok(sv(6, '{"active":{"was":false,"now":true}}') like 'E:هذا المنسق موقوف%','موقوف في قائمة المنسقين'); select ok(sv(7, '{"active":{"was":false,"now":true}}') like '%true%','إعادة التفعيل');
select ok(not has_function_privilege('anon','staff_accounts()','execute') and not has_function_privilege('anon','staff_account_save(uuid,jsonb)','execute'),'لا وصول عام');

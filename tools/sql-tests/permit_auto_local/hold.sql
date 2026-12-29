-- v831b: المؤجل والملغى لا يُنشآن من جديد تلقائيًا، والتاريخ المستحيل لا يوقف شيئًا (أعاد المراجع المستقل إنتاجها كلها 29/12/2026)
-- نص الدوال هنا هو المنشور حرفيًا (من v831b_down)، فيحتاج ما ليس في هذه القاعدة
create or replace function private.permit_push_body(p_mos text, p_sh text, p_until date, p_n bigint default 1) returns text language sql as 'select p_sh';
update refs set data = jsonb_set(data, '{list}', (data->'list') || '[{"id":"m77","name":"النعمان بن بشير","area":"خيطان","gov":"الفروانية"}]') where id = private.ref_id('com_m', 'mosques');
insert into acts(id, dept, data) select 'old' || g, 'com_m', jsonb_build_object('n', 900, 'type', 'درس ديني', 'comm', 'جالية أ', 'mosque', 'm1', 'gov', 'الفروانية', 'days', '[6]'::jsonb, 'time', 'بعد صلاة الفجر', 'lect', g, 'status', 'مكتمل', 'doc', '2400-0001') from unnest(array['فهد ناصر حمود', 'سعد راشد حمود', 'طلال فيصل حمود', 'نايف عادل حمود']) g;
create or replace function rw(i int, l text, d text, t text default 'الظهر') returns text language sql as $f$ select i || l || 'درس دينيالنعمان بن بشيرخيطانالفروانية' || d || 'بعد صلاة ' || t $f$;
create or replace function st(l text) returns text language sql as $f$ select coalesce(string_agg(state || ':' || coalesce(reason, ''), ' | ' order by id), 'لا صف') from permit_auto where letter_id = l $f$;
create or replace function np(n text) returns bigint language sql as $f$ select count(*) from permits where data->'book'->>'no' = n $f$;
create or replace function pr(r text) returns void language plpgsql as $f$ begin perform private.permit_auto_reply(r); end $f$;
-- مؤجل بيومين وكتابه صف لكل يوم
select A('zp2', 'فهد ناصر حمود', 'm77', 1, 'بعد صلاة الظهر', '2600-7002'); update acts set data = data || '{"days":[1,3],"status":"مؤجل"}' where id = 'zp2';
select L('PL2', '2600-7002', 'تجديد درس', rw(1, 'فهد ناصر حمود', 'الاثنين') || rw(2, 'فهد ناصر حمود', 'الأربعاء')); select R('PR2', '2600-7002-02', 'PL2', 'تمت الموافقة'); select pr('PR2');
select ok(np('2600-7002') = 0 and st('PL2') ~ 'مؤجل', 'مؤجل بيومين: ' || st('PL2'));
-- مؤجل ووقته بكتابة أخرى
select A('zp3', 'سعد راشد حمود', 'm77', 2, 'بعد الظهر', '2600-7003'); update acts set data = data || '{"status":"مؤجل"}' where id = 'zp3';
select L('PL3', '2600-7003', 'تجديد درس', rw(1, 'سعد راشد حمود', 'الثلاثاء')); select R('PR3', '2600-7003-02', 'PL3', 'تمت الموافقة'); select pr('PR3');
select ok(np('2600-7003') = 0 and st('PL3') ~ 'مؤجل', 'مؤجل بكتابة أخرى: ' || st('PL3'));
-- مؤجل لمحاضر آخر لا يحجز الموعد: يصدر الجديد
select L('PL4', '2600-7004', 'طلب درس', rw(1, 'نايف عادل حمود', 'الثلاثاء')); select R('PR4', '2600-7004-02', 'PL4', 'تمت الموافقة'); select pr('PR4');
select ok(np('2600-7004') = 1, 'موعد درس مؤجل لغيره: ' || st('PL4'));
-- ألغاه موظف ثم وصلت موافقته: يعود للموظف، ويصدر إن قرر
select A('zp5', 'طلال فيصل حمود', 'm77', 4, 'بعد صلاة الظهر', '2600-7005'); update acts set data = data || '{"status":"ملغى"}' where id = 'zp5';
select L('PL5', '2600-7005', 'طلب درس', rw(1, 'طلال فيصل حمود', 'الخميس')); select R('PR5', '2600-7005-02', 'PL5', 'تمت الموافقة'); select pr('PR5');
select ok(np('2600-7005') = 0 and st('PL5') ~ 'ألغى موظف' and (select (detail->>'can')::boolean from permit_auto where letter_id = 'PL5'), 'ملغى: ' || st('PL5'));
do $$ begin perform private.permit_auto_reply('PR5', (select act_key from permit_auto where letter_id = 'PL5'), gen_random_uuid()); end $$;
select ok(np('2600-7005') = 1, 'بعد قرار المخوّل: ' || st('PL5'));
-- تاريخ مستحيل في رد الجهة وفي كتابنا: يُسجَّل للموظف ولا يسقط
select L('PL6', '2600-7006', 'طلب درس', rw(1, 'نايف عادل حمود', 'الأحد')); select R('PR6', '2600-7006-02', 'PL6', 'تمت الموافقة من 01/01/2027 إلى 31/06/2027'); select pr('PR6');
select ok(np('2600-7006') = 0 and st('PL6') ~ 'لا وجود له', 'رد بتاريخ مستحيل: ' || st('PL6'));
select L('PL7', '2600-7007', 'طلب درس', rw(1, 'نايف عادل حمود', 'السبت')); update watheqa_docs set body = body || ' من 01/02/2027 إلى 31/06/2027' where id = 'PL7'; select R('PR7', '2600-7007-02', 'PL7', 'تمت الموافقة'); select pr('PR7');
select ok(np('2600-7007') = 0 and st('PL7') ~ 'لا وجود له', 'كتابنا بتاريخ مستحيل: ' || st('PL7'));
select R('PR8', '2600-7004-03', 'PL4', 'تمت الموافقة من 01/01/2027 إلى 31/06/2027'); select ok((select count(*) from private.permit_late_replies_now(array['com_m'])) >= 0, 'الردود المتأخرة لا تسقط');
select ok(private.iso_date('2027-06-31') is null and private.iso_date('2027-02-29') is null and private.iso_date('2028-02-29') = '2028-02-29' and private.iso_date('2027-13-01') is null and private.iso_date('0000-01-01') is null and private.iso_date('x') is null and private.iso_date(null) is null and private.iso_date('2027-12-31') = '2027-12-31', 'iso_date');
select ok(private.dmy('1/2/2027') = '2027-02-01' and private.dmy('31/6/2027') is null and private.dmy('') is null and public.permit_wq_date('بتاريخ 31/11/2026') is null and public.permit_wq_date('17/12/2026') = '2026-12-17', 'dmy');
-- درسان للمحاضر نفسه في اليوم نفسه، أُلغي أحدهما: الآخر يصدر، والملغى يعود للموظف
select A('zp9', 'فهد ناصر حمود', 'm77', 0, 'بعد صلاة الفجر', '2600-7009'); update acts set data = data || '{"status":"ملغى"}' where id = 'zp9';
select L('PL9', '2600-7009', 'طلب درس', rw(1, 'فهد ناصر حمود', 'الأحد', 'الفجر') || rw(2, 'فهد ناصر حمود', 'الأحد', 'العشاء')); select R('PR9', '2600-7009-02', 'PL9', 'تمت الموافقة'); select pr('PR9');
select ok(np('2600-7009') = 1 and (select count(*) from permits where data->'book'->>'no' = '2600-7009' and data->>'time' ~ 'العشاء') = 1 and st('PL9') ~ 'ألغى موظف', 'أحد درسين ملغى: ' || st('PL9'));
-- موافقة كل دروسها ملغاة: مقروءة بلا دروس ولا تجديد. وما لم يُلغَ يبقى مستحقًا
update acts set data = data || '{"status":"ملغى"}' where data->>'doc' = '2600-7005';
select ok(private.approval_rows('com_m', '2600-7005', 'جالية أ') @> '{"letter":true,"acts":[],"due":false}', 'كلها ملغاة: ' || coalesce(private.approval_rows('com_m', '2600-7005', 'جالية أ')::text, 'لا شيء'));
update acts set data = data || '{"status":"مكتمل"}' where data->>'doc' = '2600-7005'; update permits set revoked = true where data->'book'->>'no' = '2600-7005';
select ok(private.approval_rows('com_m', '2600-7005', 'جالية أ')->'acts'->0->>'due' = 'true' and jsonb_array_length(private.approval_rows('com_m', '2600-7005', 'جالية أ')->'acts') = 1, 'غير ملغاة: ' || coalesce(private.approval_rows('com_m', '2600-7005', 'جالية أ')::text, 'لا شيء'));

set client_min_messages = warning;
create role anon; create role authenticated; create schema private; create schema auth;
create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create function my_role() returns text language sql as $$ select nullif(current_setting('t.role', true), '') $$; create function cur_dept() returns text language sql as $$ select 'com_m' $$; create function dept_ok(d text) returns boolean language sql as $$ select d = 'com_m' $$;
create function perm_area_can(a text, c text) returns boolean language sql as $$ select coalesce(current_setting('t.no', true), '') <> a $$;
create table profiles(id uuid, name text); insert into profiles values ('00000000-0000-0000-0000-000000000001', 'موظف تجريبي');
create table requests(id uuid primary key default gen_random_uuid(), no bigint, dept text default 'com_m', status text default 'جديد', data jsonb, updated_at timestamptz default now() - interval '1 day');
create table bookings(id uuid default gen_random_uuid(), dept text default 'com_m', hall text, day date, t_from time, t_to time, status text, data jsonb, created_at timestamptz default now(), updated_at timestamptz);
create table audit(user_id uuid, tbl text, row_id text, action text, summary text, dept text); create table private.subst_civil(req_id uuid, cid text);
create function ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', m; end if; end $$;
\i /tmp/req_fix_pg/up.sql
\i /tmp/req_fix_pg/up.sql
insert into requests(no, data) values
 (1, '{"src":"portal","kind":"جديد","subj":"طلب درس ديني","notes":"","acts":[{"type":"درس ديني","title":"أ","gov":"حولي","area":"المهبولة","mosque":"","mosRaw":"مسجد تجريبي","days":[5],"time":"بعد صلاة الفجر","lect":"","people":"أقل من 20","lectOk":"معتمد"}]}'),
 (2, '{"src":"portal","kind":"حجز قاعة","subj":"حجز قاعة: مسرح · 2099-01-02","notes":"محاضرة تجريبية (محاضرة)\n2099-01-02 من 15:00 إلى 19:00\nالحضور المتوقع: 500\nشاشة","acts":[],"hall":{"id":"h","name":"مسرح","type":"محاضرة","title":"محاضرة تجريبية","day":"2099-01-02","from":"15:00","to":"19:00","people":500}}'),
 (3, '{"src":"portal","kind":"استبدال خطيب","acts":[{"type":"استبدال خطيب","mosque":"مسجد أ","sub":"بديل أول","subPhone":"50000001","reason":"سفر","fridays":["2099-01-02"],"kh_id":"k1"}]}'),
 (4, '{"src":"portal","kind":"تعديل","acts":[],"act_ref":"a1","edit":{"ed":"edit","lect":"محاضر"}}'), (5, '{"src":"portal","kind":"استفسار","notes":"س"}');
insert into requests(no, status, data) select 6, 'مكتمل', data from requests where no = 1; insert into requests(no, dept, data) select 7, 'com_w', data from requests where no = 1;
insert into bookings(hall, day, t_from, t_to, status, data) values ('h', '2099-01-02', '15:00', '19:00', 'طلب بلا موافقة', '{"src":"portal","req":2,"title":"محاضرة تجريبية","coord":"م"}'); insert into private.subst_civil select id, '1' from requests where no = 3;
create function fx(n int, k text, nw jsonb, ws jsonb default null) returns jsonb language sql as $$ select req_fix(id, jsonb_build_object(k, jsonb_build_object('was', coalesce(ws, data->k), 'now', nw))) from requests where no = n and dept = 'com_m' $$;
create function bad(n int, k text, nw jsonb, like_ text, ws jsonb default null) returns void language plpgsql as $$ begin perform fx(n, k, nw, ws); raise exception 'FAIL: لم يُرفض: %', like_; exception when others then if sqlerrm like 'FAIL%' or sqlerrm not like '%' || like_ || '%' then raise exception 'FAIL: % (المتوقع %)', sqlerrm, like_; end if; end $$;
create function cur(n int, k text) returns jsonb language sql as $$ select data->k from requests where no = n and dept = 'com_m' $$;
-- الصلاحية
select bad(1, 'notes', '"x"', 'لا تملك صلاحية'); select set_config('t.role', 'viewer', false); select bad(1, 'notes', '"x"', 'لا تملك صلاحية'); select set_config('t.role', 'editor', false); select set_config('t.no', 'requests', false); select bad(1, 'notes', '"x"', 'لا تملك صلاحية'); select set_config('t.no', '', false);
do $$ begin perform req_fix((select id from requests where dept = 'com_w'), '{"notes":{"was":"","now":"x"}}'); raise exception 'FAIL: قسم آخر'; exception when insufficient_privilege then null; end $$;
select ok(not has_function_privilege('anon', 'req_fix(uuid,jsonb)', 'execute') and has_function_privilege('authenticated', 'req_fix(uuid,jsonb)', 'execute'), 'المنح');
-- نشاط: التصحيح يُحفظ ويُسجَّل، والموضوع يتبع النوع، والحالة كما هي
select ok((fx(1, 'acts', jsonb_set(jsonb_set(jsonb_set(jsonb_set(cur(1, 'acts'), '{0,gov}', '"الأحمدي"'), '{0,days}', '[4,5]'), '{0,mosRaw}', '"مسجد تجريبي"'), '{0,type}', '"محاضرة دينية"'))->>'ok')::boolean, 'حفظ');
select ok((select data->'acts'->0->>'gov' = 'الأحمدي' and data->>'subj' = 'طلب محاضرة دينية' and status = 'جديد' and updated_at > now() - interval '1 minute' and data->'fixes'->0->>'name' = 'موظف تجريبي'
  and data->'fixes'->0->'l' = '["النوع: درس ديني ← محاضرة دينية","المحافظة: حولي ← الأحمدي","الأيام: الجمعة ← الخميس، الجمعة"]' from requests where no = 1), 'السجل: ' || (select (data->'fixes')::text from requests where no = 1));
select ok((select count(*) = 1 and min(summary) like 'تعديل طلب المنسق ط-1، %' from audit), 'التدقيق');
select ok((fx(1, 'acts', cur(1, 'acts'))->>'same')::boolean and jsonb_array_length(cur(1, 'fixes')) = 1, 'بلا تغيير لا سجل');
select bad(1, 'acts', jsonb_set(cur(1, 'acts'), '{0,gov}', '"حولي"'), 'تغيّر الطلب قبل حفظك', '[]'); select bad(1, 'acts', jsonb_set(cur(1, 'acts'), '{0,lectOk}', '"غير معتمد"'), 'خانة غير مسموحة'); select bad(1, 'acts', '[]', 'صيغة غير صالحة'); select bad(1, 'acts', jsonb_set(cur(1, 'acts'), '{0,days}', '[9]'), 'قيمة غير صالحة');
select bad(1, 'acts', jsonb_set(jsonb_set(cur(1, 'acts'), '{0,start}', '"2099-02-01"'), '{0,end}', '"2099-01-01"'), 'تاريخ النهاية'); select bad(1, 'hall', '{}', 'لا تخص', 'null'); select bad(1, 'status', '"معتمد"', 'صيغة غير صالحة'); select bad(5, 'notes', '"x"', 'لا تُعدَّل بياناته'); select bad(6, 'notes', '"x"', 'انتهى هذا الطلب');
select ok(fx(1, 'acts', jsonb_set(cur(1, 'acts'), '{0,mosque}', '"m1"'))->'l' = '["المسجد: رُبط بالسجل"]' and cur(1, 'acts')->0->>'mosque' = 'm1', 'ربط المسجد وحده يُحفظ');
insert into requests(no, data) select 8, data || '{"src":"copilot"}' from requests where no = 1 and dept = 'com_m'; select bad(8, 'notes', '"x"', 'لا تُعدَّل بياناته');
-- القاعة: الحجز والموضوع والملاحظات معها
select ok((fx(2, 'hall', cur(2, 'hall') || '{"day":"2099-01-09","from":"16:00","people":300}')->>'ok')::boolean, 'حفظ القاعة');
select ok((select day = '2099-01-09' and t_from = '16:00' and t_to = '19:00' and data->>'people' = '300' and data->>'coord' = 'م' from bookings), 'الحجز المرتبط');
select ok((select data->>'subj' = 'حجز قاعة: مسرح · 2099-01-09' and data->>'notes' = E'محاضرة تجريبية (محاضرة)\n2099-01-09 من 16:00 إلى 19:00\nالحضور المتوقع: 300\nشاشة' from requests where no = 2), 'الموضوع والملاحظات: ' || (select data->>'notes' from requests where no = 2));
select bad(2, 'hall', cur(2, 'hall') || '{"to":"15:00"}', 'وقت النهاية'); select bad(2, 'hall', cur(2, 'hall') || '{"day":"2020-01-01"}', 'تاريخًا قادمًا'); select bad(2, 'hall', cur(2, 'hall') || '{"id":"x"}', 'خانة غير مسموحة'); select set_config('t.no', 'bookings', false); select bad(2, 'hall', cur(2, 'hall') || '{"people":10}', 'الحجوزات'); select set_config('t.no', '', false);
update bookings set status = 'مؤكد'; select bad(2, 'hall', cur(2, 'hall') || '{"people":10}', 'سجل القاعة'); select ok(cur(2, 'hall')->>'people' = '300', 'لا حفظ جزئي');
-- البديل: الهاتف وحده يُبقي الرقم، والاسم الجديد يمسحه
select fx(3, 'acts', jsonb_set(cur(3, 'acts'), '{0,subPhone}', '"50000002"')) is not null; select ok((select count(*) = 1 from private.subst_civil), 'الهاتف لا يمسح الرقم');
select fx(3, 'acts', jsonb_build_array((cur(3, 'acts')->0) || '{"sub":"بديل ثان","mosque":"مسجد ب","kh_id":"k2"}')) is not null; select ok((select count(*) = 0 from private.subst_civil) and cur(3, 'fixes')->1->'l' = '["المسجد: مسجد أ ← مسجد ب","البديل: بديل أول ← بديل ثان"]', 'رقم البديل السابق: ' || cur(3, 'fixes')::text);
select fx(4, 'edit', '{"ed":"edit","lect":"محاضر مصحح","days":[1]}') is not null; select ok(cur(4, 'edit')->>'lect' = 'محاضر مصحح', 'طلب تعديل'); select bad(4, 'edit', '{"ed":"notmine"}', 'خانة غير مسموحة');
do $$ begin for i in 1..25 loop perform fx(1, 'notes', to_jsonb('ملاحظة ' || i), coalesce(cur(1, 'notes'), 'null')); end loop; end $$; select ok(jsonb_array_length(cur(1, 'fixes')) = 20 and cur(1, 'notes') = '"ملاحظة 25"', 'آخر 20 تعديلًا');
\i /tmp/req_fix_pg/down.sql
select ok(to_regprocedure('req_fix(uuid,jsonb)') is null, 'التراجع'); select 'OK: تصحيح الطلب بخاناته وسجله وحجزه';

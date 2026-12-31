set client_min_messages = warning;
create role anon; create role authenticated; create role service_role; create role jl_portal; create schema private; set search_path to public;
create function ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', m; end if; end $$;
create function norm_ar(t text) returns text language sql immutable as $f$ select nullif(btrim(regexp_replace(translate(lower(regexp_replace(coalesce(t, ''), '[ً-ْـ]', '', 'g')), 'أإآٱىة', 'اااايه'), '\s+', ' ', 'g')), '') $f$;
create function private.ref_id(d text, k text) returns text language sql immutable as $$ select case when d = 'com_m' then k else d || ':' || k end $$;
create function private.fn_patch(p_fn text, p_a text, p_b text) returns void language plpgsql as $$ declare s text := pg_get_functiondef(p_fn::regprocedure); begin if position(p_b in s) > 0 then return; end if; if position(p_a in s) = 0 then raise exception 'fn_patch: %', left(p_a, 60); end if; execute replace(s, p_a, p_b); end $$;
create table refs(id text, dept text, data jsonb); create table acts(id text, dept text, data jsonb); create table permits(id serial, no text, dept text, act_id text, data jsonb, until date, revoked boolean);
create table watheqa_docs(dept text, no text, dir text, subj text, body text, actions text, att_text text, id text default gen_random_uuid()::text, parent text); create table comms_n(dept text, name text, name_norm text, in_ref boolean);
create function jlm_staff_portal_decide(uuid, boolean, text, text) returns text language plpgsql as $f$
declare cm text := $3; rl text; g record; begin
  select $4 phone, '0' pin_hash into g;
    if exists (select 1 from acts where data->>'none' = 'x' and data->>'role' = 'x') or exists (select 1 from (values ('شيخ')) q(role) where cm is null and role in ('منسق','نائب')) then raise exception 'لهذا الرقم المدني حساب منسق في الجالية نفسها'; end if;
  create temp table if not exists portal_accounts(phone text primary key, role text, pin_hash text, i int);
    insert into portal_accounts values (g.phone, 'شيخ', g.pin_hash, (select id from generate_series(1, 1) id)) on conflict (phone) do update set phone = excluded.phone, role = 'شيخ', pin_hash = '1';
  if cm = 'coord' then insert into portal_accounts(phone, role, pin_hash) values (g.phone, rl, g.pin_hash); end if;
  return (select role from portal_accounts p where p.phone = g.phone); end $f$;
create function portal_auto_decide(uuid) returns text language plpgsql as $f$
declare rl text; nm text; cm text := current_setting('t.cm'); g record; k record; begin
  select current_setting('t.ph') phone into g; select 'س' nm into k;
    rl := 'شيخ'; nm := k.nm;
  return rl; end $f$;
create table before as select 'd' k, pg_get_functiondef('jlm_staff_portal_decide(uuid,boolean,text,text)'::regprocedure) f union all select 'a', pg_get_functiondef('portal_auto_decide(uuid)'::regprocedure);
insert into refs values ('coords', 'com_m', '{"list":[{"comm":"لغة - سالم حمد ناصر","name":"سالم حمد ناصر","role":"منسق","phone":"50000001"},{"comm":"لغة - سالم حمد ناصر","name":"وليد جابر سعد","role":"نائب منسق","phone":"50000002"},
 {"comm":"لغة - فهد علي راشد","name":"فهد علي راشد","role":"منسق","phone":"50000003"},{"comm":"مركز النور - بدر عمر","name":"بدر عمر","role":"منسق","phone":"50000004"},{"comm":"لغة - قديم","name":"قديم زيد","role":"منسق","phone":"50000009","status":"سابق"}]}');
insert into comms_n select 'com_m', n, norm_ar(n), true from unnest(array['لغة - سالم حمد ناصر', 'لغة - فهد علي راشد', 'مركز النور - بدر عمر']) n;
insert into watheqa_docs(dept, no, dir, subj, body, actions, att_text) values ('com_m','2600-0001','out','طلب دروس','نص','المنسق: مولانا وليد جابر سعد الدين (نائب المنسق)',null), ('com_m','2600-0002','out','طلب دروس','نص',null,'ت/٥٠٠٠٠٠٠٣'),
 ('com_m','2600-0003','out','طلب دروس للجالية','المحاضر فهد علي راشد يلقي الدرس بعد صلاة المغرب في المسجد الكبير بمنطقة السالمية وذلك يوم الخميس من كل أسبوع',null,null), ('com_m','2600-0004','out','طلب درس ديني، الجالية مركز النور، محافظة حولي','نص',null,null),
 ('com_m','2600-0005','out','طلب','نص',null,'Tel nida-center  مركز الندى'), ('com_m','2600-0006','out','طلب للجالية لغة','نص',null,null), ('com_m','2600-0008','out','طلب','نص','وليد جابر سعد محاضر، المنسق:(فهد علي راشد)،',null), ('com_m','2600-0009','out','طلب','المنسق بدر عمر حسن','هاتف 0096550000003',null), ('com_m','2600-0007','out','طلب','هاتف 50000009 ورقم 2600500000031',null,null);
insert into watheqa_docs(dept, no, dir, subj, body, parent) select 'com_m', '2600-0099', 'in', 'رد', 'لا مانع، منسق حجز القاعات 50000001', id from watheqa_docs where no = '2600-0002';
\ir up.sql
\ir up.sql
insert into private.coord_marks values ('com_m', 'مركز الندى', 'لغة - مركز الندى');
select ok((select string_agg(no || '=' || array_to_string(cms, '+'), ' ; ' order by no) from private.letter_coords('com_m', array(select no from watheqa_docs))) = '2600-0001=لغة - سالم حمد ناصر ; 2600-0002=لغة - فهد علي راشد ; 2600-0004=مركز النور - بدر عمر ; 2600-0005=لغة - مركز الندى ; 2600-0008=لغة - فهد علي راشد ; 2600-0009=لغة - فهد علي راشد ; 2600-0099=لغة - فهد علي راشد',
 'الهاتف والاسم بجوار «منسق» والترويسة فقط، لا اسم المحاضر ولا السابق: ' || (select string_agg(no || '=' || array_to_string(cms, '+'), ' ; ' order by no) from private.letter_coords('com_m', array(select no from watheqa_docs))));
insert into acts select 'a' || i, 'com_m', jsonb_build_object('n', i, 'doc', doc, 'comm', cm, 'status', 'مجدول') from (values (1,'2600-0001','لغة - سالم حمد ناصر'), (2,'2600-0001-02','لغة - فهد علي راشد'), (3,'2600-0003','لغة - سالم حمد ناصر'), (4,'2600-0004',''), (5,'2600-0005','لغة - فهد علي راشد'), (6,'2600-0006',''), (7,'','')) v(i, doc, cm);
select ok((select string_agg(act_id, ' ' order by act_id) from private.act_coord_diff(array['com_m'])) = 'a2 a5', 'المختلف وحده');
select ok((select data->>'comm' from acts where id = 'a4') = 'مركز النور - بدر عمر' and (select data->>'comm' from acts where id = 'a6') = '', 'النشاط بلا منسق يأخذ منسق كتابه إن كان واحدًا، ولا تخمين بين منسقين');
do $$ begin insert into permits(no, dept, act_id, data, until) values ('p2', 'com_m', 'a2', '{"comm":"لغة - فهد علي راشد","book":{"no":"2600-0001"}}', current_date + 30); raise exception 'FAIL: صدر لغير صاحبه'; exception when invalid_parameter_value then null; end $$;
do $$ begin insert into permits(no, dept, data, until) values ('p2', 'com_m', '{"comm":"لغة - سالم حمد ناصر","book":{"no":"2600-0004"}}', current_date + 30); raise exception 'FAIL: الموضوع لجالية أخرى'; exception when invalid_parameter_value then null; end $$;
do $$ begin insert into permits(no, dept, data, until) values ('p2', 'com_m', '{"comm":"لغة - سالم حمد ناصر","book":{"no":"2600-0002-02"}}', current_date + 30); raise exception 'FAIL: صدر بلا نشاط لغير صاحبه'; exception when invalid_parameter_value then null; end $$;
do $$ begin insert into permits(no, dept, data, until) values ('p2', 'com_m', '{"comm":"لغة - سالم حمد ناصر","book":{"no":"2600-0099"}}', current_date + 30); raise exception 'FAIL: رقم الرد أفلت'; exception when invalid_parameter_value then null; end $$;
insert into permits(no, dept, act_id, data, until) values ('p1', 'com_m', 'a1', '{"comm":"لغة - سالم حمد ناصر"}', current_date + 30), ('p3', 'com_m', 'a3', '{"comm":"لغة - سالم حمد ناصر"}', current_date + 30), ('p4', 'com_m', null, '{"book":{"no":"2600-0004-02"}}', current_date + 30), ('p6', 'com_m', 'a6', '{}', current_date + 30), ('p7', 'com_m', 'a7', '{}', current_date + 30);
insert into permits(no, dept, act_id, data, until, revoked) values ('p8', 'com_m', 'a2', '{"comm":"لغة - فهد علي راشد"}', current_date + 30, true);
select ok((select data->>'comm' from permits where no = 'p4') = 'مركز النور - بدر عمر', 'تصريح بلا جالية يأخذها من كتابه');
select ok((select string_agg(act_id || ':' || comm, ' ' order by act_id) from private.act_coord_diff(array['com_m']) where act_id = 'a6') = 'a6:بلا منسق', 'تصريح ساري بلا منسق يظهر للموظف');
do $$ begin update permits set revoked = false where no = 'p8'; raise exception 'FAIL: عاد الملغى لغير صاحبه'; exception when invalid_parameter_value then null; end $$;
do $$ begin update permits set act_id = 'a2' where no = 'p7'; raise exception 'FAIL: رُبط بنشاط غيره'; exception when invalid_parameter_value then null; end $$;
update permits set until = until + 1; select ok((select data->'coord'->>'phone' from permits where no = 'p4') = '50000004', 'المنسق وهاتفه مع الجالية');
update acts set data = data || jsonb_build_object('coord_ok', jsonb_build_object('comm', data->>'comm', 'doc', data->>'doc')) where id = 'a2'; insert into permits(no, dept, act_id, data, until) values ('p9', 'com_m', 'a2', '{"comm":"لغة - فهد علي راشد"}', current_date + 30);
select ok((select count(*) from permits where no = 'p9') = 1 and not exists (select 1 from private.act_coord_diff(array['com_m']) where act_id = 'a2'), '«النقل مقصود» يفتح الإصدار');
select ok(private.coord_role('com_m', 'لغة - سالم حمد ناصر', '+965 50000002') = 'نائب' and private.coord_role('com_m', 'لغة - فهد علي راشد', '50000003') = 'منسق' and private.coord_role('com_m', 'لغة - قديم', '50000009') is null and private.coord_role('com_m', 'لغة - فهد علي راشد', '') is null, 'الصفة من الكشف النشط');
select ok(private.coord_elsewhere('com_m', 'لغة - فهد علي راشد', '50000002') = 'لغة - سالم حمد ناصر' and private.coord_elsewhere('com_m', 'لغة - سالم حمد ناصر', '50000002') is null, 'منسق لجالية أخرى');
select ok(jlm_staff_portal_decide(null, true, 'لغة - سالم حمد ناصر', '50000002') = 'نائب' and jlm_staff_portal_decide(null, true, 'لغة - سالم حمد ناصر', '50000009') = 'شيخ', 'اعتماد الموظف');
do $$ begin perform jlm_staff_portal_decide(null, true, 'لغة - سالم حمد ناصر', '50000003'); raise exception 'FAIL: جالية أخرى'; exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end $$;
select set_config('t.cm', 'لغة - سالم حمد ناصر', false), set_config('t.ph', '50000002', false); select ok(portal_auto_decide(null) like 'مسجّل في كشف%', 'المنسق لا يُعتمد تلقائيًا'); select set_config('t.ph', '50000003', false); select ok(portal_auto_decide(null) like 'مسجّل في كشف%', 'التلقائي يحيل'); select set_config('t.ph', '50000009', false); select ok(portal_auto_decide(null) = 'شيخ', 'المحاضر يبقى محاضرًا');
select ok(has_function_privilege('jl_portal', 'jlm_coord_role(text,text)', 'execute') and not has_function_privilege('authenticated', 'jlm_coord_role(text,text)', 'execute'), 'الصفة لدور البوابة وحده');
\ir down.sql
select ok((select bool_and(f = pg_get_functiondef(case k when 'd' then 'jlm_staff_portal_decide(uuid,boolean,text,text)' else 'portal_auto_decide(uuid)' end::regprocedure)) from before) and to_regclass('private.coord_marks') is null and not exists (select 1 from pg_trigger where tgname in ('permit_coord_guard', 'c_act_comm')), 'التراجع يعيد الأصل');
select 'OK: التصريح لمنسق كتابه، والصفة من الكشف، والتراجع سليم';

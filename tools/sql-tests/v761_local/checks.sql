create or replace function pg_temp.ok(b boolean, m text) returns void language plpgsql as $$ begin if b is not true then raise exception 'FAIL %', m; end if; end $$;
create or replace function pg_temp.err(q text) returns text language plpgsql as $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
-- الاستبدال: المغلق لا يُعتمد، والمفتوح يُعتمد مرة
insert into requests(id, status, data) select ('00000000-0000-4000-8000-00000000010' || n)::uuid, s, '{"kind":"استبدال خطيب","acts":[{"sub":"بديل تجريبي"}]}' from (values (1, 'ملغى'), (2, 'مرفوض'), (3, 'مكتمل'), (4, 'جديد')) x(n, s);
select pg_temp.ok(pg_temp.err(format('select subst_approve(%L)', '00000000-0000-4000-8000-00000000010' || n)) like 'الطلب مُغلق%', 'طلب مغلق اعتُمد ' || n) from generate_series(1, 3) n;
select pg_temp.ok((select count(*) from approvals) = 0, 'المغلق بلا أثر');
select pg_temp.ok(subst_approve('00000000-0000-4000-8000-000000000104') ->> 'status' = 'معتمد', 'المفتوح يُعتمد');
select pg_temp.ok(pg_temp.err($q$select subst_approve('00000000-0000-4000-8000-000000000104')$q$) = 'الطلب معتمد من قبل', 'مرة واحدة');
-- مهلة الإشعارات الثلاثة
insert into portal_accounts(id, comm, name, role) values ('00000000-0000-4000-8000-000000000201', 'جالية أ', 'منسق أ', 'منسق'); insert into portal_push values ('00000000-0000-4000-8000-000000000201');
insert into decisions values ('00000000-0000-4000-8000-000000000301', 'com_m', 'تعميم', 'portal', false);
select portal_notify('جالية أ', 'ع', 'ن'); select private.portal_notify_circular('00000000-0000-4000-8000-000000000301', 'com_m'); select private.portal_permit_push('جالية أ', 'ع', 'ن');
select pg_temp.ok((select count(*) = 3 and min(ms) = 20000 from sent), 'مهلة 20 ث للثلاثة');
select pg_temp.ok((select count(*) filter (where body ? 'link') = 1 and count(*) filter (where body ->> 'mode' = 'circular') = 1 and count(*) filter (where body ->> 'comm' = 'جالية أ') = 2 from sent), 'المحتوى كما هو');
-- الطلب ليس موافقة، والموافقة تبقى موافقة
insert into wqx_raw(doc_id, sha256, payload) select 'n' || i, 's' || i, jsonb_build_object('no', '2612-100' || i, 'subj', 'درس', 'doc_date', '01/12/2026', 'body', b) from (values
  (1, 'بالإشارة إلى الموضوع أعلاه، يرجى التكرم بالموافقة على حجز المسرح'), (2, 'نأمل من سيادتكم التكرم بالموافقة على ترشيح موظفين'), (3, 'نرجو التكرم بموافاتنا بالموافقة على الكتب المذكورة'), (4, 'يرجى الموافقة على الطلب'),
  (5, 'نفيدكم بالموافقة على إقامة الدرس'), (6, 'إشارة إلى كتابكم بشأن التكرم بالموافقة على الدرس، نفيدكم بأنه لا مانع لدينا'), (7, 'يرجى العلم بأنه تم الموافقة على الدرس'), (8, 'إشارة إلى طلبكم التكرم بالموافقة على الدرس، نعتذر عن ذلك')) x(i, b);
insert into watheqa_docs(id, subj, body, approval, dept) values ('n4', 'درس', 'نص سابق', false, 'com_m'), ('n5', 'درس', 'نص سابق', false, 'com_m');
select wqx_process(50) \g /dev/null
select pg_temp.ok((select count(*) from wqx_raw where status = 'done') = 8, 'عولجت الكتب الثمانية');
select pg_temp.ok((select string_agg(id || case when approval then '+' else '-' end, ' ' order by id) from watheqa_docs) = 'n1- n2- n3- n4- n5- n6+ n7+ n8-', 'الموافقة: ' || (select string_agg(id || case when approval then '+' else '-' end, ' ' order by id) from watheqa_docs));
select pg_temp.ok((select string_agg(doc_id, ',') from private.wq_review_hold) = 'n5', 'يُحجز ما صار موافقة فعلًا وحده');
-- القائمة: النتيجة هي نتيجة الفحص الكامل نفسها
insert into watheqa_docs(id, subj, body, dept) values ('r1', 'كتاب', 'إشارة إلى 2611-0001', 'com_m'), ('r2', 'كتاب', 'لا صلة', 'com_m'), ('r3', 'درس', 'x', 'com_w');
select pg_temp.ok((select array_agg(id order by id) from wqx_rows('com_m')) = (select array_agg(id order by id) from watheqa_docs where dept = 'com_m' and wq_is_jaliyat(subj, body)), 'القائمة كما كانت');
-- بيانات السباقات
insert into portal_accounts(comm, name, role) values ('جالية ب', 'منسق ب', 'منسق'); insert into coord_links values ('جالية أ', 'ta'), ('جالية ب', 'tb');
insert into acts values ('a1', 'com_m', '{"comm":"جالية أ","lect":"محاضر"}'); insert into refs values ('docs', '{"list":[{"no":"D1","comm":"العام"}]}'), ('mosques', '{"list":[]}');
insert into requests(id, status, data) values ('00000000-0000-4000-8000-000000000105', 'جديد', '{"kind":"استبدال خطيب","acts":[{}]}');

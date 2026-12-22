create function ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', m; end if; end $$;
-- الربط بالمعرّف: وحيد، وبالمنطقة، وبترتيب الكلمات، وفراغ عند الالتباس
select ok((select string_agg(id||'='||coalesce(mosque_id,'-'),' ' order by id) from khatibs) = 'k1=m2 k2=m3 k3=m4 k4=- k5=m3', 'ربط المساجد');
select ok((select string_agg(coalesce(kh_id,'-'),' ' order by mosque) from sermon_recs) = 'k1 -', 'ربط التسجيلات: ' || (select string_agg(coalesce(kh_id,'-'),' ' order by mosque) from sermon_recs));
-- تعديل المسجد ينتقل إلى النسخ المطابقة وحدها
update refs set data = jsonb_set(data, '{list,2}', '{"id":"m3","name":"النور الكبير","area":"السالمية","gov":"حولي"}') where id = 'mosques';
select ok((select data->>'mosque'||'|'||(data->>'area')||'|'||mosque_id from khatibs where id='k5') = 'النور الكبير|السالمية|m3', 'انتقال اسم المسجد');
select ok((select data->>'mosque'||'|'||(data->>'area') from khatibs where id='k2') = 'مسجد النور|غير', 'ما كتبه الموظف مختلفًا لا يُستبدل');
select ok((select count(*) from link_changes where src='mosques') = 1, 'سجل الانتقال');
-- تسمية الجالية تنتقل إلى كل السجلات ومنها حساب البوابة
update refs set data = jsonb_set(data, '{list,0}', '{"no":1,"name":"جالية ج"}') where id = 'comms';
select ok((select data->>'comm' from acts where id='a1')='جالية ج' and (select data->>'comm' from khatibs where id='k1')='جالية ج' and (select comm from portal_accounts where role='منسق')='جالية ج'
  and (select data->'list'->0->>'comm' from refs where id='coords')='جالية ج' and (select data->'list'->1->>'comm' from refs where id='docs')='جالية ج' and (select comm from coord_links)='جالية ج', 'انتقال تسمية الجالية');
select ok((select comm from portal_accounts where role='شيخ')='جالية ب', 'جالية أخرى لا تتأثر');
-- تسمية تصطدم بقيد فريد: لا تُفقد ولا توقف الحفظ، وتُسجَّل
insert into portal_accounts(comm,civil,name,role,dept) values('جالية د','222222222222','مكرر','شيخ','com_m');
update refs set data = jsonb_set(data, '{list,1}', '{"no":2,"name":"جالية د"}') where id = 'comms';
select ok((select count(*) from link_changes where err is not null and tbl='portal_accounts')=1, 'تعارض التسمية مسجَّل');
-- محافظة النشاط من مسجده
insert into acts values('a2','{"status":"مجدول","mosque":"m1","gov":"","lect":"ب"}','com_m'); select ok((select data->>'gov' from acts where id='a2')='العاصمة','محافظة النشاط');
-- التعارضات: لأهل القسم وحدهم
select set_config('t.uid','00000000-0000-0000-0000-000000000001',false);
select ok((select string_agg(distinct kind, ' ' order by kind) from source_conflicts()) = 'acct_comm acct_dupe coord_phone doc_dupe doc_watheqa kh_mosque permit_over rec_link sermon_dupe', 'أنواع التعارض: ' || (select string_agg(distinct kind, ' ' order by kind) from source_conflicts()));
select ok((select count(*) from radar_items() where kind in ('data_conflict','wqx_review'))=2, 'الرادار');
do $$ begin delete from acts where id='a1'; raise exception 'FAIL: حُذف نشاط له تصريح ساري'; exception when foreign_key_violation then null; end $$;
delete from acts where id='a2'; insert into khatib_swaps values('k5', current_date + 9);
do $$ begin delete from khatibs where id='k5'; raise exception 'FAIL: حُذف مسجد له بديل قادم'; exception when foreign_key_violation then null; end $$;
select set_config('t.uid','00000000-0000-0000-0000-000000000002',false);
select ok((select count(*) from source_conflicts())=0 and (select n from wqx_review_pending())=0, 'عزل القسم الآخر');
select set_config('t.uid','00000000-0000-0000-0000-000000000009',false); select ok((select count(*) from source_conflicts())=0, 'مستخدم غير مسجل');
select set_config('t.uid','',false); select set_config('request.jwt.claims','{"role":"anon"}',false); select ok((select count(*) from source_conflicts())=0, 'طلب ويب بلا هوية');
select set_config('request.jwt.claims','',false); select ok((select count(*) from source_conflicts())>0, 'الخادم يرى الكل');
select ok(not has_function_privilege('anon','source_conflicts()','execute') and not has_function_privilege('authenticated','wqx_review_settle()','execute') and not has_table_privilege('authenticated','watheqa_docs','insert'), 'الصلاحيات');
-- مراجعات وثيقة: يُغلق الصريح ويبقى الملتبس
do $$ begin perform wqx_reconcile(); end $$; select ok((select string_agg(state,' ' order by id) from wqx_review)='void open open open', 'المراجعات');
-- المراقبة: استعادة قديمة، وجداول غير مسجلة، واتصالات فاشلة، ثم الإغلاق
insert into net._http_response select now(), true, null from generate_series(1,3); drop table if exists stray; create table stray(i int);
do $$ begin perform health_check(); end $$;
select ok((select string_agg(key,' ' order by key) from health_events where status='مفتوح')='backup:restore net:failures sources:untracked', 'المراقبة: '||(select string_agg(key||':'||message,' ' order by key) from health_events where status='مفتوح'));
drop table stray; delete from net._http_response; insert into private.backup_heartbeat values('restore_test',true,now()); do $$ begin perform health_check(); end $$; select ok((select count(*) from health_events where status='مفتوح')=0, 'إغلاق التنبيه');
select ok((select amount from sermons where name='قديم')=15, 'الشهر المقفل لا يُمس');

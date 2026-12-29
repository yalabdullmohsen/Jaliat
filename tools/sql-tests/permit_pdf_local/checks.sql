create function ok(b boolean, m text) returns void language plpgsql as $$ begin if b is not true then raise exception 'FAIL: %', m; end if; end $$;
select ok((select string_agg(state,' ' order by id) from wqx_review)='open void void open void void void open open','المراجعات بالدليل: المطابق والبند الأصلي يبقيان'); select ok((select data->>'gov' from acts where id='g1')='حولي' and (select data->>'gov' from acts where id='g2')='الجهراء','المحافظة الفارغة وحدها');
insert into settings values('permit_assets','{"sig":"data:1","stamp":"data:2"}');
insert into acts values('a1','{"type":"درس ديني"}','com_m'),('a2','{"type":"محاضرة دينية"}','com_m');
insert into permits(id,no,act_id,until,dept,data) values('10000000-0000-0000-0000-000000000001','JL-1','a1',current_date+30,'com_m','{"sheikh":"س","batch":"x"}'),('10000000-0000-0000-0000-000000000002','JL-2','a2',current_date+30,'com_m','{"sheikh":"ص"}'),
 ('10000000-0000-0000-0000-000000000003','JL-3','a2',current_date-1,'com_m','{}'),('10000000-0000-0000-0000-000000000004','JL-4','a2',current_date+3,'com_m','{"ext_path":"f.pdf"}');
insert into permits(id,no,act_id,until,dept,data,revoked) values('10000000-0000-0000-0000-000000000005','JL-5','a2',current_date+3,'com_m','{}',true);
select ok((select count(*) from private.permit_pdf_due())=2,'الساري الصادر من النظام وحده'); do $$ begin perform private.permit_pdf_tick(); end $$; select ok((select count(*) from posted where url like '%permit-pdf')=1,'نداء البناء');
create temp table n as select permit_pdf_next(5) j; select ok(jsonb_array_length((select j from n))=2 and (select j->0 ? 'key' and not (j::text like '%batch%') from n),'الحجز');
select ok(jsonb_array_length(permit_pdf_next(5))=0,'المحجوز لا يُحجز ثانية');
select ok((permit_pdf_for('s1','10000000-0000-0000-0000-000000000001')->>'why')='pending','قبل البناء');
select ok(not permit_pdf_done('10000000-0000-0000-0000-000000000001','wrong','com_m/10000000-0000-0000-0000-000000000001/a.pdf','h',1),'مفتاح قديم مرفوض');
select ok(not permit_pdf_done('10000000-0000-0000-0000-000000000001',(select key from permit_files where permit_id::text like '%1'),'com_m/other/a.pdf','h',1),'مسار غريب مرفوض');
select ok(permit_pdf_done('10000000-0000-0000-0000-000000000001',(select key from permit_files where permit_id::text like '%1'),'com_m/10000000-0000-0000-0000-000000000001/a.pdf','h',1),'التأكيد');
select ok((permit_pdf_for('s1','10000000-0000-0000-0000-000000000001')->>'ok')::boolean,'صاحبه'); select ok((permit_pdf_for('s1','10000000-0000-0000-0000-000000000002')->>'why')='denied','غير صاحبه');
-- v825a: صفحة الباركود بالمعرّف والرمز معًا، ولتصريح ساري وحده
do $$ declare c text := (select code from permits where id='10000000-0000-0000-0000-000000000001'); i uuid := '10000000-0000-0000-0000-000000000001'; begin
  if permit_pdf_code(i, lower(c))->>'path' is distinct from 'com_m/10000000-0000-0000-0000-000000000001/a.pdf' then raise exception 'FAIL: الرمز الصحيح %', permit_pdf_code(i, c); end if;
  if permit_pdf_code(i, 'ZZZZZZZZ')->>'why' <> 'denied' or permit_pdf_code(i, null)->>'why' <> 'denied' then raise exception 'FAIL: رمز خطأ'; end if;
  begin update permits set revoked=true where id=i; if permit_pdf_code(i, c)->>'why' <> 'denied' then raise exception 'FAIL: ملغى'; end if; raise exception 'undo'; exception when others then if sqlerrm <> 'undo' then raise; end if; end;
  begin update permits set until=current_date-2 where id=i; if permit_pdf_code(i, c)->>'why' <> 'denied' then raise exception 'FAIL: منتهٍ'; end if; raise exception 'undo'; exception when others then if sqlerrm <> 'undo' then raise; end if; end;
  if has_function_privilege('anon','permit_pdf_code(uuid,text)','execute') or has_function_privilege('authenticated','permit_pdf_code(uuid,text)','execute') then raise exception 'FAIL: صلاحية'; end if; end $$;
do $$ begin perform permit_pdf_for('zz','10000000-0000-0000-0000-000000000001'); raise exception 'FAIL: جلسة منتهية'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end $$;
-- ما لا يظهر على الورقة لا يعيد البناء، والتعديل يعيده وتبقى النسخة السابقة في السجل ولا يُسلَّم القديم
update permits set data=data||'{"coord":{"name":"x"}}' where act_id='a1'; select ok((permit_pdf_for('s1','10000000-0000-0000-0000-000000000001')->>'ok')::boolean,'تغيير لا يظهر');

update permits set data=data||'{"sheikh":"ع"}' where act_id='a1'; select ok((permit_pdf_for('s1','10000000-0000-0000-0000-000000000001')->>'why')='pending','لا يُسلَّم ملف قديم'); do $$ begin perform permit_pdf_next(5); end $$;
select ok((select jsonb_array_length(history)=1 and path is null from permit_files where permit_id::text like '%1'),'النسخة السابقة محفوظة');
-- خمس محاولات ثم تنبيه وتوقف
do $$ begin for i in 1..6 loop update permit_files set lease=now()-interval '1 minute' where permit_id::text like '%2'; perform permit_pdf_next(5); perform permit_pdf_done('10000000-0000-0000-0000-000000000002',(select key from permit_files where permit_id::text like '%2'),null,null,0,'overflow'); end loop; end $$;
select ok((select tries=5 from permit_files where permit_id::text like '%2') and exists(select 1 from health_events where key='permit_pdf'),'المحاولات والتنبيه');
insert into storage.objects values('permits','com_m/10000000-0000-0000-0000-000000000001/a.pdf'),('requests','x'); update permit_files set path='com_m/10000000-0000-0000-0000-000000000001/a.pdf' where permit_id::text like '%1';
set role authenticated; select set_config('t.uid','00000000-0000-0000-0000-000000000001',false); select ok((select count(*) from storage.objects)=1,'موظف القسم'); select set_config('t.uid','00000000-0000-0000-0000-000000000002',false); select ok((select count(*) from storage.objects)=0 and (select count(*) from permit_files)=0,'قسم آخر'); reset role;
select ok(not has_function_privilege('authenticated','permit_pdf_next(int)','execute') and not has_function_privilege('anon','permit_pdf_for(text,uuid)','execute') and not has_table_privilege('authenticated','permit_files','update'),'الصلاحيات');
select ok((permit_verdict('تمت الموافقة، شريطة الالتزام بتعاميم الوزارة والتنسيق مع إمام المسجد')->>'ok')::boolean and (permit_verdict('تمت الموافقة مع ضرورة الالتزام بتعليمات الوزارة والتنسيق مع إمام المسجد')->>'ok')::boolean and not (permit_verdict('تمت الموافقة شريطة والتنسيق مع الإدارة المالية')->>'ok')::boolean,'صيغ الشرط');
create table done(x int);

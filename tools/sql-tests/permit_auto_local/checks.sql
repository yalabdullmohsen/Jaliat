create function ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', m; end if; end $$;
-- حكم النص
select ok(bool_and((permit_verdict(b)->>'ok')::boolean), 'موافقات صريحة: ' || coalesce(string_agg(b || '=' || (permit_verdict(b)->>'why'), ' ; ') filter (where not (permit_verdict(b)->>'ok')::boolean), '')) from unnest(array['تم التجديد', 'تمت الموافقة ولايوجد تعارض', 'نفيدكم بأنه لا مانع من تجديد الدروس بالمساجد المذكورة أدناه بشرط التنسيق مع أئمة المساجد والالتزام بتعاميم الوزارة.' || E'\n1 شيخ | مسجد',
  'لا مانع لديها من تجديد الدروس وفق اللوائح والقوانين المعمول بها لدى الوزارة، وتفضلوا بقبول فائق الاحترام', 'نحيطكم علما بأن الإدارة ليس لديها مانع من إقامة الدروس بشرط التنسيق مع إمام المسجد والالتزام بتعاميم الوزارة']) b;
select ok(not (permit_verdict(b)->>'ok')::boolean, 'يجب أن يُحال: ' || b) from unnest(array['نفيدكم بعدم الموافقة', 'لا مانع من إقامة الدروس عدا مسجد النور', 'ليس لديها مانع ماعدا المسجد السداح', 'لا مانع يوم الاثنين فقط ويوجد تعارض يوم الخميس', 'يرجى تزويدنا بالسيرة الذاتية', 'لا مانع بشرط ألا تزيد المدة على ساعة', 'لا مانع لدينا من طلب تبديل الدرس بدلا من الجالية', 'للعلم', '', 'تمت الموافقة المبدئية لحين استكمال الأوراق']) b;
select ok(permit_verdict('لا مانع شريطة التنسيق مع إمام المسجد والالتزام بتعاميم الوزارة')->>'cond' = 'شريطة التنسيق مع إمام المسجد والالتزام بتعاميم الوزارة', 'نص الشرط');
insert into refs values ('mosques','com_m','{"list":[{"id":"m1","name":"الاختبار الأول","area":"منطقة أولى","gov":"الفروانية"},{"id":"m2","name":"الاختبار الثاني","area":"منطقة ثانية","gov":"الفروانية"}]}'), ('comms','com_m','{"list":[{"no":1,"name":"جالية أ"}]}'),
 ('docs','com_m', jsonb_build_object('list', jsonb_build_array(jsonb_build_object('no','2500-0001','comm','جالية أ','start',(current_date-150)::text,'end',(current_date+20)::text))));
insert into settings values('permit_auto', jsonb_build_object('on',true,'since',now()-interval '1 day','hold',jsonb_build_array('aH'))), ('permit_assets','{"head":"رئيس اختباري"}');
create function L(i text, n text, sj text, rows text) returns void language sql as $$ insert into watheqa_docs(id,no,subj,body,dept,dir,kind,doc_date) values(i,n,sj,'يرجى الموافقة لمدة 6 أشهر وفقاً للجدول الآتي:ماسم الشيخالبرنامجالمسجدالمنطقةالمحافظةاليومالوقت' || rows || 'وتفضلوا بقبول فائق الاحترام','com_m','out','طلب',to_char(current_date,'DD/MM/YYYY')) $$;
create function R(i text, n text, p text, b text, q text default 'none_verified', by_ text default 'thread', sg text default 'موظف في : إدارة مساجد الفروانية') returns void language sql as $$ insert into watheqa_docs(id,no,subj,body,parent,parent_by,dept,dir,kind,doc_date,signer) values(i,n,'رد',b,p,by_,'com_m','in','موافقة',to_char(current_date,'DD/MM/YYYY'),sg); insert into wq_att_queue values(i,q,null) $$;
create function A(i text, l text, m text, d int, t text, doc text, nt text default '') returns void language sql as $$ insert into acts(id,dept,data) values(i,'com_m',jsonb_build_object('n',1,'type','درس ديني','comm','جالية أ','mosque',m,'gov','الفروانية','days',jsonb_build_array(d),'time',t,'lect',l,'title','درس ديني','status','مجدول','doc',doc,'notes',nt)) $$;
-- 1) تجديد كامل بصفين
select A('a1','محاضر أول / محاضر ثان','m1',5,'بعد صلاة المغرب','2500-0001'), A('a2','محاضر ثالث','m2',6,'بعد صلاة الجمعة','2500-0001');
update acts set data = data || '{"days":[5],"time":"بعد صلاة الجمعة"}' where id='a2';
select L('L1','2600-0001','تجديد درس (تجديد 2500-0001)','1محاضر أول / محاضر ثاندرس دينيالاختبار الأولمنطقة أولىالفروانيةالجمعةبعد صلاة المغرب2محاضر ثالثدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالجمعةبعد صلاة الجمعة');
select R('R1','2600-0001-02','L1','تم التجديد');
do $$ begin perform permit_auto_run(); end $$;
select ok((select count(*) from permits where data->'book'->>'no'='2600-0001')=2, 'تجديد كامل: ' || coalesce((select string_agg(act_key||' '||state||' '||reason,' ; ') from permit_auto),''));
select ok((select until from permits where act_id='a1') = (current_date+21 + interval '6 months')::date - 1, 'المدة من اليوم التالي لنهاية السابقة ستة أشهر');
select ok((select extract(dow from (data->>'date')::date)=5 and (data->>'date')::date >= current_date+21 and data->>'head'='رئيس اختباري' and issued_by is null from permits where act_id='a1'), 'أول درس ومعتمِد');
select ok(exists(select 1 from refs, jsonb_array_elements(data->'list') x where id='docs' and x->>'no'='2600-0001'), 'سجل الموافقات');
select ok((select count(*) from sensitive_audit where op='auto_issue')=2, 'التدقيق');
-- 2) تكرار المزامنة ورد ثانٍ لا يصدران شيئًا
do $$ begin perform permit_auto_run(); perform private.permit_auto_reply('R1'); end $$; select R('R1b','2600-0001-03','L1','تمت الموافقة'); do $$ begin perform private.permit_auto_reply('R1b'); end $$;
select ok((select count(*) from permits)=2, 'لا تكرار');
-- 3) طلب بوابة جديد بموافقة مشروطة
insert into requests(id,no,dept,status,data) values('00000000-0000-0000-0000-0000000000aa',7,'com_m','بانتظار الموافقة','{"kind":"جديد","src":"portal","comm":"جالية أ","acts":[{"lect":"  محاضر رابع ","mosRaw":"الاختبار الثاني","mosque":"","days":[1],"time":"بعد صلاة العشاء","type":"درس ديني","title":"عنوان اختباري"}]}');
select L('L2','2600-0002','طلب الموافقة على درس','1محاضر رابعدرس ديني: عنوانالاختبار الثانيمنطقة ثانيةالفروانيةالاثنينبعد صلاة العشاء'); select R('R2','2600-0002-02','L2','لا مانع شريطة التنسيق مع إمام المسجد والالتزام بتعاميم الوزارة');
do $$ begin perform permit_auto_run(); end $$;
select ok((select data->>'note' from permits where data->'book'->>'no'='2600-0002') like 'شروط الموافقة: شريط%', 'شرط في التصريح: ' || coalesce((select state||' '||reason from permit_auto where letter_id='L2'),'-'));
select ok((select status='مكتمل' and jsonb_array_length(data->'permits')=1 from requests) and (select a.data->>'doc'='2600-0002' and a.data->>'mosque'='m2' from acts a join permits p on p.act_id=a.id where p.data->'book'->>'no'='2600-0002'), 'الطلب والنشاط');
select ok((select until from permits where data->'book'->>'no'='2600-0002') = (current_date + interval '6 months')::date - 1, 'مدة الجديد');
-- 4) جزئية: الرد يذكر صفًا واحدًا من صفين
select A('b1','محاضر خامس','m1',0,'بعد صلاة المغرب','2600-0003'), A('b2','محاضر خامس','m1',0,'بعد صلاة العشاء','2600-0003');
select L('L3','2600-0003','طلب دروس','1محاضر خامسدرس دينيالاختبار الأولمنطقة أولىالفروانيةالأحدبعد صلاة المغرب2محاضر خامسدرس دينيالاختبار الأولمنطقة أولىالفروانيةالأحدبعد صلاة العشاء');
select R('R3','2600-0003-02','L3','لا مانع من الدروس الآتية:' || E'\n1 محاضر خامس | الاختبار الأول | منطقة أولى | الأحد | بعد صلاة المغرب'); do $$ begin perform permit_auto_run(); end $$;
select ok((select string_agg(act_key||'='||state,' ' order by act_key) from permit_auto where letter_id='L3')='act:b1=issued act:b2=review', 'جزئية: ' || (select string_agg(act_key||'='||state||':'||reason,' ' order by act_key) from permit_auto where letter_id='L3'));
-- 5) مرفق لم يُفتح: لا يصدر، ويصدر بقرار المخوّل وحده
select A('c1','محاضر سادس','m2',2,'بعد صلاة المغرب','2600-0004'); select L('L4','2600-0004','طلب درس','1محاضر سادسدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالثلاثاءبعد صلاة المغرب'); select R('R4','2600-0004-02','L4','تمت الموافقة','needs_review'); do $$ begin perform permit_auto_run(); end $$;
select ok((select state='review' and (detail->>'can')::boolean from permit_auto where letter_id='L4') and exists(select 1 from notes_sent where title like '%2600-0004%'), 'مرفق غير مفتوح');
select set_config('t.uid','00000000-0000-0000-0000-000000000002',false);
do $$ begin perform permit_auto_decide((select id from permit_auto where letter_id='L4'), true); raise exception 'FAIL: غير المخوّل أصدر'; exception when insufficient_privilege then null; end $$;
select set_config('t.uid','00000000-0000-0000-0000-000000000001',false);
select ok((permit_auto_decide((select id from permit_auto where letter_id='L4'), true)->>'ok')::boolean, 'قرار المخوّل'); select ok((select issued_by is not null from permits where act_id='c1'), 'المصدر مسجل'); select set_config('t.uid','',false);
-- 6) طابور المرفقات لم يكتمل: انتظار ثم يصدر وحده
select A('d1','محاضر سابع','m2',3,'بعد صلاة المغرب','2600-0005'); select L('L5','2600-0005','طلب درس','1محاضر سابعدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالأربعاءبعد صلاة المغرب'); select R('R5','2600-0005-02','L5','تمت الموافقة','unchecked'); do $$ begin perform permit_auto_run(); end $$;
select ok((select state from permit_auto where letter_id='L5')='waiting','انتظار'); update wq_att_queue set state='none_verified' where doc_id='R5'; update permit_auto set updated_at=now()-interval '20 minutes' where letter_id='L5'; do $$ begin perform permit_auto_run(); end $$; select ok((select state from permit_auto where letter_id='L5')='issued','يصدر بعد الاكتمال');
-- 7) موانع: محافظة أخرى، تعارض موعد، نشاط محجوز، تحذير، ربط تقديري، رد رفض آخر، صف بلا نشاط، ناقص
select A('e1','محاضر ثامن','m1',4,'بعد صلاة الفجر','2600-0006'); select L('L6','2600-0006','طلب درس','1محاضر ثامندرس دينيالاختبار الأولمنطقة أولىالفروانيةالخميسبعد صلاة الفجر'); select R('R6','2600-0006-02','L6','تمت الموافقة','none_verified','thread','إدارة مساجد حولي');
select A('e2','محاضر تاسع','m2',3,'بعد صلاة المغرب','2600-0007'); select L('L7','2600-0007','طلب درس','1محاضر تاسعدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالأربعاءبعد صلاة المغرب'); select R('R7','2600-0007-02','L7','تمت الموافقة');
select A('aH','محاضر عاشر','m1',1,'بعد صلاة الفجر','2600-0008'); select L('L8','2600-0008','طلب درس','1محاضر عاشردرس دينيالاختبار الأولمنطقة أولىالفروانيةالاثنينبعد صلاة الفجر'); select R('R8','2600-0008-02','L8','تمت الموافقة');
select A('e3','محاضر حادي','m1',2,'بعد صلاة الفجر','2600-0010','⚠ تأكد'); select L('L10','2600-0010','طلب درس','1محاضر حاديدرس دينيالاختبار الأولمنطقة أولىالفروانيةالثلاثاءبعد صلاة الفجر'); select R('R10','2600-0010-02','L10','تمت الموافقة');
select A('e4','محاضر ثاني عشر','m1',3,'بعد صلاة الفجر','2600-0011'); select L('L11','2600-0011','طلب درس','1محاضر ثاني عشردرس دينيالاختبار الأولمنطقة أولىالفروانيةالأربعاءبعد صلاة الفجر'); select R('R11','2600-0011-02','L11','تمت الموافقة','none_verified','match');
select A('e5','محاضر ثالث عشر','m1',6,'بعد صلاة الفجر','2600-0012'); select L('L12','2600-0012','طلب درس','1محاضر ثالث عشردرس دينيالاختبار الأولمنطقة أولىالفروانيةالسبتبعد صلاة الفجر'); select R('R12','2600-0012-02','L12','تمت الموافقة'); insert into watheqa_docs(id,no,subj,body,parent,parent_by,dept,dir,kind,doc_date) values('R12b','2600-0012-03','رد','نعتذر','L12','thread','com_m','in','رفض',to_char(current_date,'DD/MM/YYYY'));
select L('L13','2600-0013','طلب درس','1شخص غير مسجلدرس دينيالاختبار الأولمنطقة أولىالفروانيةالسبتبعد صلاة العصر'); select R('R13','2600-0013-02','L13','تمت الموافقة');
select A('e6','محاضر رابع عشر','m1',6,'بعد صلاة الظهر','2600-0014'); update acts set data=data||'{"comm":""}' where id='e6'; select L('L14','2600-0014','طلب درس','1محاضر رابع عشردرس دينيالاختبار الأولمنطقة أولىالفروانيةالسبتبعد صلاة الظهر'); select R('R14','2600-0014-02','L14','تمت الموافقة');
do $$ begin perform permit_auto_run(); end $$;
select ok((select count(*) from permit_auto where letter_id in ('L6','L7','L8','L10','L11','L12','L13','L14') and state='review')=8, 'الموانع: ' || (select string_agg(letter_id||'='||state||':'||reason,' ; ' order by letter_id) from permit_auto where letter_id in ('L6','L7','L8','L10','L11','L12','L13','L14')));
-- الناقص يكتمل فيصدر وحده
update acts set data=data||'{"comm":"جالية أ"}' where id='e6'; update permit_auto set updated_at=now()-interval '20 minutes' where letter_id='L14'; do $$ begin perform permit_auto_run(); end $$; select ok((select state from permit_auto where letter_id='L14')='issued','بعد إكمال النقص');
-- كتب قديمة ومفتاح الإيقاف والعزل
select L('L15','2600-0015','طلب درس','1محاضر أولدرس'); insert into watheqa_docs(id,no,subj,body,parent,parent_by,dept,dir,kind,doc_date) values('R15','2600-0015-02','رد','تمت الموافقة','L15','thread','com_m','in','موافقة','01/01/2026'); do $$ begin perform permit_auto_run(); end $$; select ok(not exists(select 1 from permit_auto where letter_id='L15'),'موافقة قديمة لا تُعالج');
update settings set value=value||'{"on":false}' where key='permit_auto'; select ok(permit_auto_run()->>'off'='true','الإيقاف');
select ok(not has_function_privilege('authenticated','permit_auto_run()','execute') and not has_function_privilege('anon','permit_auto_decide(bigint,boolean)','execute') and not has_table_privilege('authenticated','permit_auto','update'),'الصلاحيات');
select ok((select count(*) from health_events)=0, 'أعطال: ' || coalesce((select string_agg(message,';') from health_events),''));
select A('z9','محاضر أخير','m2',4,'بعد صلاة العصر','2600-0009'); select L('L9','2600-0009','طلب درس','1محاضر أخيردرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالخميسبعد صلاة العصر'); create table done(x int); insert into done values(1);

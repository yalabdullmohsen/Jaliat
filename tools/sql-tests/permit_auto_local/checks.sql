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
select A('k1','محاضر النون','m1',0,'بعد صلاة العصر','2600-0030'); select L('L30','2600-0030','طلب درس','1محاضر النوندرس دينيالاختبار الأولمنطقة أولىالفروانيةالأحدبعد صلاة العصر'); update watheqa_docs set body = 'وذلك من ' || to_char(current_date+20,'DD/MM/YYYY') || ' م إلى ' || to_char((current_date+20+interval '6 months')::date-1,'DD/MM/YYYY') || ' م ' || body where id='L30';
select R('R30','2600-0030-02','L30','لا مانع من إقامة الدرس لمدة (6) أشهر فقط من تاريخ: ' || to_char(current_date,'DD/MM/YYYY') || 'م'); do $$ begin perform permit_auto_run(); end $$;
select ok((select until = (current_date + interval '6 months')::date - 1 and data->'book'->>'to' = until::text and data->>'dur' like '%' || to_char(until,'DD/MM/YYYY') from permits where act_id='k1'),'مدة الجهة الأقصر هي مدة التصريح: '||coalesce((select state||reason from permit_auto where letter_id='L30'),'')||coalesce((select until::text from permits where act_id='k1'),'-'));
-- محاضرة ليوم واحد، والرد يذكر مسجدها بترتيب آخر
select set_config('x.d', to_char(current_date+15,'FMDD/FMMM/YYYY'), false), set_config('x.n', (array['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'])[extract(dow from current_date+15)::int+1], false);
update refs set data = jsonb_set(data,'{list}',data->'list'||'[{"id":"m9","name":"هدى ونورة فهد التجربة","area":"منطقة أولى","gov":"الفروانية"}]') where id='mosques';
select A('v1','محاضر الواو','m9',extract(dow from current_date+15)::int,'5:30 مساءً بعد صلاة المغرب','2600-0033'); update acts set data=data||'{"type":"محاضرة"}' where id='v1';
insert into watheqa_docs(id,no,subj,body,dept,dir,kind,doc_date) values('L33','2600-0033','طلب إقامة محاضرة','وذلك يوم '||current_setting('x.n')||' الموافق '||current_setting('x.d')||'، وفقاً للجدول الآتي:ماسم الشيخالبرنامجالمسجدالمنطقةالمحافظةاليومالوقت1محاضر الواومحاضرة عامةهدى ونورة فهد التجربةمنطقة أولىالفروانية'||current_setting('x.n')||' فقط '||current_setting('x.d')||'5:30 مساءً بعد صلاة المغرب وتفضلوا بقبول','com_m','out','طلب',to_char(current_date,'DD/MM/YYYY'));
select R('R33','2600-0033-03','L33','لا مانع من إقامة الدرس المذكور في مسجد نورة وهدى التجربة مع ضرورة الأخذ بميثاق وآداب المسجد'); do $$ begin perform permit_auto_run(); end $$;
select ok((select until=current_date+15 and data->>'rep'='once' and data->>'date'=until::text and data->>'time' like 'مرة واحدة%' and data->>'dur'='يوم المحاضرة فقط' from permits where act_id='v1'),'محاضرة يوم واحد: '||coalesce((select state||reason from permit_auto where letter_id='L33'),'-')||coalesce((select data::text from permits where act_id='v1'),''));
-- صف بلا نشاط ثم عُرف نشاطه: سجل واحد للصف لا اثنان، وتصريح واحد. ونص الصف مقروء
select L('L31','2600-0031','طلب درس','1محاضر السيندرس دينيالاختبار الأولمنطقة أولىالفروانيةالثلاثاءبعد صلاة العصر2محاضر الشيندرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالأحدبعد صلاة الظهر'); select R('R31','2600-0031-02','L31','تمت الموافقة'); do $$ begin perform permit_auto_run(); end $$;
select ok((select detail->>'lbl' from permit_auto where letter_id='L31' and act_key='row:1')='محاضر السين · درس ديني · الاختبار الأول، منطقة أولى، الفروانية · الثلاثاء بعد صلاة العصر','نص الصف: '||(select detail->>'lbl' from permit_auto where letter_id='L31' and act_key='row:1'));
select A('n1','محاضر السين','m1',2,'بعد صلاة العصر','2600-0031'), A('n2','محاضر الشين','m2',0,'بعد صلاة الظهر','2600-0031','⚠ تأكد'); update permit_auto set updated_at=now()-interval '20 minutes' where letter_id='L31'; do $$ begin perform permit_auto_run(); end $$;
select ok((select string_agg(act_key||'='||state,' ' order by act_key) from permit_auto where letter_id='L31')='act:n1=issued act:n2=review','سجل واحد لكل صف: '||(select string_agg(act_key||'='||state,' ' order by act_key) from permit_auto where letter_id='L31'));
do $$ begin insert into permits(act_id,dept,until,data) select act_id,dept,until,data from permits where act_id='n1'; raise exception 'FAIL: تصريح مكرر'; exception when unique_violation then null; end $$;
-- كتاب بثلاثة دروس استُثني توقيت أحدها: يصدر الاثنان، والمستثنى يحمل سببه ودليله والمطلوب، ولا يصدر له يدويًا من الموافقة نفسها
select A('g1','محاضر الغين','m1',5,'بعد صلاة العصر','2600-0020'), A('g2','محاضر الفاء','m2',6,'بعد صلاة العشاء','2600-0020'), A('g3','محاضر القاف','m2',5,'بعد صلاة الظهر','2600-0020');
select L('L20','2600-0020','طلب دروس','1محاضر الغيندرس دينيالاختبار الأولمنطقة أولىالفروانيةالجمعةبعد صلاة العصر2محاضر الفاءدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالسبتبعد صلاة العشاء3محاضر القافدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالجمعةبعد صلاة الظهر');
select R('R20','2600-0020-02','L20','فنحيطكم علما بأنه لا مانع لديها من تجديد التصريح وفق اللوائح وميثاق المسجد مع ضرورة التنسيق مع إمام المسجد مع العلم بعدم الموافقة على توقيت درس يوم السبت القائم بعد العشاء لمخالفة التعميم.م اسم الشيخالبرنامجالمسجدالمنطقةالمحافظةاليومالوقت1محاضر الغيندرس دينيالاختبار الأولمنطقة أولىالفروانيةالجمعةبعد صلاة العصر2محاضر الفاءدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالسبتبعد صلاة العشاء3محاضر القافدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالجمعةبعد صلاة الظهروتفضلوا بقبول فائق الاحترام','none_verified','wqx_thread');
do $$ begin perform permit_auto_run(); end $$;
select ok((select string_agg(act_key||'='||state,' ' order by act_key) from permit_auto where letter_id='L20')='act:g1=issued act:g2=excluded act:g3=issued','استثناء واحد: ' || (select string_agg(act_key||'='||state||':'||reason,' ; ' order by act_key) from permit_auto where letter_id='L20'));
select ok((select reason like '%توقيت%لمخالفة التعميم%' and detail->>'dec'='time' and detail->>'ev' like '%السبت%' and detail->>'todo' like 'اتفق%' from permit_auto where act_key='act:g2'),'سبب ودليل ومطلوب');
select ok((select data->>'note' like 'شروط الموافقة: وفق اللوائح%إمام المسجد' and data->>'note' not like '%السبت%' from permits where act_id='g1'),'الشرط بلا الاستثناء');
select ok((select count(*) from notes_sent where title like 'درس مستثنى%2600-0020 (صدر تصريح 2 من 3)' and body like '%اتفق مع المنسق%')=1,'إشعار المستثنى مرة');
do $$ begin insert into permits(act_id,dept,until,data) values('g2','com_m',current_date+100,'{"book":{"no":"2600-0020"}}'); raise exception 'FAIL: صدر للمستثنى يدويًا'; exception when sqlstate '22023' then null; end $$;
-- رد لاحق عام لا يلغي الاستثناء آليًا، ولا يكرر الصادر
select R('R21','2600-0020-03','L20','تمت الموافقة'); do $$ begin perform permit_auto_run(); end $$;
select ok((select state='review' and reason like 'رد آخر%' from permit_auto where act_key='act:g2') and (select count(*) from permits where data->'book'->>'no'='2600-0020')=2,'رد لاحق: '||(select state||' '||reason from permit_auto where act_key='act:g2'));
-- مرفق الرد يحمل استثناء: صفه وحده يعود للقراءة
select A('h1','محاضر الكاف','m1',0,'بعد صلاة الفجر','2600-0022'), A('h2','محاضر اللام','m2',0,'بعد صلاة الفجر','2600-0022'); select L('L22','2600-0022','طلب دروس','1محاضر الكافدرس دينيالاختبار الأولمنطقة أولىالفروانيةالأحدبعد صلاة الفجر2محاضر اللامدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالأحدبعد صلاة الفجر');
select R('R22','2600-0022-02','L22','لا مانع من إقامة الدروس وفق المرفق','complete'); update watheqa_docs set att_meta='[{"path":"x"}]', att_text='كشف الدروس ما عدا مسجد الاختبار الثاني' where id='R22'; do $$ begin perform permit_auto_run(); end $$;
select ok((select string_agg(act_key||'='||state,' ' order by act_key) from permit_auto where letter_id='L22')='act:h1=issued act:h2=review','مرفق: '||(select string_agg(act_key||'='||state||':'||reason,' ; ' order by act_key) from permit_auto where letter_id='L22'));
update settings set value=value||'{"on":false}' where key='permit_auto'; select ok(permit_auto_run()->>'off'='true','الإيقاف');
select ok(not has_function_privilege('authenticated','permit_auto_run()','execute') and not has_function_privilege('anon','permit_auto_decide(bigint,boolean)','execute') and not has_table_privilege('authenticated','permit_auto','update'),'الصلاحيات');
select ok((select count(*) from health_events)=0, 'أعطال: ' || coalesce((select string_agg(message,';') from health_events),''));
select A('z9','محاضر أخير','m2',4,'بعد صلاة العصر','2600-0009'); select L('L9','2600-0009','طلب درس','1محاضر أخيردرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالخميسبعد صلاة العصر');
\ir phrases.sql
select ok(count(*) filter (where e is distinct from g)=0, count(*)||' صياغة، المخالف: '||coalesce(string_agg(e||'≠'||coalesce(g,'')||' '||b,E'\n') filter (where e is distinct from g),'')) from ph_v;
select ok(wq_scope('لا مانع عدا مسجد النور')='جزئية' and wq_scope('نعتذر عن الدرس يوم السبت') is null and wq_scope('لا مانع من الدروس ونعتذر عن الإطالة') is null,'النطاق');
-- التسليم: تصاريح الكتاب إشعار بوابة واحد يفتح «التصاريح»، وما له تصريح لا يُسأل عنه ولو كان عليه تنبيه، وغير المكتمل لرئيس القسم
delete from pushes; insert into portal_accounts(id,comm,name,phone,role,active,dept) values('00000000-0000-0000-0000-0000000000aa',(select data->>'comm' from acts where id='g1'),'منسق','1','منسق',true,'com_m') on conflict do nothing; insert into portal_push values((select id from portal_accounts where comm=(select data->>'comm' from acts where id='g1') and active limit 1),'e');
select A('dl1','محاضر الواو','m1',1,'بعد صلاة الظهر','2600-0040'), A('dl2','محاضر الهاء','m2',1,'بعد صلاة الظهر','2600-0040'), A('dl3','محاضر الياء','m1',3,'بعد صلاة الظهر','2600-0040','⚠ تأكد');
insert into permits(act_id,dept,until,data) values('dl3','com_m',current_date+100,'{"book":{"no":"2600-0040"}}'); delete from pushes;
select L('L40','2600-0040','طلب دروس','1محاضر الواودرس دينيالاختبار الأولمنطقة أولىالفروانيةالاثنينبعد صلاة الظهر2محاضر الهاءدرس دينيالاختبار الثانيمنطقة ثانيةالفروانيةالاثنينبعد صلاة الظهر3محاضر الياءدرس دينيالاختبار الأولمنطقة أولىالفروانيةالأربعاءبعد صلاة الظهر');
update settings set value=value||'{"on":true}' where key='permit_auto'; select R('R40','2600-0040-02','L40','لا مانع من إقامة الدروس'); do $$ begin perform permit_auto_run(); end $$;
select ok((select string_agg(act_key||'='||state,' ' order by act_key) from permit_auto where letter_id='L40')='act:dl1=issued act:dl2=issued act:dl3=skipped','تسليم: '||(select string_agg(act_key||'='||state||':'||reason,' ; ' order by act_key) from permit_auto where letter_id='L40'));
select ok((select count(*) from pushes)=1 and (select b->>'link'='portal.html#permits' and b->>'body' like 'عددها 2%' from pushes),'إشعار البوابة: '||coalesce((select string_agg(b::text,' ; ') from pushes),'لا شيء'));
select ok((select array_agg(x)='{00000000-0000-0000-0000-000000000001}' from permit_notify_recipients() x),'المستلم رئيس القسم');
-- الطلب يكتمل بصدور تصريحه يدويًا، ولا يكتمل بتشابه ناقص ولا عند تعدد الطلبات، ولا قبل صدور كل أنشطته
create function RQ(n int, c text, acts jsonb, st text default 'بانتظار الموافقة') returns void language sql as $$ insert into requests(id,no,dept,status,data,created_at) values(gen_random_uuid(),n,'com_m',st,jsonb_build_object('kind','جديد','src','portal','comm',c,'acts',acts),now()-interval '1 day') $$;
create function PM(c text, s text, m text, d int, t text) returns void language sql as $$ insert into permits(act_id,dept,until,data,issued_at) values('z'||md5(random()::text),'com_m',current_date+100,jsonb_build_object('comm',c,'sheikh',s,'mosque','مسجد '||m||'، منطقة، محافظة','days',jsonb_build_array(d),'time_mode',t),now()) $$;
create function RS(n int) returns text language sql as $$ select status||'/'||coalesce(jsonb_array_length(data->'permits'),0) from requests where no=n $$;
select RQ(101,'ج1','[{"lect":" شيخ  أول","mosRaw":"الاختبار الأول","days":[5],"time":"بعد صلاة الفجر"}]'), RQ(102,'ج1','[{"lect":"شيخ أول","mosRaw":"الاختبار الأول","days":[4],"time":"بعد صلاة الفجر"}]'),
  RQ(103,'ج2','[{"lect":"شيخ ثان","mosRaw":"مسجد الاختبار الثاني","days":[1],"time":"بعد صلاة الظهر"},{"lect":"شيخ ثان","mosRaw":"الاختبار الثاني","days":[2],"time":"بعد صلاة الظهر"}]'),
  RQ(104,'ج3','[{"lect":"شيخ ثالث","mosRaw":"الاختبار الأول","days":[1],"time":"بعد صلاة الظهر"}]'), RQ(105,'ج3','[{"lect":"شيخ ثالث","mosRaw":"الاختبار الأول","days":[1],"time":"بعد صلاة الظهر"}]'), RQ(106,'ج4','[{"lect":"شيخ رابع","mosRaw":"الاختبار الأول","days":[1],"time":"بعد صلاة الظهر"}]','مرفوض');
select PM('ج1','شيخ أول','الاختبار الأول',5,'بعد صلاة الفجر'), PM('ج2','شيخ ثان','الاختبار الثاني',1,'بعد صلاة الظهر'), PM('ج3','شيخ ثالث','الاختبار الأول',1,'بعد صلاة الظهر'), PM('ج4','شيخ رابع','الاختبار الأول',1,'بعد صلاة الظهر'), PM('ج9','شيخ أول','الاختبار الأول',4,'بعد صلاة الفجر');
select ok(RS(101)='مكتمل/1' and RS(102)='بانتظار الموافقة/0','إغلاق الطلب: '||RS(101)||' '||RS(102));
select PM('ج2','شيخ ثان','الاختبار الثاني',1,'بعد صلاة الظهر'); select ok(RS(103)='بانتظار الموافقة/2','لا يكتمل بتصريحين لنشاط واحد: '||RS(103));
select PM('ج2','شيخ ثان','الاختبار الثاني',2,'بعد صلاة الظهر'); select ok(RS(103)='مكتمل/3','اكتمل بكل أنشطته: '||RS(103));
select ok(RS(104)='بانتظار الموافقة/0' and RS(105)='بانتظار الموافقة/0' and RS(106)='مرفوض/0','المتعدد والمرفوض للموظف');
\ir full.sql
\ir match.sql
\ir notes.sql
\ir letters.sql
\ir kin.sql
create table done(x int); insert into done values(1);

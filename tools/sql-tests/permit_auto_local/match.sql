-- v750: ما كان يتعثر من التصاريح التلقائية. تصريح صدر يدويًا باسم آخر، ومواعيد شهرية وساعات وتواريخ، والملغى، والتجديد، والتعارض
create function RUN() returns void language plpgsql as $$ begin perform permit_auto_run(); end $$;
create function ST(l text) returns text language sql as $$ select string_agg(state||':'||reason,' ; ' order by (detail->>'row')::int) from permit_auto where letter_id=l $$;
-- ساعات الدرس لا تُقرأ أرقام صفوف: «من 8 إلى 11 صباحاً» والصف الحادي عشر بعدها
select ok(private.pa_row_raw('اليومالوقت10فلان الأولدرس دينيالمثالالجمعةمن 8 إلى 11 صباحاً11فلان الثانيدرس دينيالمثالالجمعةبعد صلاة العصروتفضلوا',11) like 'فلان الثاني%العصر' and private.pa_row_raw('اليومالوقت10فلان الأولدرس دينيالمثالالجمعةمن 8 إلى 11 صباحاً11فلان الثانيدرس ديني',10) like 'فلان الأول%صباحاً','قراءة الصفوف بالساعات');
select ok(private.pa_dates('الاثنين 30 نوفمبر 2026 والجمعة 4/12/2026 و٢٠٢٦/١٢/١٨')='{2026-11-30,2026-12-04,2026-12-18}','التواريخ المكتوبة');
-- صدر يدويًا باسم مسجد وصيغة وقت أخرى: لا يصدر ثان
select A('mq1','حامد المثال اليدوي','m2',5,'بعد صلاة العصر','2600-0070-02'); insert into permits(act_id,dept,until,data) values('mq1','com_m',current_date+170,'{"sheikh":"حامد المثال اليدوي","mosque":"مسجد البعيد (قطعة 4)، منطقة ثانية","days":[0,6],"time":"كل سبت وأحد، بعد صلاة المغرب"}');
select L('L70','2600-0070','طلب إقامة دروس','1حامد المثال اليدويدرس دينيالمثال البعيدمنطقة ثانيةالفروانيةالسبت والأحدبعد صلاة المغرب'); select R('R70','2600-0070-02','L70','لا مانع لدينا من إقامة النشاط المذكور'), RUN();
select ok(ST('L70')='skipped:له تصريح ساري: '||(select no from permits where act_id='mq1'),'صدر يدويًا: '||ST('L70'));
-- تصريح الموافقة السابقة ينتهي قريبًا: لا يمنع التجديد
select A('mq2','راكان المثال المجدد','m20',1,'بعد صلاة الظهر','2500-0790'); insert into permits(act_id,dept,until,data) values('mq2','com_m',current_date+15,'{"sheikh":"راكان المثال المجدد","mosque":"مسجد التجربة الكبير، منطقة أولى","days":[1],"time":"كل اثنين، بعد صلاة الظهر"}');
select L('L71','2600-0071','تجديد درس (تجديد 2500-0790)','1راكان المثال المجدددرس دينيالتجربة الكبيرمنطقة أولىالفروانيةالاثنينبعد صلاة الظهر'); select R('R71','2600-0071-02','L71','تم التجديد'), RUN();
select ok(ST('L71')='issued:' and (select count(*) from permits where act_id='mq2')=2,'التجديد لا يمنعه تصريح ينتهي: '||ST('L71'));
-- ألغى موظف تصريح الكتاب نفسه: لا يعيده النظام
select A('mq3','شاكر المثال الملغى','m1',2,'بعد صلاة الفجر','2600-0072'); insert into permits(act_id,dept,until,revoked,data) values('mq3','com_m',current_date+170,true,'{"book":{"no":"2600-0072"},"sheikh":"شاكر المثال الملغى","mosque":"مسجد الاختبار الأول، منطقة أولى","days":[2],"time":"كل ثلاثاء، بعد صلاة الفجر"}'); update acts set data=data||'{"status":"ملغى"}' where id='mq3';
select L('L72','2600-0072','طلب درس','1شاكر المثال الملغىدرس دينيالاختبار الأولمنطقة أولىالفروانيةالثلاثاءبعد صلاة الفجر'); update watheqa_docs set actions='هاتف 55500001' where id='L72'; select R('R72','2600-0072-02','L72','تمت الموافقة'), RUN();
select ok(ST('L72') like 'skipped:ألغى موظف تصريحه%','الملغى لا يعود: '||ST('L72'));
-- درس جديد شهري، وبالساعات، ومحاضرة ليوم واحد، وتاريخ مضى. كلها من صفها
select L('L73','2600-0073','طلب إقامة دروس','1نادر المثال الشهريدرس دينيالمثال البعيدمنطقة ثانيةالفروانيةآخر خميس من كل شهربعد صلاة العشاء2بدر المثال الصباحيدرس دينيالتجربة الكبيرمنطقة أولىالفروانيةالخميسمن 8 إلى 11 صباحاً3جابر المثال الواحدمحاضرة دينيةالتجربة الكبيرمنطقة أولىالفروانيةالخميس '||to_char(current_date+(4-extract(dow from current_date)::int+7)%7+14,'DD/MM/YYYY')||'بعد صلاة المغرب4سعود المثال الماضيمحاضرة دينيةالتجربة الكبيرمنطقة أولىالفروانيةالأحد 6 ديسمبر 2020بعد صلاة المغرب');
update watheqa_docs set actions='هاتف 55500001' where id='L73'; select R('R73','2600-0073-02','L73',E'ليس لديها مانع من إقامة الدروس التالية:\nومع ضرورة مراعاة الآتي :1- المحافظة على نظافة المسجد.'), RUN();
select ok((select string_agg(state,',' order by (detail->>'row')::int) from permit_auto where letter_id='L73')='issued,issued,issued,skipped','مواعيد مختلفة: '||ST('L73'));
select ok((select a.data->>'rep'='last' and a.data->'days'='[4]' from permit_auto x join acts a on a.id=x.act_id where letter_id='L73' and detail->>'row'='1'),'الشهري');
select ok((select a.data->>'time'='من 8:00 ص إلى 11:00 ص' from permit_auto x join acts a on a.id=x.act_id where letter_id='L73' and detail->>'row'='2'),'الساعات');
select ok((select p.until=(p.data->>'date')::date and p.until>current_date from permit_auto x join permits p on p.id=x.permit_id where letter_id='L73' and detail->>'row'='3'),'يوم واحد: '||(select p.until||' '||p.data::text from permit_auto x join permits p on p.id=x.permit_id where letter_id='L73' and detail->>'row'='3'));
-- المسجد والوقت لمحاضر آخر: سبب واحد واضح، ولا تصريح
select L('L74','2600-0074','طلب درس','1ثامر المثال المتعارضدرس دينيالتجربة الكبيرمنطقة أولىالفروانيةالخميسمن 8 إلى 11 صباحاً'); update watheqa_docs set actions='هاتف 55500001' where id='L74'; select R('R74','2600-0074-02','L74','تمت الموافقة'), RUN();
select ok(ST('L74') like 'review:تعارض: النشاط%بدر المثال الصباحي%','التعارض: '||ST('L74'));
-- المستثنى يُعرف بكلمة فريدة من اسم مسجده، ومع ذكر يوم يبقى للقراءة
select ok((select permit_read(b,'[{"n":1,"lect":"أ ب","mosque":"العباس (السداح)","seg":"العباسالسداح","days":[5]},{"n":2,"lect":"ج د","mosque":"النور","seg":"النورمحمد","days":[5]}]')->'rows'->'1'->>'d' from (values('لا مانع من إقامة الدروس ما عدا الدرس المقام في مسجد ( محمد جاسم السداح ) فإنه يتعارض مع نشاط آخر')) z(b))='no','المستثنى بكلمة');
-- زر المزامنة: للمخوّل وحده
do $$ begin perform set_config('t.uid','00000000-0000-0000-0000-000000000009',false); perform permit_sync_now(); raise exception 'FAIL: مزامنة بلا صلاحية'; exception when insufficient_privilege then null; end $$;
do $$ begin perform set_config('t.uid','00000000-0000-0000-0000-000000000001',false); end $$;
select ok((permit_sync_now()->>'left')::int >= 1 and not has_function_privilege('anon','permit_sync_now()','execute') and not has_function_privilege('authenticated','private.pa_row_read(text,text,text,text,text)','execute'),'المزامنة'); do $$ begin perform set_config('t.uid','',false); end $$;
select ok((select count(*) from health_events)=0, 'أعطال v750: ' || coalesce((select string_agg(message,';') from health_events),''));

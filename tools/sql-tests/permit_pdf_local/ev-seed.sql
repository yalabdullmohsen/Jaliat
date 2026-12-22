delete from mosques_n; delete from wqx_review; insert into mosques_n(dept,id,name,gov) values('com_m','e1','مسجد الاختبار الأول','حولي'),('com_m','e2','مسجد الاختبار الثاني','حولي');
insert into watheqa_docs(id,no,body,dept,dir) values('P1','1','طلب مسجد الاختبار الأول','com_m','out'),('P2','2','طلب مسجد الاختبار الثاني','com_m','out'),('P3','3','طلب بلا مسجد','com_m','out'),('C1','4','الموافقة على مسجد الاختبار الأول','com_m','in');
insert into wqx_review(kind,doc_id,ref,dept) values('link','C1','P1','com_m'),('link','C1','P2','com_m'),('link','C1','P3','com_m'),('legacy_match','C1','P3','com_m');
insert into acts values('g1','{"status":"مجدول","mosque":"e1","gov":""}','com_m'),('g2','{"status":"مجدول","mosque":"e1","gov":"الجهراء"}','com_m');

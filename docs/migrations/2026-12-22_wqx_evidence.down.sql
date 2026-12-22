-- تراجع: يعيد فتح ما استُبعد بالدليل. دالة wqx_review_settle تعود من 2026-12-22_single_source.sql (القسم ٨).
update public.wqx_review set state = 'open', decided_at = null, note = null where state = 'void' and (note like 'مستبعد: مسجد الرد%' or note like 'مكرر: الاقتراح نفسه%' or note like 'محسوم: كتاب وارد%' or note like 'محسوم: موافقة صريحة%' or note like 'محسوم: اعتذار صريح%');

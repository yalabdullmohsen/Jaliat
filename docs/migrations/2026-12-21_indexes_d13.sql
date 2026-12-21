-- طُبّق على الإنتاج 22/12/2026 باسم: d13_index_and_d17_guard
-- D-13: الفهرس الوحيد المثبت بالقياس (تحذير unindexed_foreign_keys من get_advisors، 21/12/2026).
-- المفتاح الأجنبي private.sermon_ref_review.ref_id → private.sermon_ref_version(id) بلا فهرس يغطيه.
-- الجدول فارغ حاليًا (0 صف) فالأثر وقت الإنشاء معدوم. لا فهارس أخرى: باقي الجداول صغيرة (≤ 906 صفًا) والمخطِّط يفضّل المسح التسلسلي.
-- لا حذف لأي فهرس.
create index if not exists sermon_ref_review_ref_id_idx on private.sermon_ref_review (ref_id);

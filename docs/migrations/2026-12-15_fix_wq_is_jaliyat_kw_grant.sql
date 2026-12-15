-- طُبّق على injaz-jaliyat-LIVE في 15/12/2026 باسم fix_wq_is_jaliyat_kw_grant_2026_12_15
-- العطل: ترحيل wq_subletters_related_fix (14/12 1:52 م) جعل wq_is_jaliyat (بصلاحية المستدعي، وفي سياسة قراءة watheqa_docs) تستدعي wq_is_jaliyat_kw
--   بلا منح تنفيذ للموظفين، فرُفضت قراءة كتب وثيقة (148 طلب 403) ورفع المرفقات (upload_400) حتى 15/12.
-- التحقق: محرر القسم قبل: permission denied؛ بعد: 482 كتابًا ذا صلة من 717، ورفع المرفق مسموح.
-- الدالة نصية صرفة (IMMUTABLE، لا تقرأ جدولًا). لا يُمنح anon.
grant execute on function public.wq_is_jaliyat_kw(text, text) to authenticated, jl_portal;

-- التراجع: revoke execute on function public.wq_is_jaliyat_kw(text, text) from authenticated, jl_portal;

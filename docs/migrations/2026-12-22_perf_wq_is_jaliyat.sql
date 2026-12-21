-- طُبّق على الإنتاج 22/12/2026 باسم perf_wq_is_jaliyat_plan_cache (مع تحقق تكافؤ على كل الكتب قبل الاعتماد وثبات الصلاحيات).
-- الشرط لم يتغير: wq_is_jaliyat يبقى المصدر الوحيد لمرشّح الصلة. التغيير في اللغة فقط لتُحفظ الخطة بين الصفوف: 740 كتابًا من 130 إلى 69 م.ث.
create or replace function public.wq_is_jaliyat(p_subj text, p_body text) returns boolean language plpgsql stable set search_path to 'public' as $f$
begin  -- plpgsql لتُحفظ الخطة بين الصفوف (نصف الزمن)؛ الشرط نفسه: كلمات الصلة، أو رقم كتاب معروف
  if public.wq_is_jaliyat_kw(p_subj, p_body) then return true; end if;
  return public.wq_refs_known(coalesce(p_subj,'')||' '||coalesce(p_body,''));
end $f$;

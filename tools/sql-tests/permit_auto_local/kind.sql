-- نسخة الإنتاج من wq_kind_of قبل v712c (بنية لا بيانات)
CREATE OR REPLACE FUNCTION public.wq_kind_of(p_dir text, p_no text, p_subj text, p_body text, p_to_whom text, p_approval boolean, p_parent_dir text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
  select case
    when p_dir = 'internal' then 'داخلي'
    when p_dir = 'out' then case
        -- عنوان الكتاب في وثيقة «طلب …» = طلب صادر منّا (يشمل الطلبات الإدارية لا الجاليات وحدها)
        when coalesce(p_subj, '') ~ '^\s*طلب' then 'طلب'
        -- طلب في موضوع الجاليات/التصاريح، ما لم يكن إشعارًا أو ردًّا منّا بلا فعل طلب
        when (coalesce(p_to_whom, '') ~ 'مساجد|المسجد الكبير|الإسناد'
              or coalesce(p_subj, '') ~ 'تصريح|درس|دروس|خطب|حلق|دورة|حجز|محاضر|جالي')
             and (coalesce(p_body, '') !~ 'ورداً على|وردا على|نحيطكم علم|نفيدكم علم|نحيطكم بأن|نفيدكم بأن|بناءً على موافقت|بناء على موافقت|تم اعتماد|نرفق لكم نسخة|مرفق طيه نسخة'
                  or coalesce(p_body, '') ~ 'يرجى التكرم|نأمل التكرم|نرجو التكرم|يرجى الموافقة|نأمل الموافقة|نرجو الموافقة|نرجو إصدار|نأمل إصدار|نطلب|نأمل اعتماد|نرجو اعتماد|يرجى اعتماد|نأمل التفضل|نرجو التفضل|يرجى موافاتنا|نأمل موافاتنا|نرجو موافاتنا|التكرم بالموافقة|التكرم بإصدار|التكرم بحجز')
             then 'طلب'
        else 'صادر' end
    when p_dir = 'in' then case
        when coalesce(p_approval, false) then 'موافقة'
        when coalesce(p_body, '') ~ 'عدم الموافق|عدم موافق|لم يتم الموافق|نعتذر|يتعذر|تعذّر|تعذر|نأسف|لا نوافق|غير موافق|عدم إمكان|عدم امكان|لا يمكن|رفض' then 'رفض'
        -- ردّ على كتابنا: ربط موثوق (الكتاب الأب صادر منّا) أو رقم فرعي -0X أو تصريح نصّي بالإحالة إلى «كتابكم». مجرّد وجود مراجع (سنوات/كتب غيرنا) ليس دليل ردّ.
        when p_parent_dir = 'out'
             or coalesce(p_no, '') ~ '-0[1-9]$'
             or coalesce(p_subj, '') ~ '^\s*:?-?\s*(الرد|رد)'
             or coalesce(p_body, '') ~ 'كتابكم|الوارد إلينا|الوارد الينا'
             then 'رد'
        else 'وارد' end
    else null end
$function$;

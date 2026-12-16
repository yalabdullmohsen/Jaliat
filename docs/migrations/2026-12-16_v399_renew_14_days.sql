-- v399 (أمر يوسف 16/12/2026): التجديد يظهر قبل انتهاء الموافقة بأسبوعين لا أكثر (كان 45 يومًا، و«ينتهي قريبًا» 30). لا حذف: ردود التجديد السابقة تبقى وتظهر في وقتها.
select private.fn_patch('public.lesson_due(text,text)'::regprocedure, $a$<= td.d + 45$a$, $a$<= td.d + 14$a$);
select private.fn_patch('public.req_live_lessons(text,text,jsonb)'::regprocedure, $a$::date + 45$a$, $a$::date + 14$a$);
select private.fn_patch('public.act_effective_core(jsonb,jsonb,date)'::regprocedure, $a$p_today <= 30$a$, $a$p_today <= 14$a$);
select private.fn_patch('public.assistant_renew(integer)'::regprocedure, $a$coalesce(p_days, 30)$a$, $a$coalesce(p_days, 14)$a$);
select private.fn_patch('public.exec_dashboard()'::regprocedure, $a$- t <= 30), 'src', 'refs(docs).list: end خلال 30 يومًا'$a$, $a$- t <= 14), 'src', 'refs(docs).list: end خلال 14 يومًا'$a$);
select private.fn_patch('public.exec_dashboard()'::regprocedure, $a$- t <= 30 then 'ينتهي قريباً'$a$, $a$- t <= 14 then 'ينتهي قريباً'$a$);
select private.fn_patch('public.exec_dashboard()'::regprocedure, $a$ينتهي قريباً (<= 30 يومًا)$a$, $a$ينتهي قريباً (<= 14 يومًا)$a$);
-- موافقة بلا أنشطة مسجلة كانت تُقبل في أي وقت: تتبع المدة نفسها
create or replace function public.doc_renew_why(p_dept text, p_doc text) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select case when count(*) = 0 then (select 'لا حاجة للتجديد الآن: الموافقة سارية حتى ' || to_char(d.e, 'DD/MM/YYYY') || '. يُفتح طلب التجديد قبل النهاية بـ14 يومًا.'
      from (select max(x->>'end')::date e from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when p_dept = 'com_m' then 'docs' else p_dept || ':docs' end and x->>'no' = p_doc and x->>'end' ~ '^\d{4}-\d\d-\d\d$') d
     where d.e > (now() at time zone 'Asia/Kuwait')::date + 14)
    when bool_or(x.due) then null else
    'لا حاجة للتجديد الآن: ' || (array_agg(case when x.pno is not null then 'التصريح ' || x.pno || ' ساري حتى ' || to_char(x.pu, 'DD/MM/YYYY') else 'الموافقة سارية حتى ' || to_char(x.until, 'DD/MM/YYYY') end order by x.pno is null, x.until))[1] || '. يُفتح طلب التجديد قبل النهاية بـ14 يومًا.' end
    from lesson_due(p_dept, p_doc) x $f$;

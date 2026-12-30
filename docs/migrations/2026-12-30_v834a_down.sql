-- تراجع v834a: يعود نص الدالة حرفيًا. النشاط الذي أُنشئ للدرس الناقص يبقى (بيانات صحيحة من الموافقة)
do $do$ declare s text := pg_get_functiondef('private.arc01_permit_act(text,bigint,boolean)'::regprocedure); a text := $a$        -- v834a: نشاط عليه تصريح صف آخر من الكتاب نفسه بوقت آخر ليس نشاط هذا التصريح
        and not exists (select 1 from public.permits q where q.act_id = a.id and q.id <> p.id and not coalesce(q.revoked, false) and coalesce(d -> 'book' ->> 'no', '') <> '' and q.data -> 'book' ->> 'no' = d -> 'book' ->> 'no'
                          and regexp_replace(private.arc_clean(q.data ->> 'time'), '^.*،\s*', '') ~ 'صلاة|المغرب|العشاء|الفجر|العصر|الظهر|\d:\d\d' and regexp_replace(private.arc_clean(d ->> 'time'), '^.*،\s*', '') ~ 'صلاة|المغرب|العشاء|الفجر|العصر|الظهر|\d:\d\d'
                          and regexp_replace(private.arc_clean(q.data ->> 'time'), '^.*،\s*', '') <> regexp_replace(private.arc_clean(d ->> 'time'), '^.*،\s*', ''))
$a$; begin if strpos(s, a) = 0 then raise exception 'v834a غير مطبّق'; end if; execute replace(s, a, ''); end $do$;

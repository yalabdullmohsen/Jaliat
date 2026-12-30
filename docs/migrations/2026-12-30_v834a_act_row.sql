-- v834a (مراجعة هندسية 30/12/2026): درسان في كتاب واحد للمحاضر والمسجد واليوم نفسها بوقتين (2611-4809، الصفان 10 و11) كان تصريح الثاني يُربط بنشاط الأول،
-- فيغيب الثاني عن الجدول وفحص التعارض. النشاط الذي عليه تصريح صف آخر من الكتاب نفسه بوقت آخر لا يُربط به. القاعدة نفسها في المتصفح (add77، otherRow).
select private.fn_patch('private.arc01_permit_act(text,bigint,boolean)', $a$        and private.arc_same_lect(wanted, private.arc_lect_names(a.data ->> 'lect'))
        order by$a$, $b$        and private.arc_same_lect(wanted, private.arc_lect_names(a.data ->> 'lect'))
        -- v834a: نشاط عليه تصريح صف آخر من الكتاب نفسه بوقت آخر ليس نشاط هذا التصريح
        and not exists (select 1 from public.permits q where q.act_id = a.id and q.id <> p.id and not coalesce(q.revoked, false) and coalesce(d -> 'book' ->> 'no', '') <> '' and q.data -> 'book' ->> 'no' = d -> 'book' ->> 'no'
                          and regexp_replace(private.arc_clean(q.data ->> 'time'), '^.*،\s*', '') ~ 'صلاة|المغرب|العشاء|الفجر|العصر|الظهر|\d:\d\d' and regexp_replace(private.arc_clean(d ->> 'time'), '^.*،\s*', '') ~ 'صلاة|المغرب|العشاء|الفجر|العصر|الظهر|\d:\d\d'
                          and regexp_replace(private.arc_clean(q.data ->> 'time'), '^.*،\s*', '') <> regexp_replace(private.arc_clean(d ->> 'time'), '^.*،\s*', ''))
        order by$b$);
do $$ begin if strpos(pg_get_functiondef('private.arc01_permit_act(text,bigint,boolean)'::regprocedure), 'v834a') = 0 then raise exception 'لم يتغير نص arc01_permit_act'; end if; end $$;

-- v712d (أمر المالك 25/12/2026): تعثر ملف التصريح لا يبقى صامتًا.
-- ملف التصريح: بعد خمس محاولات فاشلة كان يُترك بلا ملف بلا محاولة أخرى. الآن يُعاد كل ساعة، ويُغلق التنبيه حين ينجح
select private.fn_patch('private.permit_pdf_due()'::regprocedure, 'f.path is null and f.tries < 5 and coalesce(f.lease, ''-infinity'') < now()', 'f.path is null and coalesce(f.lease, ''-infinity'') < now() - case when f.tries < 5 then interval ''0'' else interval ''1 hour'' end');
select private.fn_patch('public.permit_pdf_done(uuid,text,text,text,integer,text)'::regprocedure, 'return found; end if;', 'if not found then return false; end if;
    if not exists (select 1 from public.permit_files z where z.path is null and z.tries >= 5) then update public.health_events set status = ''مغلق'', closed_at = now() where key = ''permit_pdf'' and status is distinct from ''مغلق''; end if;
    return true; end if;');
-- كان مستوى التنبيه «متوسط» خارج المسموح في الجدول، فيفشل الاستدعاء كله بعد المحاولة الخامسة ولا يظهر أي تنبيه
select private.fn_patch('public.permit_pdf_done(uuid,text,text,text,integer,text)'::regprocedure, '''ملفات التصاريح'', ''متوسط''', '''ملفات التصاريح'', ''تحذير''');


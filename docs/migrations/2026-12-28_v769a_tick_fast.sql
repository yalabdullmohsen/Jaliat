-- v769a: مهمة كل دقيقة كانت تعيد تحليل تأشيرات عشرات الكتب القديمة ثم تستبعدها لقدم تاريخها (1.1 ثانية من عمل الخادم كل دقيقة منذ v757).
-- يُفحص أحدث تاريخ في النص أولًا. النتيجة نفسها: تاريخ التأشيرة واحد من تواريخ النص نفسه. لا يمس صفًا ولا صلاحية ولا حكمًا. التراجع: 2026-12-28_v769a_down.sql
do $do$ declare d text := pg_get_functiondef('public.permit_auto_run()'::regprocedure);
  a text := $a$and public.permit_wq_date((private.wq_note_reply(l)).doc_date) >= (cfg->>'since')::timestamptz::date - 7$a$;
  b text := $b$and case when (select max(m[1]) from regexp_matches(l.actions, '(20\d\d/\d\d/\d\d)', 'g') m) >= to_char((cfg->>'since')::timestamptz::date - 7, 'YYYY/MM/DD') then public.permit_wq_date((private.wq_note_reply(l)).doc_date) >= (cfg->>'since')::timestamptz::date - 7 end$b$;
begin if strpos(d, b) > 0 then return; end if; if strpos(d, a) = 0 then raise exception 'v769a: النص المتوقع غير موجود'; end if; execute replace(d, a, b); end $do$;

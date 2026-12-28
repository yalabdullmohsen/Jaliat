-- تراجع v769a: النص السابق حرفيًا
do $do$ declare d text := pg_get_functiondef('public.permit_auto_run()'::regprocedure);
  a text := $a$and case when (select max(m[1]) from regexp_matches(l.actions, '(20\d\d/\d\d/\d\d)', 'g') m) >= to_char((cfg->>'since')::timestamptz::date - 7, 'YYYY/MM/DD') then public.permit_wq_date((private.wq_note_reply(l)).doc_date) >= (cfg->>'since')::timestamptz::date - 7 end$a$;
  b text := $b$and public.permit_wq_date((private.wq_note_reply(l)).doc_date) >= (cfg->>'since')::timestamptz::date - 7$b$;
begin if strpos(d, a) = 0 then raise exception 'v769a down: النص المتوقع غير موجود'; end if; execute replace(d, a, b); end $do$;

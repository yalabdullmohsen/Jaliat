-- تراجع v790a
do $do$ declare f regprocedure := (select oid::regprocedure from pg_proc where proname = 'permit_auto_reply' and pronamespace = 'private'::regnamespace); d text := pg_get_functiondef(f);
  b text := $b$
    if why is null and p_by is null and w.id <> l.id and not private.wq_letter_back(l.actions) then why := 'الرد مكتوب ولم يرجع كتابه رسميًا بعد، يصدر وحده متى رجع'; can := true; end if;
    if why is null and p_by is null and private.wq_pending_ok(concat_ws(E'\n', w.body, w.att_text)) then why := 'الموافقة معلّقة على موافقة جهة أخرى، لا يصدر قبل وصولها'; can := true; end if;$b$;
begin
  if (length(d) - length(replace(d, b, ''))) / length(b) <> 1 then raise exception 'v790a down: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, b, ''); end $do$;
drop function if exists private.wq_letter_back(text);
drop function if exists private.wq_pending_ok(text);

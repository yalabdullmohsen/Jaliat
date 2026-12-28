-- v779c: ثلاث صيغ ملتبسة وجدها المراجع كانت ستُقرأ «موافقة»: «ليس لديكم مانع» سؤال، و«بعد استكمال المستندات» شرط، و«متاح مساء وغير متاح صباحا» غير حاسم. لا تتغير نتيجة كتاب قائم. التراجع: 2026-12-28_v779c_down.sql
do $do$ declare d text := pg_get_functiondef('public.wqx_rules()'::regprocedure); p text[] := array['ليس لدي[^ ]* (اي )?مانع', 'ليس لدي(نا|ها|هم|ه) (اي )?مانع', '|الحجز [0-9/ ]{0,16}م? ?غير متاح)', '|غير متاح)', '|بعد التنسيق)', '|بعد التنسيق|بعد استكمال|بعد استيفاء)']; i int; was jsonb; n int;
begin
  select jsonb_object_agg(id, public.wqx_outcome(body, dir)->>'outcome') into was from public.watheqa_docs where dir = 'in';
  for i in 1..3 loop if (length(d) - length(replace(d, p[2*i-1], ''))) / length(p[2*i-1]) <> 1 then raise exception 'v779c: نص غير متوقع %', i; end if; d := replace(d, p[2*i-1], p[2*i]); end loop;
  execute d;
  select count(*) into n from public.watheqa_docs w where w.dir = 'in' and public.wqx_outcome(w.body, w.dir)->>'outcome' is distinct from was->>w.id;
  if n > 0 then raise exception 'v779c: تغيّرت نتيجة % كتب قائمة', n; end if;
  if public.wqx_outcome('يرجى إفادتنا إن كان ليس لديكم مانع من إقامة الدرس المذكور أعلاه', 'in')->>'outcome' = 'موافقة' or public.wqx_outcome('نفيدكم بأنه ليس لدينا مانع بعد استكمال المستندات اللازمة', 'in')->>'outcome' = 'موافقة'
     or public.wqx_outcome('نحيطكم بأن تاريخ الحجز 5 / 2 / 2027م متاح مساء وغير متاح صباحا', 'in')->>'outcome' = 'موافقة' then raise exception 'v779c: صيغة ملتبسة قُرئت موافقة'; end if;
end $do$;

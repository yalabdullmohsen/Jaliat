-- تراجع v776f: النص السابق حرفيًا
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text; b text;
begin
  a := $a$when w.dir = 'out' and w.kind in ('طلب', 'صادر') then case when (exists (select 1 from W v where v.parent = w.id and v.dir <> 'out') or exists (select 1 from WR wr join W v on v.id = wr.id where wr.rno = w.no and v.dir <> 'out')) then 'وصل رد على الكتاب' else 'لا رد مسجل على الكتاب' end$a$;
  b := $b$when w.dir = 'out' and w.kind in ('طلب', 'صادر') then 'لا رد مسجل على الكتاب'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776f down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$when w.dir = 'out' and w.kind in ('طلب', 'صادر') and w.action_state = 'تم الرد' then case when (exists (select 1 from W v where v.parent = w.id and v.dir <> 'out') or exists (select 1 from WR wr join W v on v.id = wr.id where wr.rno = w.no and v.dir <> 'out')) then 'وصل رد' else 'أُرسل ولم يصل رد' end   -- «تم الرد» في الصادر تعني عند وثيقة أنه أُرسل
           else coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      coalesce(ow.assignee, tr.by_user),$a$;
  b := $b$else coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      coalesce(ow.assignee, tr.by_user),$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776f down: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  execute d; end $do$;

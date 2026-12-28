-- v776f: مركز المعاملات كان يعرض كتبنا المرسلة «تم الرد» وسببها «لا رد مسجل». العرض وحده يتغير، لا الإجراء ولا التأخر. التراجع: 2026-12-28_v776f_down.sql
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text; b text;
begin
  a := $a$else coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      coalesce(ow.assignee, tr.by_user),$a$;
  b := $b$when w.dir = 'out' and w.kind in ('طلب', 'صادر') and w.action_state = 'تم الرد' then case when (exists (select 1 from W v where v.parent = w.id and v.dir <> 'out') or exists (select 1 from WR wr join W v on v.id = wr.id where wr.rno = w.no and v.dir <> 'out')) then 'وصل رد' else 'أُرسل ولم يصل رد' end   -- «تم الرد» في الصادر تعني عند وثيقة أنه أُرسل
           else coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      coalesce(ow.assignee, tr.by_user),$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776f: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  a := $a$when w.dir = 'out' and w.kind in ('طلب', 'صادر') then 'لا رد مسجل على الكتاب'$a$;
  b := $b$when w.dir = 'out' and w.kind in ('طلب', 'صادر') then case when (exists (select 1 from W v where v.parent = w.id and v.dir <> 'out') or exists (select 1 from WR wr join W v on v.id = wr.id where wr.rno = w.no and v.dir <> 'out')) then 'وصل رد على الكتاب' else 'لا رد مسجل على الكتاب' end$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776f: النص المتوقع غير موجود مرة واحدة: %', left(a, 50); end if; d := replace(d, a, b);
  execute d; end $do$;
do $chk$ declare n int; begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from public.profiles where role = 'admin' limit 1), 'role', 'authenticated')::text, true);
  select count(*) into n from public.tx_rows(null) where src = 'wq' and (status = 'تم الرد' and why like '%لا رد مسجل%' or status = 'وصل رد' and why = 'لا رد مسجل على الكتاب' or status = 'أُرسل ولم يصل رد' and why = 'وصل رد على الكتاب');
  if n > 0 then raise exception 'فحص v776f: % كتاب حالته تناقض سببه', n; end if; end $chk$;

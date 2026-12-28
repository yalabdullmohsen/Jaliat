-- v780h: كل رد تذكره صفحة كتابنا في وثيقة ولم يدخل النظام يظهر في التعارضات، فلا يضيع رد بصمت مهما كان السبب. التراجع: 2026-12-28_v780h_down.sql
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure); a text := $a$  union all select 'act_hall', $a$; b text := $b$  union all select 'wq_unread', 'رد في سلسلة كتابنا لم يدخل النظام', l.dept, l.no, concat_ws('، ', l.subj, 'كتاب بتاريخ ' || l.doc_date), 'اضغط «مزامنة الآن» في صفحة وثيقة، وإن بقي فافتح الكتاب في وثيقة واقرأ الرد', 'wq', l.id
    from public.watheqa_docs l where l.dir = 'out' and l.dept = public.cur_dept() and l.no ~ '^\d{4}-\d{4}$' and public.permit_wq_date(l.doc_date) >= current_date - 60
      and exists (select 1 from unnest(l.links) x where not exists (select 1 from public.watheqa_docs k where k.id = x)) and not exists (select 1 from public.watheqa_docs k where k.parent = l.id and k.dir = 'in')
  union all select 'act_hall', $b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v780h: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;

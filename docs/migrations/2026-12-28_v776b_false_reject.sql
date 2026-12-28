-- v776b: «اعتذار من جهة، اضغط لإبلاغ المنسق» وصل تسعة موظفين عن كتابنا الصادر نفسه ولا رد عليه (27/12/2026). وإشعارات «كتاب جديد» كانت كلها (189 في أسبوع) عن كتبنا نحن.
-- الصادر لا يُشعر به إلا إن اعتُمد بتأشيرة. والقديم من النوعين يُؤرشف (archived_at) ولا يُحذف. التراجع: 2026-12-28_v776b_down.sql
do $do$ declare d text := pg_get_functiondef('public.ev_wq_doc()'::regprocedure);
  a text := $a$  rej := coalesce(new.body,'') ~$a$;
  b text := $b$  -- كتابنا الصادر ليس اعتذارًا ولا جديدًا على من أرسله: «عند تعذر حضور المحاضر» في نصنا أُبلغت «اعتذار من جهة» (2612-7946)
  if new.dir = 'out' and not coalesce(new.approval,false) then return null; end if;
  rej := coalesce(new.body,'') ~$b$;
begin if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776b: النص المتوقع غير موجود مرة واحدة'; end if; execute replace(d, a, b); end $do$;
do $do$ declare d text := pg_get_functiondef('private.notif_settle()'::regprocedure);
  a text := $a$  update notifications x set archived_at = now() where x.archived_at is null and x.kind = 'wqx_approval' and$a$;
  b text := $b$  update notifications x set archived_at = now() where x.archived_at is null and x.kind in ('wq_new', 'wq_no') and exists (select 1 from watheqa_docs w where x.link = '#wq:' || w.id and w.dir = 'out');
  update notifications x set archived_at = now() where x.archived_at is null and x.kind in ('wqx_approval', 'wqx_conditional') and$b$;
begin if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v776b: النص المتوقع غير موجود مرة واحدة'; end if; execute replace(d, a, b); end $do$;

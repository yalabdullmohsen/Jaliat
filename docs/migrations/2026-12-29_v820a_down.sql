-- تراجع v820a
do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('permit_auto_reply', $x$case when w.id = l.id then coalesce(ov0, q->>'why') else q->>'why' end$x$, $x$case when w.id = l.id then ov0 else q->>'why' end$x$),
    ('permit_auto_reply', $x$». اقرأها ثم أصدر'; if private.wq_note_clear(l.actions) then ov0 := null; end if; end if;$x$, $x$». اقرأها ثم أصدر'; end if;$x$),
    ('pa_row_read', $x$|الكريم|الشريف|علميه|العربيه)'$x$, $x$|الكريم|الشريف|علميه)'$x$),
    ('wq_clauses', $x$ and prev = 'x') then k := 'text'; end if;
    if k = 'no' and c ~ '^(?:و|ف)?نعتذر عن$' and substr(n, b[j + 1], 12) ~ '^عدم الموافق' then k := 'text'; end if;$x$, $x$ and prev = 'x') then k := 'text'; end if;$x$),
    ('wq_clauses', $x$|(?:نفيدكم|نحيطكم)(?: علما)? (?:بموافقه الاداره|بالموافقه) علي (?:اقامه|تجديد|الطلب)|(?<!لم )(?<!لم ت)(?<!لم ي)(?<!ا)(?:و)?تمت? الموافق$x$, $x$|(?<!لم )(?<!لم ت)(?<!لم ي)(?<!ا)(?:و)?تمت? الموافق$x$),
    ('wq_note_reply', $x$ from private.wq_notes(p.actions) n;$x$, $x$ from private.wq_notes(p.actions) n having bool_or(n.back);$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v820a down: % ليست كما هو متوقع', r.fn; end if;
    execute replace(d, r.a, r.b); end loop; end $do$;
drop function if exists private.wq_note_clear(text);

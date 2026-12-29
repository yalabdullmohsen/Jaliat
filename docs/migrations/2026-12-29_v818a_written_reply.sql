-- v818a (أمر يوسف 29/12/2026: «أهم شيء عرفنا أنهم وافقوا»): الموافقة المكتوبة من الجهة تكفي، ولا يُنتظر تحويل الكتاب إلينا رسميًا. والمعلّق والمستثنى والمتعارض والملتبس يبقى للمراجعة كما كان
do $do$ declare d text; f regprocedure; a text := $x$    if why is null and p_by is null and w.id <> l.id and not private.wq_letter_back(l.actions) then why := 'الرد مكتوب ولم يرجع كتابه رسميًا بعد، يصدر وحده متى رجع'; can := true; end if;
    if why is null and p_by is null and private.wq_pending_ok($x$; begin
  select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'permit_auto_reply';
  d := pg_get_functiondef(f); if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v818a: permit_auto_reply ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$    if why is null and p_by is null and private.wq_pending_ok($x$); end $do$;

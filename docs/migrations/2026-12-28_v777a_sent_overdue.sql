-- v777a: كتبنا المرسلة التي تجاوزت مهلة الرد (14 يومًا) كانت «لا إجراء مطلوب»، لأن «تم الرد» في الصادر تعني «أُرسل». تظهر الآن «متابعة الرد على الكتاب». التراجع: 2026-12-28_v777a_down.sql
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text := $a$when w.dir = 'out' and w.kind in ('طلب', 'صادر') and coalesce(w.action_state, '') <> 'تم الرد'
$a$; b text := $b$when w.dir = 'out' and w.kind in ('طلب', 'صادر') and (coalesce(w.action_state, '') <> 'تم الرد' or sla_at((select sla_rule('wq.out', 14)), w.dt) < td
                  and not exists (select 1 from Q q, jsonb_array_elements(case when jsonb_typeof(q.data->'letters') = 'array' then q.data->'letters' else '[]' end) lt where lt->>'id' = w.id))   -- المرسل يُتابع بعد مهلته، وما له طلب منسق يُتابع في طلبه
$b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v777a: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;

-- v779a: رد القاعات «تاريخ الحجز 5 / 2 / 2027م متاح» موافقة صريحة، وكان «غير حاسم» ينتظر موظفًا (3 ردود، 2 مفتوحان). و«غير متاح» اعتذار.
-- الفحص: لا تتغير نتيجة أي كتاب وارد آخر. التراجع: 2026-12-28_v779a_down.sql
do $do$ declare d text := pg_get_functiondef('public.wqx_rules()'::regprocedure); a text; b text; was jsonb; n int;
begin
  select jsonb_object_agg(id, public.wqx_outcome(body, dir)->>'outcome') into was from public.watheqa_docs where dir = 'in';
  a := 'الموافقه علي طلبكم)'; b := 'الموافقه علي طلبكم|تاريخ الحجز [0-9/ ]{6,16}م? ?متاح)';
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v779a: قاعدة الموافقة غير متوقعة'; end if; d := replace(d, a, b);
  a := 'لا يمكن الموافقه)'; b := 'لا يمكن الموافقه|الحجز [0-9/ ]{0,16}م? ?غير متاح)';
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v779a: قاعدة الاعتذار غير متوقعة'; end if; d := replace(d, a, b);
  execute d;
  select count(*) into n from public.watheqa_docs w where w.dir = 'in' and public.wqx_outcome(w.body, w.dir)->>'outcome' is distinct from was->>w.id;
  if n <> 3 then raise exception 'v779a: تغيّرت نتيجة % كتب، والمتوقع 3', n; end if;
  if public.wqx_outcome('نحيطكم علماً بأن تاريخ الحجز 5 / 2 / 2027م غير متاح', 'in')->>'outcome' <> 'عدم موافقة' then raise exception 'v779a: «غير متاح» ليست اعتذارًا'; end if;
  update public.wqx_review r set state = 'void', note = 'حُسم بالقاعدة: القاعة متاحة (v779a)' from public.watheqa_docs w where r.kind = 'outcome' and r.state = 'open' and w.id = r.doc_id and public.wqx_norm(w.body) ~ 'تاريخ الحجز [0-9/ ]{6,16}م? ?متاح';
  update public.wqx_extract e set outcome = 'موافقة', confidence = 0.9 from public.watheqa_docs w where w.id = e.doc_id and e.outcome = 'غير حاسم' and e.confirmed_outcome is null and public.wqx_norm(w.body) ~ 'تاريخ الحجز [0-9/ ]{6,16}م? ?متاح';
end $do$;

-- تراجع v841a: المطابقة الحرفية كما كانت
do $do$ declare d text; begin
  d := pg_get_functiondef('public.tx_list_cls(jsonb)'::regprocedure); execute replace(d, $b$bool_and(public.q_word(tx_norm(concat_ws(' ', r.no, r.kind, r.party, r.subj, r.status, r.next_step)), x))$b$, $a$bool_and(tx_norm(concat_ws(' ', r.no, r.kind, r.party, r.subj, r.status, r.next_step)) like '%' || x || '%')$a$);
  d := pg_get_functiondef('public.wqx_center(text,text,integer,integer)'::regprocedure);
  d := replace(d, $b$where q is null or (select bool_and(public.q_word(public.wqx_norm(concat_ws(' ', r.no, r.subj)), x)) from regexp_split_to_table(q, '\s+') x)$b$, $a$where q is null or public.wqx_norm(concat_ws(' ', r.no, r.subj)) like '%' || q || '%'$a$);
  execute replace(d, $b$t.txt like '%' || q || '%' or (q ~ '\s' and (select bool_and(strpos(t.txt, case when length(x) > 4 and x like 'ال%' then substr(x, 3) else x end) > 0) from regexp_split_to_table(q, '\s+') x)))),$b$, $a$t.txt like '%' || q || '%')),$a$);
end $do$;
drop function if exists public.q_word(text, text);

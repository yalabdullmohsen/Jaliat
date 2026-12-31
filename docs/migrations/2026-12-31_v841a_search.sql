-- v841a (طلب يوسف 31/12/2026): البحث المتساهل في الشاشتين اللتين تبحثان في القاعدة: كل كلمة وحدها بأي ترتيب، بلا «ال»، وبفرق إملائي في الكلمات من 4 أحرف. الأرقام حرفية
create or replace function public.q_word(h text, w text) returns boolean
 language sql immutable parallel safe set search_path to 'pg_catalog', 'extensions', 'public' as $f$
  select strpos(h, b) > 0 or (length(b) >= 4 and b !~ '[0-9]' and (word_similarity(b, h) >= 0.32
      or exists (select 1 from regexp_split_to_table(h, '\s+') k, lateral (select regexp_replace(k, '^(وال|بال|كال|لل|ال)', '') t) y where abs(length(t) - length(b)) <= 2 and length(t) < 40 and levenshtein(t, b) <= case when length(b) >= 6 then 2 else 1 end)))
    from (select case when length(w) > 4 and w like 'ال%' then substr(w, 3) else w end b) z $f$;
revoke all on function public.q_word(text, text) from public, anon; grant execute on function public.q_word(text, text) to authenticated, service_role;
select private.fn_patch('public.tx_list_cls(jsonb)', $a$(select bool_and(tx_norm(concat_ws(' ', r.no, r.kind, r.party, r.subj, r.status, r.next_step)) like '%' || x || '%') from unnest(q.w) x)$a$, $b$(select bool_and(public.q_word(tx_norm(concat_ws(' ', r.no, r.kind, r.party, r.subj, r.status, r.next_step)), x)) from unnest(q.w) x)$b$);
select private.fn_patch('public.wqx_center(text,text,integer,integer)', $a$where q is null or public.wqx_norm(concat_ws(' ', r.no, r.subj)) like '%' || q || '%'$a$, $b$where q is null or (select bool_and(public.q_word(public.wqx_norm(concat_ws(' ', r.no, r.subj)), x)) from regexp_split_to_table(q, '\s+') x)$b$);
select private.fn_patch('public.wqx_center(text,text,integer,integer)', $a$t.txt like '%' || q || '%')),$a$, $b$t.txt like '%' || q || '%' or (q ~ '\s' and (select bool_and(strpos(t.txt, case when length(x) > 4 and x like 'ال%' then substr(x, 3) else x end) > 0) from regexp_split_to_table(q, '\s+') x)))),$b$);

-- «موافقة بلا كتاب مطابق في وثيقة»: رقم الرد الفرعي (-02) أو الرقم المكتوب معكوسًا (NNNN - YYMM) ليس تعارضًا ما دام كتابه الأصلي موجودًا.
create or replace function private.wq_no_base(p text) returns text language sql immutable set search_path to 'pg_catalog' as
$$ select regexp_replace(regexp_replace(regexp_replace(coalesce(p, ''), '\s', '', 'g'), '^(\d{4}-\d{4})-\d{1,3}$', '\1'), '^(?!2[0-9](?:0[1-9]|1[0-2])-)(\d{4})-(2[0-9](?:0[1-9]|1[0-2]))$', '\2-\1') $$;
revoke all on function private.wq_no_base(text) from public;
do $$ declare s text := pg_get_functiondef('public.source_conflicts()'::regprocedure); a text := 'w.dept = z.dp and w.no = z.no)'; begin
  if position('wq_no_base' in s) > 0 then return; end if; if position(a in s) = 0 then raise exception 'source_conflicts تغيّرت'; end if;
  execute replace(s, a, 'w.dept = z.dp and w.no in (z.no, private.wq_no_base(z.no), regexp_replace(z.no, ''-\d{1,3}$'', '''')))'); end $$;

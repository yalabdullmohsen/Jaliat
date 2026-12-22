-- حذف بموافقة المالك (22/12/2026). لا استرجاع للجدولين. تعريف الدالتين في تاريخ الترحيلات السابقة.
-- النسخة المكررة حرفيًا من الموافقة 2612-0358 في refs.docs حُذفت معها وبقيت واحدة، والقيد في sensitive_audit.
do $m$ declare l jsonb; n int; begin
  select data->'list' into l from public.refs where id = 'docs' for update;
  select count(*) into n from jsonb_array_elements(l) x where x->>'no' = '2612-0358';
  if n = 2 and (select count(distinct x) from jsonb_array_elements(l) x where x->>'no' = '2612-0358') = 1 then
    update public.refs set data = jsonb_set(data, '{list}', (select jsonb_agg(x order by o) from (select x, o, row_number() over (partition by x->>'no' order by o) r from jsonb_array_elements(l) with ordinality q(x, o)) z where not (x->>'no' = '2612-0358' and r > 1))), updated_at = now() where id = 'docs';
  end if; end $m$;
drop function if exists public.sermon_rate_apply(text, numeric);
drop function if exists public.si_tok(text);
drop table if exists private.backup_prison_20261216;
drop table if exists private.backup_fix_20261216;

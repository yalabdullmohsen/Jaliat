-- تراجع v828a
drop function if exists public.req_fix(uuid, jsonb);
drop function if exists private.req_fix_diff(jsonb, jsonb, text);
drop function if exists private.req_fix_val(text, jsonb);

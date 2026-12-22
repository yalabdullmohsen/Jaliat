-- الاسترجاع: أعد private.signup_check من 2026-12-17_v403_signup_approval.sql ثم:
drop function if exists private.signup_check_rec(public.portal_signups), private.signup_known(public.portal_signups), private.name_same(text, text), private.name_hits(text[], text[]), private.name_toks(text);

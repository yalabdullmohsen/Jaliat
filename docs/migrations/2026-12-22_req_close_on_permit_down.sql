drop trigger if exists permits_req_close on public.permits;
drop function if exists private.req_close_on_permit();
drop function if exists private.req_act_is(jsonb, jsonb);

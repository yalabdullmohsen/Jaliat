create table public._si_payload (id integer, j jsonb);
create table public.sig_tmp (i integer, s text, h text, dept text);
alter table public._si_payload enable row level security; alter table public.sig_tmp enable row level security;
revoke all on public._si_payload, public.sig_tmp from anon, authenticated;
insert into public._si_payload select r.* from private.dropped_20261223 b, jsonb_populate_recordset(null::public._si_payload, b.data) r where b.tbl = '_si_payload';
insert into public.sig_tmp select r.* from private.dropped_20261223 b, jsonb_populate_recordset(null::public.sig_tmp, b.data) r where b.tbl = 'sig_tmp';

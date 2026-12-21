#!/bin/bash
# يشغّل ترحيل السياسات (D-13) وتراجعه على Postgres محلي بجداول مبسّطة: التأكد من سلامة الصياغة والتراجع ومن تغيّر الأدوار فقط.
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/pol_pg; PORT=5447; M=$D/../../../docs/migrations/2026-12-21_policies_initplan_and_roles
rm -rf $W; mkdir -p $W; chown postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
Q="psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1"
su postgres -c "$Q -c 'create database t'"
cat > $W/s.sql <<'SQL'
create role authenticated; create schema auth; create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000000'::uuid $$;
create function my_role() returns text language sql as $$ select 'admin' $$; create function dept_ok(text) returns bool language sql as $$ select true $$; create function acct_req_dept(text) returns text language sql as $$ select 'x' $$;
create table edge_client_tokens(user_id uuid); create table sermon_corrections(dept text, requested_by uuid, status text, decided_by uuid);
create table finance_month_review(dept text, by_user uuid); create table account_requests(title text); create table profiles(id uuid, dept text);
create table refs(id text); create table renew_answers(id int);
alter table edge_client_tokens enable row level security; alter table sermon_corrections enable row level security; alter table finance_month_review enable row level security; alter table account_requests enable row level security; alter table refs enable row level security; alter table renew_answers enable row level security;
create policy ect_own_read on edge_client_tokens for select to authenticated using (user_id = auth.uid());
create policy sc_editor_request on sermon_corrections for insert to authenticated with check (requested_by = auth.uid());
create policy fmr_admin_write on finance_month_review for insert to authenticated with check (by_user = auth.uid());
create policy "dept admin reads own dept account requests" on account_requests for select using (acct_req_dept(title) = (select dept from profiles where id = auth.uid()));
create policy "update refs" on refs for update using (true); create policy "ra: writers del" on renew_answers for delete using (true);
SQL
su postgres -c "$Q -d t -f $W/s.sql"
su postgres -c "$Q -d t -f $M.sql"
n=$(su postgres -c "$Q -d t -c \"select count(*) from pg_policies where roles::text='{authenticated}' and policyname in ('update refs','ra: writers del','dept admin reads own dept account requests')\"")
[ "$n" = "3" ] || { echo "FAIL roles after up: $n"; exit 1; }
su postgres -c "$Q -d t -f $M.down.sql"
n=$(su postgres -c "$Q -d t -c \"select count(*) from pg_policies where roles::text='{public}' and policyname in ('update refs','ra: writers del','dept admin reads own dept account requests')\"")
[ "$n" = "3" ] || { echo "FAIL roles after down: $n"; exit 1; }
echo "OK: الترحيل والتراجع يعملان"

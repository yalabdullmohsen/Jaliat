#!/bin/bash
# اختبار معزول (Postgres محلي بلا إنتاج): مبلغ الخطبة من الخادم لكل الأدوار، والصفر المرسل من المدير لا يُحفظ، والتراجع يعيد السلوك السابق.
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/sermamt_pg; PORT=5448; M=$D/../../../docs/migrations/2026-12-22_sermon_amount_fixed
rm -rf $W; mkdir -p $W; cp $M.sql $W/up.sql; cp $M.down.sql $W/down.sql; chown -R postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
Q="psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1"
cat > $W/base.sql <<'S'
create schema auth; create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create function my_role() returns text language sql as $$ select 'admin' $$; create function cur_dept_strict() returns text language sql as $$ select 'com_m' $$;
create function dept_ok(t text) returns boolean language sql as $$ select true $$; create function has_perm(t text) returns boolean language sql as $$ select true $$;
create table settings(key text, value jsonb); insert into settings values('sermon_rate','{"kd":20}');
create table sermons(id int primary key, who text, amount numeric, note text);
S
cat > $W/t.sql <<'S'
truncate sermons; insert into sermons values(1,'pri',0),(2,'none',20),(3,'bak',35); update sermons set who='none' where id=3; update sermons set amount=0, note='x' where id=1;
select string_agg(id||'='||amount,' ' order by id) from sermons;
S
su postgres -c "$Q -f $W/base.sql && $Q -f $W/up.sql && $Q -c 'create trigger t before insert or update on sermons for each row execute function sermons_amount_server()'"
r=$(su postgres -c "$Q -f $W/t.sql"); [ "$r" = "1=20 2=0 3=0" ] || { echo "FAIL up: $r"; exit 1; }
su postgres -c "$Q -c \"update settings set value='{}'\""; if su postgres -c "$Q -c \"insert into sermons values(9,'pri',20)\"" 2>/dev/null; then echo "FAIL بلا قيمة"; exit 1; fi; su postgres -c "$Q -c \"update settings set value='{\\\"kd\\\":20}'\""
su postgres -c "$Q -f $W/down.sql"; r=$(su postgres -c "$Q -f $W/t.sql"); [ "$r" = "1=0 2=20 3=35" ] || { echo "FAIL down: $r"; exit 1; }
echo "OK: 20 لكل خطبة أُلقيت، وصفر لما لم تُلقَ، والتراجع سليم"

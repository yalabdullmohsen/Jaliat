#!/bin/bash
# اختبار معزول (Postgres محلي بلا إنتاج): push_hook يرسل بمهلة 20 ث، ومنطق الترشيح والمحتوى لا يتغيران، والتراجع يعيد 5 ث.
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/pushhook_pg; PORT=5447; M=$D/../../../docs/migrations/2026-12-22_push_hook_timeout
rm -rf $W; mkdir -p $W; cp $M.sql $W/up.sql; cp $M.down.sql $W/down.sql; chown -R postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
Q="psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1"
cat > $W/base.sql <<'S'
create schema net; create schema private;
create table app_secrets(k text, v text); insert into app_secrets values('hook','test');
create table notif_prefs(user_id int, push_mode text); insert into notif_prefs values(2,'urgent');
create table notifs(id int, user_id int, kind text, title text, body text, link text, tier text);
create table sent(id int, url text, hdr jsonb, ms int);
create function private.edge_fn_url(s text) returns text language sql as $$ select 'https://x/'||s $$;
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into public.sent values((body->>'id')::int,url,headers,timeout_milliseconds) returning 1::bigint $$;
S
cat > $W/rows.sql <<'S'
truncate sent; insert into notifs values(1,1,'k','t','b','l','info'),(2,1,'k','t','b','l','normal'),(3,2,'k','t','b','l','normal'),(4,2,'k','t','b','l','urgent');
select string_agg(id||':'||ms||':'||url||':'||(hdr->>'x-hook'),' ' order by id) from sent;
S
su postgres -c "$Q -f $W/base.sql && $Q -f $W/up.sql && $Q -c 'create trigger t after insert on notifs for each row execute function push_hook()'"
r=$(su postgres -c "$Q -f $W/rows.sql"); [ "$r" = "2:20000:https://x/notify-push:test 4:20000:https://x/notify-push:test" ] || { echo "FAIL up: $r"; exit 1; }
su postgres -c "$Q -f $W/down.sql"
r=$(su postgres -c "$Q -f $W/rows.sql"); [ "$r" = "2:5000:https://x/notify-push:test 4:5000:https://x/notify-push:test" ] || { echo "FAIL down: $r"; exit 1; }
# v754: من لا جهاز له لا تُستدعى خدمة الإرسال لإشعاره
N=$D/../../../docs/migrations/2026-12-27_v754a; cp ${N}_push_hook.sql $W/n.sql; cp ${N}_down.sql $W/nd.sql; chown postgres $W/n.sql $W/nd.sql; su postgres -c "$Q -c 'create table push_subs(user_id int); insert into push_subs values(1)' -f $W/n.sql"
r=$(su postgres -c "$Q -f $W/rows.sql"); [ "$r" = "2:20000:https://x/notify-push:test" ] || { echo "FAIL v754: $r"; exit 1; }
su postgres -c "$Q -f $W/nd.sql"; r=$(su postgres -c "$Q -f $W/rows.sql"); [ "$r" = "2:20000:https://x/notify-push:test 4:20000:https://x/notify-push:test" ] || { echo "FAIL v754 down: $r"; exit 1; }
echo "OK: المهلة 20 ث، والترشيح والمحتوى كما هما، والتراجع سليم"

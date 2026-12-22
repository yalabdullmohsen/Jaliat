#!/bin/bash
# اختبار معزول (Postgres محلي، بيانات اصطناعية): مصدر حقيقة واحد. الربط بالمعرّف، وانتقال التعديل، ومنع فقد الأصل، وعزل الأقسام، والمراقبة، والتراجع.
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/ssot_pg; PORT=5449; M=$D/../../../docs/migrations/2026-12-22_single_source
rm -rf $W; mkdir -p $W; cp $M.sql $W/up.sql; cp $M.down.sql $W/down.sql; cp $D/base.sql $D/checks.sql $W/; chown -R postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
export PGOPTIONS="-c client_min_messages=warning"; Q="psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1"
su postgres -c "$Q -f $W/base.sql"; su postgres -c "$Q -1 -f $W/up.sql"; su postgres -c "$Q -1 -f $W/up.sql"   # مرتان: الهجرة قابلة للإعادة
su postgres -c "$Q -f $W/checks.sql"
su postgres -c "$Q -1 -f $W/down.sql"
r=$(su postgres -c "$Q -c \"select (select count(*) from pg_proc where proname in ('source_conflicts','health_more','ref_source_sync','mosque_find')) || ':' || (pg_get_functiondef('health_check()'::regprocedure) like '%health_more%')::text || ':' || (pg_get_functiondef('radar_items()'::regprocedure) like '%source_conflicts%')::text || ':' || (select count(*) from khatibs)\"")
[ "$r" = "0:false:false:5" ] || { echo "FAIL down: $r"; exit 1; }
echo "OK: مصدر واحد لكل كيان، والتراجع سليم"

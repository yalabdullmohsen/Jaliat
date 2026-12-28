#!/bin/bash
# اختبار معزول: نسيت كلمة المرور للموظفين
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/spw_pg; PORT=5467; rm -rf $W; mkdir -p $W; cp $D/*.sql $W/; cp $D/../../../docs/migrations/2026-12-28_v785a_staff_pw_forgot.sql $W/up.sql; chown -R postgres $W
B=/usr/lib/postgresql/16/bin; su postgres -c "$B/initdb -D $W/data -A trust >/dev/null && $B/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "$B/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
cp $D/../../../docs/migrations/2026-12-28_v785a_down.sql $W/down.sql; chown postgres $W/down.sql; for f in base up down up up checks; do su postgres -c "psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1 -f $W/$f.sql" >/dev/null; done
echo "OK: نسيت كلمة المرور"

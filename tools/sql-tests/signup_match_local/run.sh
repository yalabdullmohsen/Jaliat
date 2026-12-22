#!/bin/bash
# اختبار معزول: مطابقة طلبات الحسابات بسجلاتنا، والأسماء المتسامحة
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/sgm_pg; PORT=5453; rm -rf $W; mkdir -p $W; cp $D/*.sql $W/; cp $D/../../../docs/migrations/2026-12-22_signup_match.sql $W/up.sql; chown -R postgres $W
B=/usr/lib/postgresql/16/bin; su postgres -c "$B/initdb -D $W/data -A trust >/dev/null && $B/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "$B/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
for f in base up up checks; do su postgres -c "psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1 -f $W/$f.sql" >/dev/null; done
echo "OK: مطابقة طلبات الحسابات"

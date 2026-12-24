#!/bin/bash
# اختبار معزول: اقتراح نقل الدروس عند تغيّر منسق المسجد، واعتماده بقرار موظف
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/cmv_pg; PORT=5457; M=$D/../../../docs/migrations/2026-12-24_v703_coord_move; rm -rf $W; mkdir -p $W; cp $D/*.sql $W/; cp $M.sql $W/up.sql; cp ${M}_down.sql $W/down.sql; chown -R postgres $W
B=/usr/lib/postgresql/16/bin; su postgres -c "$B/initdb -D $W/data -A trust >/dev/null && $B/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "$B/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
export PGOPTIONS="-c client_min_messages=warning"
for f in base up up checks down; do su postgres -c "psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1 -f $W/$f.sql" >/dev/null; done
echo "OK: يُقترح النقل ولا يتم إلا بقرار"

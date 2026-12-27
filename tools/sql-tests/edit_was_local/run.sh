#!/bin/bash
# اختبار معزول: بعد اعتماد التعديل تعرض البطاقة ما كان وما صار من سجل التعديل، ولا يظهر ذلك لطلب لم يُعتمد
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/edw_pg; PORT=5453; rm -rf $W; mkdir -p $W; M=$D/../../../docs/migrations; cp $D/*.sql $W/; cp $M/2026-12-27_v752a_edit_was_now.sql $W/up.sql; cp $M/2026-12-27_v752a_down.sql $W/down.sql; chown -R postgres $W
B=/usr/lib/postgresql/16/bin; su postgres -c "$B/initdb -D $W/data -A trust >/dev/null && $B/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "$B/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
for f in base up down up up checks; do su postgres -c "psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1 -f $W/$f.sql" >/dev/null; done
echo "OK: ما كان وما صار"

#!/bin/bash
# اختبار معزول (أسماء وأرقام وهمية): التصريح لمنسق كتابه من أي مسار، وصفة الحساب من كشف المنسقين، والتراجع
set -e; D=$(cd "$(dirname "$0")" && pwd); . "$D/../pg.sh" pown; rm -rf $W; mkdir -p $W; M=$D/../../../docs/migrations/2026-12-31_v839a; cp $D/*.sql $W/; cp ${M}_owner_of_permit.sql $W/up.sql; cat ${M%a}b_role_access.sql >> $W/up.sql; cat ${M%a}b_down.sql ${M}_down.sql > $W/down.sql; chown -R postgres $W
B=/usr/lib/postgresql/16/bin; su postgres -c "$B/initdb -D $W/data -A trust >/dev/null && $B/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "$B/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
su postgres -c "psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1 -f $W/checks.sql" | sed '/^$/d;/^t$/d'

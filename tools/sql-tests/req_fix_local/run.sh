#!/bin/bash
# اختبار معزول (Postgres محلي، أسماء وأرقام وهمية): تصحيح الموظف لطلب المنسق: الخانات، والتعارض، والحجز معه، ورقم البديل، والصلاحيات.
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/req_fix_pg; PORT=5468; M=$D/../../../docs/migrations/2026-12-29_v828a
rm -rf $W; mkdir -p $W; cp ${M}_req_fix.sql $W/up.sql; cp ${M}_down.sql $W/down.sql; cp $D/checks.sql $W/; chown -R postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
su postgres -c "psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1 -f $W/checks.sql" | sed '/^$/d;/^t$/d'

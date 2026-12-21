#!/bin/bash
# يشغّل نسخة معزولة محلية من Postgres (بلا اتصال بالإنتاج) ويقارن سلوك التخزين قبل الترحيل وبعده.
# الاستعمال: bash run.sh   (يتطلب postgresql-16 مثبتًا؛ يعمل بصلاحية root عبر مستخدم postgres)
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/reqfile_pg; PORT=5445
rm -rf $W; mkdir -p $W; chown postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
Q="psql -h /tmp -p $PORT -U postgres -q"
su postgres -c "$Q -c 'create database t'"
su postgres -c "$Q -d t -v ON_ERROR_STOP=1 -f $D/01_schema.sql -f $D/02_function_and_policies.sql"
echo "== قبل الترحيل (الوضع الحالي)"; su postgres -c "$Q -d t -f $D/03_checks.sql" 2>&1
MIG=$D/../../../docs/migrations/2026-12-21_req_file_ok_authenticated_only
su postgres -c "$Q -d t -v ON_ERROR_STOP=1 -f $MIG.sql"
echo "== بعد الترحيل"; su postgres -c "$Q -d t -f $D/03_checks.sql" 2>&1
su postgres -c "$Q -d t -v ON_ERROR_STOP=1 -f $MIG.down.sql"
echo "== بعد التراجع"; su postgres -c "$Q -d t -f $D/03_checks.sql" 2>&1

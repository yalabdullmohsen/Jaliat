#!/usr/bin/env bash
# اختبار معزول (Postgres محلي مؤقت): الهجرة تُطبَّق وتتكرر بلا خطأ، والفهرس يُنشأ، والتراجع يزيله.
set -euo pipefail
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d); ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
trap 'run "$PGBIN/pg_ctl -D $D stop -m immediate >/dev/null 2>&1" || true; rm -rf "$D"' EXIT
chown -R postgres "$D" 2>/dev/null || true
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
run "$PGBIN/initdb -D $D -A trust >/dev/null"
run "$PGBIN/pg_ctl -D $D -o '-p 55439 -k $D -c listen_addresses=' -l $D/log -w start >/dev/null"
P="$PGBIN/psql -h $D -p 55439 -U postgres -v ON_ERROR_STOP=1 -qAt postgres"
run "$P -c \"create schema private; create table private.sermon_ref_version(id bigint primary key); create table private.sermon_ref_review(id bigint primary key, ref_id bigint references private.sermon_ref_version(id));\""
has() { run "$P -c \"select count(*) from pg_indexes where schemaname='private' and indexname='sermon_ref_review_ref_id_idx'\""; }
[ "$(has)" = 0 ] || { echo FAIL pre; exit 1; }
run "$P -f $ROOT/docs/migrations/2026-12-21_indexes_d13.sql"; run "$P -f $ROOT/docs/migrations/2026-12-21_indexes_d13.sql"
[ "$(has)" = 1 ] || { echo FAIL up; exit 1; }
run "$P -f $ROOT/docs/migrations/2026-12-21_indexes_d13.down.sql"
[ "$(has)" = 0 ] || { echo FAIL down; exit 1; }
echo "PASS: indexes_d13 (تطبيق مرتين، ثم تراجع)"

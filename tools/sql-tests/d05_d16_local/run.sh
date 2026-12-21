#!/bin/bash
# اختبار معزول: أرشفة ← حذف ← تراجع، ثم مطابقة البيانات والدوال. لا يلمس الإنتاج.
set -euo pipefail
B=/usr/lib/postgresql/16/bin; R=$(cd "$(dirname "$0")/../../.." && pwd); T=$(mktemp -d); chmod 777 "$T"; S="su postgres -c"
trap '$S "$B/pg_ctl -D $T/d -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$T"' EXIT
$S "$B/initdb -D $T/d -A trust -E UTF8 --locale=C.UTF-8" >/dev/null; $S "$B/pg_ctl -D $T/d -o '-k $T -c listen_addresses=' -w start" >/dev/null
cp "$R"/docs/migrations/2026-12-22_d05_d16_cleanup*.sql "$T/"; chmod 644 "$T"/*.sql
P="$B/psql -h $T -U postgres -v ON_ERROR_STOP=1 -qAt"
{ echo "create role anon; create role authenticated; create role service_role; create role jl_portal; create schema private;
create table private.archive_d05 (tbl text primary key, cols jsonb not null, n integer not null, sum text not null, rows jsonb not null, at timestamptz default now());"
  for i in $(seq 25); do echo "create table private.bk_t$i (id int, name text, d date, at timestamptz, j jsonb, a text[], n numeric, u uuid);
insert into private.bk_t$i select g, 'اسم '||g, '2026-12-01'::date+g, now(), jsonb_build_object('k', g, 'z', null), array['أ', null, 'ب'], 1.50, gen_random_uuid() from generate_series(1, $((i % 4 * 5))) g;
insert into private.archive_d05(tbl, cols, n, sum, rows) select 'bk_t$i', (select jsonb_agg(jsonb_build_object('c', attname, 't', format_type(atttypid, atttypmod)) order by attnum) from pg_attribute where attrelid = 'private.bk_t$i'::regclass and attnum > 0),
 (select count(*) from private.bk_t$i), (select md5(coalesce(string_agg(to_jsonb(t)::text, chr(10) order by to_jsonb(t)::text), '')) from private.bk_t$i t), (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from private.bk_t$i t);"; done; } > "$T/seed.sql"; chmod 644 "$T/seed.sql"
$S "$P -f $T/seed.sql"; $S "$P -f $T/2026-12-22_d05_d16_cleanup.down.sql"   # ينشئ الدوال العشر من تعريفها الحي
N="select (select count(*) from pg_tables where schemaname='private' and tablename like 'bk_%')||'/'||(select count(*) from pg_proc where pronamespace in ('public'::regnamespace,'private'::regnamespace))"
[ "$($S "$P -c \"$N\"")" = "25/10" ]; $S "$P -1 -f $T/2026-12-22_d05_d16_cleanup.sql"; [ "$($S "$P -c \"$N\"")" = "0/0" ]
$S "$P -f $T/2026-12-22_d05_d16_cleanup.down.sql"; [ "$($S "$P -c \"$N\"")" = "25/10" ]
$S "$P -c \"insert into private.bk_t1 values (99)\""; if $S "$P -1 -f $T/2026-12-22_d05_d16_cleanup.sql" 2>/dev/null; then echo "FAIL: حذف جدول تغيّر بعد أرشفته"; exit 1; fi
[ "$($S "$P -c \"$N\"")" = "25/10" ]; echo "OK: الحذف والتراجع يعملان، والحذف يتوقف إن تغيّر جدول بعد أرشفته"

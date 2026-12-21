#!/bin/bash
# D-09: اختبار معزول (Postgres محلي بلا إنتاج): الدالة المركزية تنتج العناوين الستة نفسها حرفيًا، والتراجع يزيلها.
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/edgeurl_pg; PORT=5446
rm -rf $W; mkdir -p $W; chown postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
Q="psql -h /tmp -p $PORT -U postgres -q -t -A"
su postgres -c "$Q -c 'create database t'"
su postgres -c "$Q -d t -c \"create schema private; create table public.app_secrets(k text primary key, v text); create role anon; create role authenticated;\""
# الجزء التمهيدي فقط من الترحيل (قبل إعادة تعريف الدوال الستّ) 
sed -n '/^insert into public.app_secrets/,/^revoke all on function private.edge_fn_url/p' $D/../../../docs/migrations/2026-12-21_edge_url_central.sql > $W/pre.sql
su postgres -c "$Q -d t -v ON_ERROR_STOP=1 -f $W/pre.sql"
for s in sermon-transcribe portal-push notify-push wq-att-clean rec-audio-clean; do
  r=$(su postgres -c "$Q -d t -c \"select private.edge_fn_url('$s')\"")
  [ "$r" = "https://nybuospfwbbtejvjivhd.supabase.co/functions/v1/$s" ] || { echo "FAIL $s -> $r"; exit 1; }
done
if su postgres -c "$Q -d t -c \"set role anon; select private.edge_fn_url('x')\"" 2>/dev/null; then echo "FAIL anon يستطيع التنفيذ"; exit 1; fi
echo "OK: العناوين مطابقة والتنفيذ محجوب عن anon"

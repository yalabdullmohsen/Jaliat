#!/bin/bash
# اختبار معزول: أي تصريح يُبنى ملفه، والتجديد عند التعديل، والحجز والمحاولات، وتسليم الملف لصاحبه وحده.
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/ppdf_pg; PORT=5452; G=$D/../../../docs/migrations
rm -rf $W; mkdir -p $W; cp $G/2026-12-22_permit_auto.sql $W/a.sql; cp $G/2026-12-22_permit_pdf.sql $W/up.sql; cp $G/2026-12-22_wqx_evidence.sql $W/ev.sql; cp $G/2026-12-29_v825a.sql $W/code.sql; cp $D/../permit_auto_local/base.sql $D/more.sql $D/ev-seed.sql $D/checks.sql $W/; chown -R postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
export PGOPTIONS="-c client_min_messages=warning"; Q="psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1"
su postgres -c "$Q -f $W/base.sql -c \"drop function if exists private.edge_fn_url(text)\" -f $W/more.sql"; su postgres -c "$Q -1 -f $W/a.sql"; su postgres -c "$Q -1 -f $W/up.sql"; su postgres -c "$Q -1 -f $W/up.sql"; su postgres -c "$Q -f $W/ev-seed.sql" ; su postgres -c "$Q -1 -f $W/code.sql"; su postgres -c "$Q -1 -f $W/ev.sql"; su postgres -c "$Q -f $W/checks.sql" | grep -v '^$' || true
su postgres -c "$Q -c \"select 1 from done\"" >/dev/null; echo "OK: ملف التصريح يُبنى مرة ويتجدد عند التعديل ولا يصل إلا صاحبه، ومراجعات وثيقة تُستبعد بالدليل"

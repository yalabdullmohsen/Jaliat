#!/bin/bash
# اختبار معزول (بيانات وهمية) لترحيل v761a: قرار على طلب مغلق، ضغطتان معًا، جوابا جاليتين معًا، مهلة إشعار البوابة، وطلبٌ لا يُقرأ موافقة.
# BEFORE=1 يشغّله بلا الترحيل، فيجب أن يفشل. والتراجع يعيد نص الدوال حرفيًا.
set -e; D=$(cd "$(dirname "$0")" && pwd); W=/tmp/v761_pg; PORT=5461; M=$D/../../../docs/migrations/2026-12-27_v761a; B=/usr/lib/postgresql/16/bin
rm -rf $W; mkdir -p $W; cp $D/base.sql $D/checks.sql $W/; cp ${M}_races.sql $W/up.sql; cp ${M}_down.sql $W/down.sql; chown -R postgres $W
su postgres -c "$B/initdb -D $W/data -A trust >/dev/null && $B/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "$B/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
export PGOPTIONS="-c client_min_messages=warning"; Q="psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1"
sig(){ su postgres -c "$Q -c \"select md5(string_agg(p.oid::regprocedure || p.prosrc || coalesce(p.proconfig::text, '') || p.prosecdef || coalesce(p.proacl::text, ''), '|' order by p.oid::regprocedure::text)) from pg_proc p where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)\""; }
su postgres -c "$Q -f $W/base.sql"; s0=$(sig)
if [ -z "$BEFORE" ]; then
  su postgres -c "$Q -1 -f $W/up.sql"; s1=$(sig); su postgres -c "$Q -1 -f $W/up.sql"; [ "$(sig)" = "$s1" ] || { echo "FAIL الإعادة غيّرت شيئًا"; exit 1; }
  su postgres -c "$Q -1 -f $W/down.sql"; [ "$(sig)" = "$s0" ] || { echo "FAIL التراجع ليس حرفيًا"; exit 1; }
  su postgres -c "$Q -1 -f $W/up.sql"
  su postgres -c "$Q -f $W/checks.sql" | grep -v '^$' || true
  su postgres -c "$Q -c \"select 1/count(*) from requests where id = '00000000-0000-4000-8000-000000000105'\"" >/dev/null   # وصل الفحص إلى آخره
else su postgres -c "$Q -v ON_ERROR_STOP=0 -f $W/checks.sql" 2>&1 | grep -o 'FAIL.*' || true; fi
# السباقات: الأول يبقى مفتوحًا 1.5 ث بعد كتابته، والثاني يصل أثناءها
race(){ su postgres -c "$Q -c \"begin; $1; select pg_sleep(1.5); commit\"" >/dev/null 2>&1 & sleep 0.5; su postgres -c "$Q -c \"$2\"" >/dev/null 2>&1 || true; wait $!; }
one(){ su postgres -c "$Q -c \"$1\""; }; bad=0; ck(){ [ "$1" = "$2" ] || { echo "FAIL $3: $1"; bad=1; }; }
ask="select portal_me_rec_ask('منسق أ', 'a1', null, 'سبب تجريبي')"; race "$ask" "$ask"
ck "$(one "select count(*) from rec_requests")" 1 "ضغطتان: عدد الطلبات"
race "select portal_renew('ta', 'D1', 'نعم')" "select portal_renew('tb', 'D1', 'لا')"
ck "$(one "select comm || ':' || answer || '|' || coalesce(alt->>'comm', '') || ':' || coalesce(alt->>'answer', '') from renew_answers")" "جالية أ:نعم|جالية ب:لا" "جوابا جاليتين"
R=00000000-0000-4000-8000-000000000105
race "update requests set status = 'ملغى' where id = '$R'" "select subst_approve('$R')"
ck "$(one "select status from requests where id = '$R'")" "ملغى" "إلغاء المنسق أثناء الاعتماد"
[ $bad = 0 ] && echo "OK: v761a سليم، والتراجع حرفي"
exit $bad

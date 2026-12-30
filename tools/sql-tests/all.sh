#!/bin/bash
# all.sh : كل اختبارات القاعدة المعزولة معًا (كل واحد بمجلده ومنفذه). يفشل إن فشل واحد منها ويطبع آخر سطوره.
cd "$(dirname "$0")/../.." || exit 1; O=$(mktemp -d); C=$(mktemp -d); trap 'rm -rf $O $C' EXIT
mkdir -p "$C/docs" && cp -r tools "$C/" && cp -r docs/migrations "$C/docs/" && chmod -R a+rX "$C" && cd "$C/tools/sql-tests" || exit 1   # نسخة يقرؤها مستخدم postgres: مجلد المستودع على خادم البوابة مغلق عليه
for f in */run.sh; do n=${f%/run.sh}; ( timeout 300 bash "$f" > "$O/$n" 2>&1 || touch "$O/$n.bad" ) & done; wait
b=0; for f in */run.sh; do n=${f%/run.sh}; [ -e "$O/$n.bad" ] || continue; b=1; echo "FAIL $n"; tail -6 "$O/$n" | cut -c1-300; done
[ $b = 0 ] && echo "OK: كل اختبارات القاعدة ($(ls -d */run.sh | wc -l))"; exit $b

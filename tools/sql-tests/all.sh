#!/bin/bash
# all.sh : كل اختبارات القاعدة المعزولة معًا (كل واحد بمجلده ومنفذه). يفشل إن فشل واحد منها ويطبع آخر سطوره.
cd "$(dirname "$0")" || exit 1; O=$(mktemp -d); trap 'rm -rf $O' EXIT
for f in */run.sh; do n=${f%/run.sh}; ( timeout 300 bash "$f" > "$O/$n" 2>&1 || touch "$O/$n.bad" ) & done; wait
b=0; for f in */run.sh; do n=${f%/run.sh}; [ -e "$O/$n.bad" ] || continue; b=1; echo "FAIL $n"; tail -6 "$O/$n" | cut -c1-300; done
[ $b = 0 ] && echo "OK: كل اختبارات القاعدة ($(ls -d */run.sh | wc -l))"; exit $b

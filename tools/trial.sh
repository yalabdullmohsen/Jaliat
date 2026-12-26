#!/bin/bash
# trial.sh : يشغّل كل اختبارات المتصفح على خوادم متوازية (نحو 5 دقائق) لما في مجلد العمل الآن، بلا نشر ولا مساس بـmain. فرع التجارب واحد ثابت: full، والإضافة إليه تراكمية.
set -euo pipefail; cd "$(dirname "$0")/.."; G=yalabdullmohsen/Jaliat; git fetch -q origin +full:refs/tmp/full
export ESBUILD_PATH=${ESBUILD_PATH:-/tmp/eb/node_modules/esbuild}; python3 tools/ci_check.py >/tmp/trial-ci.log 2>&1 || { grep FAIL /tmp/trial-ci.log | cut -c1-200; echo "شغّل أولًا: CHECK=1 bash tools/ship.sh"; exit 1; }   # وإلا فُحص القديم
export GIT_INDEX_FILE; GIT_INDEX_FILE=$(mktemp -u); git read-tree HEAD; git add -A; T=$(git write-tree); rm -f "$GIT_INDEX_FILE"; unset GIT_INDEX_FILE
C=$(git commit-tree "$T" -p refs/tmp/full -m "تجربة"); python3 tools/pii_scan.py --commits "$C" --not refs/tmp/full; git push -q origin "$C:refs/heads/full"
timeout 30 gh workflow run check.yml -R $G --ref full; sleep 8
for i in $(seq 180); do r=$(timeout 30 gh run list -R $G -w check.yml -b full -L 3 --json status,conclusion,headSha,databaseId -q "[.[]|select(.headSha==\"$C\")][0]|\"\(.status) \(.conclusion) \(.databaseId)\"" || true); case "$r" in completed*) break;; esac; sleep 5; done
id=${r##* }; echo "التجربة: $r"; timeout 30 gh run view "$id" -R $G --json jobs -q '.jobs[]|select(.conclusion!="skipped")|[.name,.conclusion,(try ((.completedAt|fromdate)-(.startedAt|fromdate)) catch 0)]|@tsv'; [[ $r == "completed success"* ]]

#!/bin/bash
# rel.sh <sw> <i18n> : بناء وفحص كامل؛ أي فشل يوقف العملية.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $# -ne 2 || ! $1 =~ ^[0-9]+$ || ! $2 =~ ^[0-9]+$ ]]; then
  echo "الاستخدام: bash tools/rel.sh <sw> <i18n>" >&2
  exit 2
fi
sed -i -E "s/jaliyat-v[0-9]+/jaliyat-v$1/" sw.js
sed -i -E "s/\.json\?v=[0-9]+/.json?v=$2/g" portal.html
export ESBUILD_PATH=${ESBUILD_PATH:-/tmp/eb/node_modules/esbuild}
export NPM_TOOLS=${NPM_TOOLS:-/tmp/eb}
python3 src/build.py
# D-01: الدوال المعدَّلة تبقى في النواة حتى يُعاد القياس؛ يُعاد تلقائيًا قبل بلوغ الحد (250 ك.ب)
if (( $(gzip -c src/app.js | wc -c) > 245000 )); then node tools/perf/cold.js && python3 src/build.py; fi
cp src/index.html src/app.js src/app-more.js .
node tools/app_parts.js
python3 tools/csp.py
python3 tools/ci_check.py
python3 tools/check-portal-i18n.py
# الشجرة نفسها نجحت من قبل: لا تُعاد اختباراتها محليًا (البوابة تعيدها دائمًا). أي حرف يتغير يغيّر البصمة
ix=$(mktemp -u); tree=$(GIT_INDEX_FILE=$ix bash -c 'git read-tree HEAD && git add -A && git write-tree'); rm -f "$ix"; ok=$(git rev-parse --git-dir)/tested; if grep -qx "$tree" "$ok" 2>/dev/null; then echo "# pass (اختُبرت هذه النسخة نفسها)"; else
  setsid bash tools/preflight.sh > /tmp/preflight.log 2>&1 9>&- & pre=$!   # يعمل مع اختبارات الوحدة لا بعدها، ومجموعته مستقلة فتتوقف كلها ولا تُبقي قفل ship.sh
  node --test tools/tests/*.test.js || { kill -- -$pre 2>/dev/null; exit 1; }; wait $pre || { echo "FAIL الفحص القصير قبل الدفع"; grep -E "^FAIL|Error|^[0-9]+: " /tmp/preflight.log; exit 1; }; tail -1 /tmp/preflight.log; echo "$tree" >> "$ok"; fi
git config core.hooksPath .githooks
python3 tools/pii_scan.py

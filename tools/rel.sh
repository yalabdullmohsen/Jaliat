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
node --test tools/tests/*.test.js
git config core.hooksPath .githooks
python3 tools/pii_scan.py

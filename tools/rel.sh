#!/bin/bash
# rel.sh <sw> <i18n> : رفع رقم النسخة ثم بناء وفحص كامل
cd "$(dirname "$0")/.." || exit 1
sed -i -E "s/jaliyat-v[0-9]+/jaliyat-v$1/" sw.js; sed -i -E "s/\.json\?v=[0-9]+/.json?v=$2/g" portal.html
ESBUILD_PATH=${ESBUILD_PATH:-/tmp/eb/node_modules/esbuild} python3 src/build.py 2>&1 | grep -iv "^REST\|^ok\|emoji-guard: OK\|^min" | tail -3; cp src/index.html src/app.js .
python3 tools/ci_check.py | tail -1; python3 tools/check-portal-i18n.py | tail -1; node --test tools/tests/*.test.js 2>&1 | grep -E "^# (pass|fail)|^not ok|^    [0-9]+:" | cut -c1-260
git config core.hooksPath .githooks; python3 tools/pii_scan.py | tail -5

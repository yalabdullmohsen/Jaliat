#!/bin/bash
# e2e.sh [اختبارات إضافية…] : اختبارات المتصفح الأساسية ثم الإضافية
cd "$(dirname "$0")/.." || exit 1
for t in ci-smoke ci-smoke-negative role-matrix boot-hang sections portal-home portal-enter portal-rec hall-decide subst-letter act-edit req-no "$@"; do timeout 280 node "tools/e2e/$t.e2e.js" > "/tmp/e_$t.log" 2>&1 && echo "PASS $t" || { echo "FAIL $t"; tail -6 "/tmp/e_$t.log" | cut -c1-300; }; done

#!/bin/bash
# preflight.sh : اختبارات متصفح قصيرة قبل الدفع، تعمل مع اختبارات الوحدة في الوقت نفسه (rel.sh) فتزيد نحو 11ث (قيس 29/12/2026).
#   القائمة: ما أفشل البوابة أخيرًا (tools/e2e/hot.txt، يحدّثه ship.sh وحده) والأقرب إلى التعديل. البوابة تشغّل الباقي كله كما هي.
cd "$(dirname "$0")/.." || exit 1; T=$(node tools/affected.js origin/main --direct) || exit 1; [ -n "$T" ] || { echo "الفحص القصير: لا تعديل في الواجهة"; exit 0; }
export PW=${PW:-/opt/npm-tools/node_modules/playwright}; node -e 'process.exit(require("fs").existsSync(require(process.env.PW).chromium.executablePath()) ? 0 : 1)' 2>/dev/null || { echo "الفحص القصير لم يعمل: لا متصفح هنا، والبوابة تفحص"; exit 0; }
PROCS=3 timeout 240 node tools/e2e/pool.js $T

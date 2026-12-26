#!/usr/bin/env bash
# تثبيت Playwright 1.63.0 ومتصفح واحد في خادم الفحص. التنزيل علق مرتين (23/12/2026): كل محاولة لها مهلة، والعملية العالقة تُنهى قبل إعادتها حتى لا تحبس القفل.
# الاستعمال: bash tools/ci-browser.sh chromium|webkit
set -u
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 || exit 1
cd /tmp/pw || exit 1
# المحاولة الأولى قصيرة: التنزيل المعتاد 8 ثوان، وخادم واحد بطيء (115ث، v733) أخّر النشر كله. اتصال جديد أسرع من انتظار القديم
try() { local n t; for n in 1 2 3; do t=$1; [ $n = 1 ] && t=${FIRST:-$1}; timeout -k 5 "$t" "${@:2}" && return 0; echo "تعذّرت المحاولة $n: ${*:2}"; sudo pkill -x apt-get; sudo pkill -x dpkg; sleep 2; sudo dpkg --configure -a || true; done; return 1; }
FIRST=45; try 150 npx --no-install playwright install "$1" && unset FIRST && try 170 npx --no-install playwright install-deps "$1"

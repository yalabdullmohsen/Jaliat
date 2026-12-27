#!/usr/bin/env bash
# تثبيت Playwright 1.63.0 ومتصفح واحد في خادم الفحص. التنزيل علق مرتين (23/12/2026): كل محاولة لها مهلة، والعملية العالقة تُنهى قبل إعادتها حتى لا تحبس القفل.
# الاستعمال: bash tools/ci-browser.sh chromium|webkit
set -u
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 dejavu-fonts-ttf@2.37.3 || exit 1
# خط عربي للخادم من npm لا من apt: بلا خط عربي يخرج نص ملف PDF في الاختبار مكسورًا
mkdir -p ~/.fonts && cp /tmp/pw/node_modules/dejavu-fonts-ttf/ttf/*.ttf ~/.fonts/ && fc-cache -f ~/.fonts || true
cd /tmp/pw || exit 1
# خادم تنزيلات Ubuntu يتوقف أحيانًا بلا رد فيعلق apt (v734 و27/12): اتصال ساكن 10 ثوان يُترك، وتُعاد المحاولة على الخادم التالي في قائمة GitHub
printf 'Acquire::Retries "4";\nAcquire::http::Timeout "10";\nAcquire::https::Timeout "10";\n' | sudo tee /etc/apt/apt.conf.d/99-injaz >/dev/null
# المحاولة الأولى قصيرة: التجهيز كله نحو 20ث و41 على الأكثر، وخادم واحد عالق في التنزيل (v733) أو في تثبيت المكتبات (v734) أخّر النشر كله. اتصال جديد أسرع من انتظار القديم
try() { local n t; for n in 1 2 3; do t=$1; [ $n = 1 ] && t=45; timeout -k 5 "$t" "${@:2}" && return 0; echo "تعذّرت المحاولة $n: ${*:2}"; sudo pkill -x apt-get; sudo pkill -x dpkg; sleep 2; sudo dpkg --configure -a || true; done; return 1; }
try 150 npx --no-install playwright install "$1" || exit 1
# v750 (27/12): خادمان من 15 علقا 279 و355ث في تثبيت مكتبات موجودة أصلًا في صورة GitHub. إن فتح المتصفح ورسم صفحة فلا تثبيت
timeout -k 5 30 node -e 'const p = require("/tmp/pw/node_modules/playwright"); (async () => { const b = await p[process.argv[1]].launch(), g = await b.newPage(); await g.setContent("<b>إنجاز</b>"); if ((await g.screenshot()).length < 500) process.exit(1); await b.close(); })().catch(() => process.exit(1))' "$1" && { echo "المتصفح جاهز بلا تثبيت مكتبات"; exit 0; }
try 170 npx --no-install playwright install-deps "$1"

#!/usr/bin/env bash
# تثبيت Playwright 1.63.0 ومتصفح واحد في خادم الفحص. التنزيل علق مرتين (23/12/2026): كل محاولة لها مهلة، والعملية العالقة تُنهى قبل إعادتها حتى لا تحبس القفل.
# الاستعمال: bash tools/ci-browser.sh chromium|webkit
set -u
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 || exit 1
cd /tmp/pw || exit 1
# خادم تنزيلات Ubuntu يتوقف أحيانًا بلا رد فيعلق apt (v734 و27/12): اتصال ساكن 10 ثوان يُترك، وتُعاد المحاولة على الخادم التالي في قائمة GitHub
printf 'Acquire::Retries "4";\nAcquire::http::Timeout "10";\nAcquire::https::Timeout "10";\n' | sudo tee /etc/apt/apt.conf.d/99-injaz >/dev/null
# المحاولة الأولى قصيرة: التجهيز كله نحو 20ث و41 على الأكثر، وخادم واحد عالق في التنزيل (v733) أو في تثبيت المكتبات (v734) أخّر النشر كله. اتصال جديد أسرع من انتظار القديم
try() { local n t; for n in 1 2 3; do t=$1; [ $n = 1 ] && t=45; timeout -k 5 "$t" "${@:2}" && return 0; echo "تعذّرت المحاولة $n: ${*:2}"; sudo pkill -x apt-get; sudo pkill -x dpkg; sleep 2; sudo dpkg --configure -a || true; done; return 1; }
try 150 npx --no-install playwright install "$1" || exit 1
# خادم GitHub فيه مكتبات Chromium كلها، والناقص 5 خطوط فقط، وكان كل خادم يحدّث قوائم أوبونتو من الشبكة لأجلها (28/12: 6 دقائق في خادم واحد).
# الخطوط نفسها تُحفظ في كاش GitHub وتُثبَّت محليًا بلا شبكة. إن نقصت مكتبة أو تعذّر الكاش: المسار الكامل كما كان. Safari ينقصه كثير فيبقى على المسار الكامل.
# عند ترقية Playwright أو صورة الخادم، أو إن تلف الكاش: ارفع fonts-v1 في check.yml
D=/tmp/injaz-debs FONTS="fonts-freefont-ttf fonts-ipafont-gothic fonts-tlwg-loma-otf fonts-unifont fonts-wqy-zenhei"
libs_ok() { local b n=0; while read -r b; do n=1; ldd "$b" 2>&1 | grep -q 'not found' && return 1; done < <(find ~/.cache/ms-playwright -type f \( -name chrome -o -name chrome-headless-shell -o -name headless_shell \)); [ $n = 1 ]; }
if [ "$1" = chromium ] && [ "$(ls $D/*.deb 2>/dev/null | wc -l)" = 5 ] && libs_ok && timeout 60 sudo dpkg -i $D/*.deb && dpkg -s $FONTS fonts-noto-color-emoji fonts-liberation >/dev/null; then echo "الخطوط من الكاش بلا شبكة"; exit 0; fi
try 170 npx --no-install playwright install-deps "$1" || exit 1
# نسخة للمرات القادمة، وتعذّرها لا يوقف الفحص
if [ "$1" = chromium ]; then rm -rf $D; mkdir -p $D; (cd $D && timeout 60 apt-get download $FONTS) || rm -rf $D; fi

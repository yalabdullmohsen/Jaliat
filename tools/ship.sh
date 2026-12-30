#!/bin/bash
# ship.sh "رسالة التغيير للموظفين" ["رسالة commit"] : المسار الواحد من تعديل جاهز إلى نسخة منشورة، ويطبع زمن كل مرحلة ويسجله في docs/SPEED.md مع النسخة التالية.
#   تصنيف ← بناء واختبارات الوحدة ← حفظ ← بوابة النشر الإلزامية (وفيها اختبارات المتصفح المرتبطة بالتعديل) . CHECK=1 يتوقف قبل الحفظ.
set -uo pipefail; cd "$(dirname "$0")/.." || exit 1; [ -n "${1:-}" ] || { sed -n 2,3p "$0"; exit 2; }
exec 9>/tmp/ship.lock; flock -n 9 || { echo "نشر آخر يعمل الآن"; exit 1; }
git fetch -q origin main "+refs/heads/release:refs/remotes/origin/release"; S=$(date +%s); lap() { local n; n=$(date +%s); printf '%s %sث\n' "$1" $((n-S)); eval "$2=$((n-S))"; S=$n; }
num() { grep -o 'jaliyat-v[0-9]*' | head -1 | tr -dc 0-9; }; live=$(git show origin/main:sw.js | num); tried=$(git show origin/release:sw.js 2>/dev/null | num); v=$(( (${tried:-0} > live ? tried : live) + 1 ));   # رقم فشل في البوابة لا يُعاد: تقارن بآخر ما دُفع
 i=$(git show origin/main:portal.html | grep -o '\.json?v=[0-9]*' | head -1 | tr -dc 0-9)
git diff --quiet origin/main -- portal-i18n || i=$((i+1))
node tools/affected.js origin/main || exit 1; lv=$(node tools/affected.js origin/main --json | node -p 'JSON.parse(require("fs").readFileSync(0)).level')
[ "$lv" = "جوهري" ] && echo "جوهري: تلزمه مراجعة مستقلة قبل النشر"
NEXT_MSG="$1" timeout 580 bash tools/rel.sh "$v" "$i" > /tmp/rel.log 2>&1 || { echo "توقف: البناء أو الاختبارات"; grep -E "ERROR|^not ok|error:|FAIL|    [+-] " /tmp/rel.log | cut -c1-240 | head -30; exit 1; }
lap "البناء والوحدة" t1; [ -n "${CHECK:-}" ] && { echo "جاهزة v$v (لم تُحفظ)"; exit 0; }
git add -A; grep -qx "$(git write-tree)" "$(git rev-parse --git-dir)/tested" || { git reset -q; echo "توقف: تغيّرت الملفات أثناء الاختبار (نافذة أخرى؟). أعد التشغيل"; exit 1; }
git commit -qm "v$v: ${2:-$1}" || { echo "توقف: الحفظ"; exit 1; }
timeout 1500 bash tools/publish.sh | tee /tmp/publish.log | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || {   # ما أفشل البوابة يدخل الفحص القصير للنسخ التالية (آخر 6)
  id=$(grep -oE 'view [0-9]+' /tmp/publish.log | tail -1 | tr -dc 0-9); [ -n "$id" ] && bash tools/hot.sh "$id"; exit 1; }
lap "البوابة" t2; printf '| %s | v%s | %s | %s | %s |\n' "$(TZ=Asia/Kuwait date +%F)" "$v" "$lv" "$t1" "$t2" >> docs/SPEED.md; git fetch -q origin main; echo "المجموع $((t1+t2))ث"

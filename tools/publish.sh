#!/bin/bash
# publish.sh : يدفع HEAD إلى release وينتظر نتيجة هذه النسخة نفسها، ثم يؤكد وصولها إلى main. لا يعيد نشر نسخة منشورة، ولا يدفع نسخة تُفحص الآن، ويتوقف عند أول وظيفة تفشل.
cd "$(dirname "$0")/.." || exit 1
git config core.hooksPath .githooks   # يمنع commit أو دفع أي بيانات حساسة
G=yalabdullmohsen/Jaliat; R=https://github.com/$G.git; H=$(git rev-parse HEAD); V=$(git show HEAD:sw.js | grep -o 'jaliyat-v[0-9]*' | head -1); T0=$(date +%s)
git fetch -q $R +main:refs/tmp/main || { echo "تعذّر الوصول إلى GitHub"; exit 1; }
[ "$(git rev-parse refs/tmp/main)" = "$H" ] && { echo "نُشر: $V (منشورة من قبل، لا إعادة)"; exit 0; }
git merge-base --is-ancestor refs/tmp/main HEAD || { echo "main ليس سلفًا لعملك: ادمجه أولًا"; exit 1; }
run() { timeout 30 gh run list -R $G -w gate.yml -b release -L 5 --json status,conclusion,headSha,databaseId -q "[.[]|select(.headSha==\"$H\")][0]|\"\(.status) \(.conclusion) \(.databaseId)\"" 2>/dev/null; }
case "$(run)" in queued*|in_progress*|waiting*|pending*) echo "هذه النسخة تُفحص الآن: انتظار نتيجتها بلا دفع ثانٍ";; *)
  python3 tools/pii_scan.py || { echo "لم يُدفع: بيانات حساسة في الملفات"; exit 1; }   # بعد commit: يشمل الملفات الجديدة قبل الدفع
  python3 tools/pii_scan.py --commits HEAD --not refs/tmp/main || { echo "لم يُدفع: بيانات حساسة في تاريخ ما سيُدفع"; exit 1; }
  git -c push.negotiate=true push -q $R HEAD:release || exit 1;; esac
for i in $(seq 270); do sleep 5; r=$(run); case "$r" in completed*) break;; esac
  if (( i % 4 == 0 )); then id=${r##* }; b=$(timeout 30 gh run view "$id" -R $G --json jobs -q '[.jobs[]|select(.conclusion=="failure")|.name]|join("، ")' 2>/dev/null); [ -n "$b" ] && { echo "لم يُنشر: فشلت وظيفة ($b)، التفاصيل: gh run view $id --log-failed"; exit 1; }; fi; done
git fetch -q $R +main:refs/tmp/main; [ "$(git rev-parse refs/tmp/main)" = "$H" ] && echo "نُشر: $V (البوابة $(( $(date +%s) - T0 ))ث)" || { case "$r" in completed*) echo "لم يُنشر: $r"; exit 1;; *) echo "ما زالت البوابة تعمل بعد المهلة ($r): أعد تشغيل publish.sh لمتابعة النتيجة نفسها"; exit 3;; esac; }

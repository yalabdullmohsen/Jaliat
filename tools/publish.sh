#!/bin/bash
# publish.sh : يدفع HEAD إلى release وينتظر نتيجة هذه النسخة نفسها، ثم يؤكد وصولها إلى main. لا يعيد نشر نسخة منشورة، ولا يدفع نسخة تُفحص الآن، ويتوقف عند أول وظيفة تفشل.
cd "$(dirname "$0")/.." || exit 1
infra() { [ -n "$1" ] && ! printf '%s\n' "$1" | grep -qvE '^(المتصفح|المتصفح والأدوات|خطوط الفحص المحفوظة.*|تثبيت Playwright.*|تثبيت أدوات البناء.*|Set up job|Run actions/(checkout|setup-node|cache)@.*)$'; }
[ "${1:-}" = --infra ] && { infra "$2"; exit; }
git config core.hooksPath .githooks   # يمنع commit أو دفع أي بيانات حساسة
G=yalabdullmohsen/Jaliat; R=https://github.com/$G.git; H=$(git rev-parse HEAD); V=$(git show HEAD:sw.js | grep -o 'jaliyat-v[0-9]*' | head -1); T0=$(date +%s)
git fetch -q $R +main:refs/tmp/main || { echo "تعذّر الوصول إلى GitHub"; exit 1; }
# «نُشر» بعد ظهورها على الموقع نفسه: طلب بناء Pages قد يفشل والبوابة ناجحة
live() { local i; for i in $(seq 30); do curl -sm 10 "https://injazkwt.com/sw.js?x=$RANDOM" | grep -q "$V'\|$V\"" && { echo "نُشر: $V ($1، وظهرت على الموقع)"; exit 0; }; sleep 8; done; echo "دُمجت $V ولم تظهر على الموقع خلال 4 دقائق: راجع بناء Pages"; exit 3; }
[ "$(git rev-parse refs/tmp/main)" = "$H" ] && live "منشورة من قبل، لا إعادة"
git merge-base --is-ancestor refs/tmp/main HEAD || { echo "main ليس سلفًا لعملك: ادمجه أولًا"; exit 1; }
run() { timeout 30 gh run list -R $G -w gate.yml -b release -L 5 --json status,conclusion,headSha,databaseId -q "[.[]|select(.headSha==\"$H\")][0]|\"\(.status) \(.conclusion) \(.databaseId)\"" 2>/dev/null; }
case "$(run)" in queued*|in_progress*|waiting*|pending*) echo "هذه النسخة تُفحص الآن: انتظار نتيجتها بلا دفع ثانٍ";; *)
  python3 tools/pii_scan.py || { echo "لم يُدفع: بيانات حساسة في الملفات"; exit 1; }   # بعد commit: يشمل الملفات الجديدة قبل الدفع
  python3 tools/pii_scan.py --commits HEAD --not refs/tmp/main || { echo "لم يُدفع: بيانات حساسة في تاريخ ما سيُدفع"; exit 1; }
  git -c push.negotiate=true push -q $R HEAD:release || exit 1;; esac
# عطل التجهيز (تنزيل المتصفح أو مكتباته من الشبكة) يُعاد مرة واحدة تلقائيًا. فشل أي اختبار لا يُعاد
bad() { timeout 30 gh run view "$1" -R $G --json jobs -q "[.jobs[]|select(.conclusion==\"failure\")|$2]|flatten|unique|join(\"$3\")" 2>/dev/null; }
again=; for i in $(seq 270); do sleep 5; r=$(run); id=${r##* }; end=; case "$r" in "completed success"*) break;; completed*) end=1;; esac
  if [ -n "$end" ] || (( i % 4 == 0 )); then b=$(bad "$id" .name "، ")
    if [ -n "$b" ]; then if [ -z "$again" ] && infra "$(bad "$id" '[.steps[]|select(.conclusion=="failure")|.name]' '\n')"; then
        [ -n "$end" ] || continue; again=1; echo "تعثّر تجهيز المتصفح في الخادم ($b): تُعاد وظيفته مرة واحدة"; timeout 60 gh run rerun "$id" -R $G --failed || exit 1
        ok=; for k in $(seq 24); do sleep 5; case "$(run)" in queued*|in_progress*|waiting*|pending*|"completed success"*) ok=1; break;; esac; done
        [ -n "$ok" ] && continue; echo "أُعيدت الوظيفة ولم تظهر حالتها بعد: أعد تشغيل publish.sh لمتابعة النتيجة نفسها"; exit 3; fi
      echo "لم يُنشر: فشلت وظيفة ($b)، التفاصيل: gh run view $id --log-failed"; exit 1; fi; [ -n "$end" ] && break; fi; done
git fetch -q $R +main:refs/tmp/main; [ "$(git rev-parse refs/tmp/main)" = "$H" ] && live "البوابة $(( $(date +%s) - T0 ))ث"
 { case "$r" in completed*) echo "لم يُنشر: $r"; exit 1;; *) echo "ما زالت البوابة تعمل بعد المهلة ($r): أعد تشغيل publish.sh لمتابعة النتيجة نفسها"; exit 3;; esac; }

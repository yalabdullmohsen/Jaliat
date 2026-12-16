#!/bin/bash
# publish.sh : يدفع HEAD إلى release وينتظر نتيجة هذه النسخة نفسها، ثم يؤكد وصولها إلى main
cd "$(dirname "$0")/.." || exit 1
git config core.hooksPath .githooks   # يمنع commit أو دفع أي بيانات حساسة
R=https://github.com/yalabdullmohsen/Jaliat.git; H=$(git rev-parse HEAD)
git fetch -q $R +main:refs/tmp/main && git merge-base --is-ancestor refs/tmp/main HEAD || { echo "main ليس سلفًا لعملك: ادمجه أولًا"; exit 1; }
python3 tools/pii_scan.py || { echo "لم يُدفع: بيانات حساسة في الملفات"; exit 1; }   # بعد commit: يشمل الملفات الجديدة قبل الدفع
python3 tools/pii_scan.py --commits HEAD --not refs/tmp/main || { echo "لم يُدفع: بيانات حساسة في تاريخ ما سيُدفع"; exit 1; }
git -c push.negotiate=true push -q $R HEAD:release || exit 1
for i in $(seq 40); do sleep 12; r=$(gh run list -R yalabdullmohsen/Jaliat -b release -L 5 --json status,conclusion,headSha -q "[.[]|select(.headSha==\"$H\")][0]|.status+\" \"+.conclusion"); case "$r" in completed*) break;; esac; done
git fetch -q $R +main:refs/tmp/main; [ "$(git rev-parse refs/tmp/main)" = "$H" ] && echo "نُشر: $(git show HEAD:sw.js | grep -o 'jaliyat-v[0-9]*' | head -1)" || { echo "لم يُنشر: $r"; exit 1; }

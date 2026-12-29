#!/bin/bash
# hot.sh <رقم تشغيل البوابة الفاشل> : يضع الاختبار الذي أفشلها أول tools/e2e/hot.txt، ويُبقي آخر 6. لا يدخله ما يزيد على 60ث لأنه يؤخر كل نشر
cd "$(dirname "$0")/.." || exit 1; F=tools/e2e/hot.txt
new=$([ -n "${LOG:-}" ] && cat "$LOG" || timeout 60 gh run view "$1" -R yalabdullmohsen/Jaliat --log-failed 2>/dev/null); new=$(printf '%s\n' "$new" | grep -oE 'الفاشل: .*' | sed 's/الفاشل: //; s/،/\n/g' | tr -d ' ' | grep -E '^[a-z0-9-]+(@[A-Z_=0-9a-z;/]+)?$' | sort -u)
[ -n "$new" ] || exit 0
printf '%s\n' "$new" $(cat $F) | awk '!s[$0]++' | node -e 'const T=require("./tools/e2e/times.json");console.log(require("fs").readFileSync(0,"utf8").split("\n").filter(Boolean).filter(t=>Object.entries(T).filter(([k])=>t.includes("@")?k===t:k.split("@")[0]===t).reduce((n,[,v])=>n+v,0)<=60).slice(0,6).join("\n"))' > /tmp/hot.new && mv /tmp/hot.new $F

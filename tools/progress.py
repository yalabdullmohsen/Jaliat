"""نسبة برنامج التطوير من الأدلة وحدها (مقياس المالك 25/12/2026). python3 tools/progress.py [--md]
الأوزان على 101: الأمن 31، المالية 22، الوظائف 20، التشغيل 10، البنية والجودة 10، التصميم واللغة 8. مراحل البند: تنفيذ 35، اختبار 20، نشر 25 (من 80). مرحلة التجربة الفعلية (20) حُذفت بقرار المالك 26/12/2026: «التجربة شيلها… تجربة بعدين»؛ أدلتها تبقى للعلم.
الدليل: file:<مسار>[#نص] أو live:<إصدار الموقع> أو db:<اسم الترحيل المطبّق> أو seen:<ما شوهد على الإنتاج وتاريخه>. مرحلة بلا دليل صالح = صفر، ولا تُحتسب مرحلة قبل سابقتها."""
import json, os, subprocess, sys
R = os.path.join(os.path.dirname(__file__), ".."); D = json.load(open(os.path.join(R, "docs/progress.json"), encoding="utf8"))
W = {"الأمن": 31, "المالية": 22, "الوظائف": 20, "التشغيل": 10, "البنية والجودة": 10, "التصميم واللغة": 8}; ST = [("do", 35), ("test", 20), ("live", 25)]
def ok(e):
    k, _, v = str(e or "").partition(":")
    if k == "file":
        f, _, t = v.partition("#"); p = os.path.join(R, f); return os.path.exists(p) and (not t or t in open(p, encoding="utf8").read())
    if k == "live": return int(v) <= D["live"]
    if k == "db": return v in D["db"]
    return k == "seen" and len(v) > 12
def pct(i):
    n = 0
    for k, w in ST:
        if not ok(i.get(k)): break
        n += w
    return round(n / 80 * 100, 1)
bad = {i["d"] for i in D["items"]} - set(W); assert not bad, bad
tot = 0; out = []
for d, w in W.items():
    L = [i for i in D["items"] if i["d"] == d]; a = sum(map(pct, L)) / len(L); tot += w * a / 101; out.append((d, w, len(L), sum(pct(i) == 100 for i in L), a))
if "--md" in sys.argv: print("| المجال | الوزن | البنود | المغلق | النسبة |\n|---|---|---|---|---|")
for d, w, n, c, a in out: print(f"| {d} | {w} | {n} | {c} | {a:.1f}% |" if "--md" in sys.argv else f"{d}: {a:.1f}% (وزن {w}، {c} من {n} مغلقة)")
print(f"\nالإجمالي الموزون: {tot:.1f}%")
if "--open" in sys.argv: [print(f"- [{i['d']}] {i['t']}: {pct(i)}%" + (" · " + i["why"] if i.get("why") else "")) for i in D["items"] if pct(i) < 100]

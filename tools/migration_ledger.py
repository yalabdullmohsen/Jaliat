#!/usr/bin/env python3
"""D-10: دفتر الترحيلات المنتج من القاعدة. المستودع عام: يُحدَّث فيه ملف الأسماء REGISTERED_NAMES.txt وحده،
ودفتر البصمات والملفات المطابقة يُكتب خارجه (LEDGER)، والنصوص الكاملة في النسخة الخارجية المشفّرة (مخطط supabase_migrations).
المدخل: ملفات JSON من: select json_agg(json_build_object('v',version,'n',name,'s',array_to_string(statements,E';\\n')) order by version) from supabase_migrations.schema_migrations
python3 tools/migration_ledger.py ملف.json..."""
import csv, hashlib, json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); N = os.path.join(R, "docs/migrations/REGISTERED_NAMES.txt"); L = os.environ.get("LEDGER", os.path.join(R, "..", "ENJAZ_MIGRATIONS_LEDGER.tsv"))
sha = lambda s: hashlib.sha256(s.encode()).hexdigest()[:16]
def canon(s):   # النص بلا تعليقات ولا مسافات، فلا يفرّق إلا اختلاف SQL
    s = re.sub(r"/\*.*?\*/", " ", s, flags=re.S); s = re.sub(r"--[^\n]*", " ", s)
    s = re.sub(r"\b(begin|commit)\s*;", " ", s, flags=re.I); return re.sub(r"[\s;]+", "", s).lower()
norm = lambda s: re.sub(r"[^a-z0-9]+", "", re.sub(r"^\d{4}-\d{2}-\d{2}_", "", s).lower())
def files():
    for d in ("docs/migrations", "tools/sql"):
        for f in sorted(os.listdir(os.path.join(R, d))):
            if f.endswith(".sql") and not f.endswith(".down.sql"): yield d + "/" + f, open(os.path.join(R, d, f), encoding="utf-8").read()
def main(a):
    m = sorted({x["v"]: x for p in a for x in json.load(open(p, encoding="utf-8"))}.values(), key=lambda x: x["v"]); fs = [(p, canon(t), norm(os.path.basename(p)[:-4])) for p, t in files()]; out = []
    for x in m:
        c = canon(x["s"]); n = norm(x["n"]); hit = kind = ""
        for p, t, _ in fs:
            if t and t == c: hit, kind = p, "مطابق"; break
        if not hit and len(c) > 60:
            for p, t, _ in fs:
                if c in t or (len(t) > 200 and t in c): hit, kind = p, "محتوى داخل الملف"; break
        if not hit and len(n) > 5:
            for p, _, k in fs:
                if len(k) > 5 and (n in k or k in n): hit, kind = p, "بالاسم"; break
        out.append((x["v"], x["n"], len(x["s"]), sha(x["s"]), kind or "في القاعدة فقط", hit))
    with open(L, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n"); w.writerow(["version", "name", "bytes", "sha256", "match", "file"]); w.writerows(out)
    open(N, "w", encoding="utf-8").write("\n".join(x["n"] for x in m) + "\n")
    from collections import Counter
    print(len(out), dict(Counter(o[4] for o in out))); return 0
if __name__ == "__main__": sys.exit(main(sys.argv[1:]))

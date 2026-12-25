"""حصر الجداول الفارغة والدوال بلا مستدعٍ مع اعتمادياتها. لا يحذف شيئًا.
المدخل: ناتج الاستعلام في رأس docs/DEPENDENCY_AUDIT.md محفوظًا JSON. python3 tools/dep_audit.py deps.json [--md]"""
import json, os, re, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); X = json.load(open(sys.argv[1], encoding="utf8")); ext = (".js", ".ts", ".html", ".mjs", ".json", ".py", ".yml", ".sh"); code = tests = ""
for f in subprocess.run(["git", "ls-files"], cwd=R, capture_output=True, text=True).stdout.split("\n"):
    if not f.endswith(ext) or f.startswith(("docs/", "app-parts/", "vendor/")) or f in ("app.js", "app-more.js", "index.html", "tools/dep_audit.py"): continue
    t = open(os.path.join(R, f), encoding="utf8", errors="ignore").read()
    if f.startswith("tools/"): tests += t + "\n"
    else: code += t + "\n"
has = lambda s, n: bool(re.search(r"\b" + re.escape(n) + r"\b", s)); fns = {p["f"]: p for p in X["funcs"]}
used = {p["f"]: p["trg"] or p["pol"] or p["cron"] or p["def"] or has(code, p["f"]) for p in X["funcs"]}
ch = True
while ch:   # ما يستدعيه مستعمَل فهو مستعمَل
    ch = False
    for p in X["funcs"]:
        if not used[p["f"]] and any(used.get(b) for b in p["by"] if b != p["f"]): used[p["f"]] = ch = True
U = [p for p in X["funcs"] if not used[p["f"]]]; E = [t for t in X["tables"] if t["rows"] == 0]
def cls(t):
    live = [f for f in t["fns"] if used.get(f) and f not in ("take_backup", "team_backup", "dept_backup", "dept_backup_own", "my_export")]
    if has(code, t["t"]) or live: return "قائم بلا بيانات بعد", live
    return ("سجل أو نسخة سابقة" if (t["ins"] or 0) > 0 else "مرشّح للحذف"), live
print(f"الدوال بلا مستدعٍ: {len(U)} من {len(X['funcs'])}\n")
for p in U: print(f"| `{p['s']}.{p['f']}({p['args'][:70]})` | {'مفتوحة للموظفين' if p['auth'] else 'داخلية'} | {'في الاختبارات أو الأدوات' if has(tests, p['f']) else ''} |")
print(f"\nالجداول الفارغة: {len(E)} من {len(X['tables'])}\n")
for t in sorted(E, key=lambda t: cls(t)[0]): c, l = cls(t); print(f"| `{t['s']}.{t['t']}` | {c} | {t['ins'] or 0} | {len(t['fk_in'])} | {'، '.join(l[:3])} |")

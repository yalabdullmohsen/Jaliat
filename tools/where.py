#!/usr/bin/env python3
"""أين يوجد هذا في الكود؟ يختصر البحث في مئات الوحدات المتراكبة.

python3 tools/where.py reqForm          تعريفات الدالة بترتيب التحميل؛ الأخير هو الساري
python3 tools/where.py "تعميم"          أسطر الواجهة التي فيها النص، والدالة التي تحويها
python3 tools/where.py --top            أكثر الدوال تراكبًا (مرشحة للتوحيد)
"""
import bisect, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
MODS = os.path.join(ROOT, "src", "modules")
DEF = re.compile(
    r"(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\("
    r"|(?<![\w$.=!<>])(?:window\.)?([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^()\n]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)")


def order(f):
    m = re.match(r"add(\d*)\.js$", f)
    return (0, int(m.group(1) or 1)) if m else (1, 0)


def files():
    yield "src/base/index.html", os.path.join(ROOT, "src", "base", "index.html")
    for f in sorted((f for f in os.listdir(MODS) if f.endswith(".js")), key=lambda f: (order(f), f)):
        yield "src/modules/" + f, os.path.join(MODS, f)


def load():
    for name, path in files():
        text = open(path, encoding="utf8").read()
        starts = [0] + [m.end() for m in re.finditer("\n", text)]
        defs = [(m.start(), m.group(1) or m.group(2)) for m in DEF.finditer(text)]
        yield name, text, defs, lambda p, s=starts: bisect.bisect_right(s, p)


def main(q):
    if q == "--top":
        seen = {}
        for name, _, defs, _ in load():
            for _, d in defs:
                if len(d) > 3:
                    seen.setdefault(d, []).append(name)
        for d, fs in sorted(seen.items(), key=lambda x: -len(set(x[1])))[:25]:
            print(f"{len(set(fs)):3}  {d:22} الساري: {fs[-1]}")
        return 0
    found = 0
    ident = re.fullmatch(r"[A-Za-z_$][\w$]*", q)
    for name, text, defs, line in load():
        if ident:
            for p, d in defs:
                if d == q:
                    found += 1
                    print(f"{name}:{line(p)}  {' '.join(text[p:p + 110].split())}")
        else:
            for m in re.finditer(re.escape(q), text):
                i = bisect.bisect_right([p for p, _ in defs], m.start()) - 1
                found += 1
                around = " ".join(text[max(0, m.start() - 35):m.end() + 45].split())
                print(f"{name}:{line(m.start())}  [{defs[i][1] if i >= 0 else '-'}]  …{around}…")
    print(f"\n{found} موضع." + (" الأخير هو الساري غالبًا (قد يستدعي ما قبله)." if ident and found > 1 else ""))
    return 0 if found else 1


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--topic":   # موضوع ← وحداته وأول سطر من كل وحدة
        import re
        q = " ".join(sys.argv[2:])
        for l in open(os.path.join(ROOT, "tools", "topics.txt"), encoding="utf8"):
            if l.startswith("#") or q not in l: continue
            k, ar, mods = [x.strip() for x in l.split("|")]; print(f"{ar} ({k})")
            for m in mods.split():
                s = open(os.path.join(ROOT, "src", "modules", m + ".js"), encoding="utf8").read(); c = re.search(r"/\*(.*?)\*/", s[:1500], re.S)
                print(f"  {m}.js ", " ".join((c.group(1) if c else "").replace("=", "").split())[:110])
        sys.exit(0)
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))

#!/usr/bin/env python3
"""سقف الطبقات: عدد التعريفات الزائدة (إعادة تعريف الدالة نفسها) لا يزيد عن السقف المحفوظ في tools/layer-budget.json.
python3 tools/layer_budget.py          فحص (يفشل إن زاد أي اسم أو المجموع)
python3 tools/layer_budget.py --write  تسجيل الوضع الحالي سقفًا جديدًا (يُستعمل بعد توحيد طبقات فقط، فيهبط السقف ولا يرتفع)"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import where
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), "layer-budget.json")
def count():
    c = {}
    for _, _, defs, _ in where.load():
        for _, d in defs: c[d] = c.get(d, 0) + 1
    extra = {k: v - 1 for k, v in c.items() if v > 1}
    return {"functions": len(c), "redefined": len(extra), "extra_layers": sum(extra.values()), "per_name": dict(sorted(extra.items()))}
cur = count()
if "--write" in sys.argv:
    json.dump(cur, open(P, "w"), ensure_ascii=False, indent=1, sort_keys=True); print("written", {k: v for k, v in cur.items() if k != "per_name"}); sys.exit(0)
base = json.load(open(P)); bad = []
if cur["extra_layers"] > base["extra_layers"]: bad.append(f"المجموع {cur['extra_layers']} > السقف {base['extra_layers']}")
for k, v in cur["per_name"].items():
    if v > base["per_name"].get(k, 0): bad.append(f"{k}: {v} > {base['per_name'].get(k, 0)}")
if bad: print("FAIL طبقات جديدة:\n " + "\n ".join(bad)); sys.exit(1)
print("OK طبقات", cur["extra_layers"], "من سقف", base["extra_layers"])

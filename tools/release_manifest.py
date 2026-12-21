#!/usr/bin/env python3
"""سجل الإصدارات الآلي: رقم الإصدار الموحد = رقم كاش sw.js (jaliyat-vNNN).
كل إصدار يضم رسائل الالتزامات المدمجة منذ الإصدار السابق، سواء حملت رقم ميزة أم لا.
أرقام الميزات تُحجز عند بدء المسار وقد تصل بترتيب مختلف؛ الترتيب المعتمد هو رقم الإصدار الموحد."""
import re, subprocess, sys
log = subprocess.check_output(["git", "log", "--reverse", "--format=%H%x09%cs%x09%s", "--", "."], text=True).splitlines()
rel, pending, out = None, [], []
for line in log:
    h, d, s = line.split("\t", 2)
    m = re.match(r"(v\d+[a-z]?)[:\s]", s)
    if m: pending.append(f"{m.group(1)} — {s[len(m.group(1))+1:].strip()[:120]}")
    else: pending.append(s[:120])
    try: sw = subprocess.check_output(["git", "show", f"{h}:sw.js"], text=True, stderr=subprocess.DEVNULL)
    except subprocess.CalledProcessError: continue
    c = re.search(r"jaliyat-v(\d+)", sw)
    if c and c.group(1) != rel:
        rel = c.group(1)
        if pending: out.append((rel, d, h[:7], pending)); pending = []
lines = ["# سجل الإصدارات (مولَّد آليًا — tools/release_manifest.py)", "", "الإصدار الموحد = رقم كاش sw.js. رسائل الالتزامات تُسجّل ولو لم تحمل رقم ميزة؛ السجل لا يثبت النشر وحده.", ""]
for rel, d, h, items in reversed(out[-60:]):
    lines += [f"## الإصدار {rel} — {d} ({h})"] + [f"- {i}" for i in items] + [""]
open("docs/RELEASES.md", "w", encoding="utf8").write("\n".join(lines))
print(f"{len(out)} إصدار")

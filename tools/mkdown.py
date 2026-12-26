#!/usr/bin/env python3
"""يولّد ملف تراجع لترحيل مبني على private.fn_patch: python3 tools/mkdown.py <ملف الترحيل> > <ملف_down.sql>
استبدال صريح يشترط وجود النص مرة واحدة، لأن fn_patch تتخطى الإزالة بصمت. ما عدا الترقيعات (دوال جديدة، محفزات) يُكتب يدويًا بعده."""
import re, sys
f = sys.argv[1]; L = re.findall(r"select private\.fn_patch\('([^']+)',\s*\$a\$(.*?)\$a\$,\s*\$b\$(.*?)\$b\$\);", open(f, encoding="utf8").read(), re.S)[::-1]
if not L: sys.exit("لا ترقيعات في الملف")
n = (re.search(r"_(v\d+[a-z]?)_", f) or [0, "؟"])[1]
print(f"-- تراجع {n}: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا.\ndo $down$ declare r record; d text; begin\n  for r in select * from (values")
print(",\n".join(f"    ({i}, '{fn}', $a${b}$a$, $b${a}$b$)" for i, (fn, a, b) in enumerate(L)))
print(f"  ) x(i, f, a, b) order by i loop\n    d := pg_get_functiondef(r.f::regprocedure);\n    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع {n}: % ليس كما هو متوقع', r.f; end if;\n    execute replace(d, r.a, r.b);\n  end loop; end $down$;")

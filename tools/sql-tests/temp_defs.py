#!/usr/bin/env python3
"""ترحيل يُنشئ دواله مؤقتة ليقارنها بالقديمة (كـv829a): يستخرج منه تعريفات بعينها بأسمائها النهائية للاختبار المحلي.
python3 temp_defs.py <ترحيل.sql> <الناتج> private.pa_match private.act_coord_diff"""
import re, sys
s = open(sys.argv[1], encoding="utf8").read(); out = []
for n in sys.argv[3:]:
    m = re.search(r"CREATE OR REPLACE FUNCTION pg_temp\." + n.split(".")[1] + r"_n\(.*?\$function\$.*?\$function\$", s, re.S)
    if not m: sys.exit("لا تعريف لـ" + n)
    out.append(re.sub(r"pg_temp\.(\w+)_n\(", lambda k: ("private." if k.group(1) == "pa_match" else n.split(".")[0] + ".") + k.group(1) + "(", m.group(0)) + ";")
open(sys.argv[2], "w", encoding="utf8").write("\n".join(out) + "\n")

#!/usr/bin/env python3
"""سجل تكافؤ الترحيلات: يقارن أسماء الترحيلات المسجّلة في القاعدة (docs/migrations/REGISTERED_NAMES.txt، ناتج
select name from supabase_migrations.schema_migrations order by version) بملفات docs/migrations وtools/sql.
python3 tools/migration_parity.py            تقرير
python3 tools/migration_parity.py --json     JSON
المطابقة تقريبية بالاسم (الملفات تحمل تاريخًا واسمًا مختلفًا أحيانًا)؛ غير المطابق = مرشح للتوثيق لا دليل على خلل."""
import json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
reg = [l.strip() for l in open(os.path.join(R, "docs/migrations/REGISTERED_NAMES.txt")) if l.strip()]
files = [f for d in ("docs/migrations", "tools/sql") for f in os.listdir(os.path.join(R, d)) if f.endswith(".sql")]
norm = lambda s: re.sub(r"[^a-z0-9]+", "", s.lower())
fn = [norm(re.sub(r"^\d{4}-\d{2}-\d{2}_", "", f[:-4])) for f in files]
missing = [n for n in reg if not any(norm(n) in x or x in norm(n) for x in fn)]
out = {"registered": len(reg), "files": len(files), "registered_without_file": len(missing), "names": missing}
if "--json" in sys.argv: print(json.dumps(out, ensure_ascii=False, indent=1))
else: print(f"مسجّل {out['registered']} | ملفات {out['files']} | مسجّل بلا ملف مطابق {out['registered_without_file']}")

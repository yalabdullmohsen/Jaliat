#!/usr/bin/env python3
# استعادة كارثة: رفع ملفات Storage من نسخة مفكوكة إلى مشروع Supabase بديل، مع التحقق من بصمة كل ملف.
# الاستخدام: SUPABASE_URL=https://<ref>.supabase.co python3 restore-storage.py <مجلد storage المفكوك>
# يطلب مفتاح service_role بإدخال مخفي (لا يُحفظ ولا يُطبع).
import getpass, hashlib, json, os, sys, urllib.request, urllib.error
d = sys.argv[1]; url = os.environ["SUPABASE_URL"].rstrip("/")
key = getpass.getpass("service_role key: ")
H = {"Authorization": "Bearer " + key, "apikey": key}
def req(method, path, body=None, ctype="application/json", extra=None):
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    r = urllib.request.Request(url + path, data=data, method=method, headers={**H, "Content-Type": ctype, **(extra or {})})
    try:
        with urllib.request.urlopen(r, timeout=120) as x: return x.status, x.read()
    except urllib.error.HTTPError as e: return e.code, e.read()
idx = json.load(open(os.path.join(d, "index.json")))
for b in idx["buckets"]:
    b = b if isinstance(b, dict) else {"id": b, "public": False}
    s, _ = req("POST", "/storage/v1/bucket", {"id": b["id"], "name": b["id"], "public": bool(b.get("public")), "file_size_limit": b.get("file_size_limit"), "allowed_mime_types": b.get("allowed_mime_types")})
    print("bucket", b["id"], s)
ok = bad = 0
for f in idx["files"]:
    p = os.path.join(d, "files", f["bucket"], f["path"]); data = open(p, "rb").read()
    if f.get("sha256") and hashlib.sha256(data).hexdigest() != f["sha256"]: print("بصمة غير مطابقة:", f["path"]); bad += 1; continue
    s, _ = req("POST", f"/storage/v1/object/{f['bucket']}/{urllib.request.quote(f['path'])}", data, f.get("mimetype") or "application/octet-stream", {"x-upsert": "true"})
    if s in (200, 201): ok += 1
    else: print("فشل رفع", f["path"], s); bad += 1
print(f"رُفع {ok} ملفًا، أخطاء {bad}"); sys.exit(1 if bad else 0)

#!/usr/bin/env python3
"""فحص البيانات الحساسة قبل النشر (ENJ-SEC-02): أرقام مدنية محتملة، آيبانات كويتية، مفاتيح سرية.
الرقم المدني يُعدّ حقيقيًا محتملًا إن كان تاريخ ميلاده صالحًا أو رقمه الضابط صحيحًا.
بيانات الاختبار: استخدم أرقامًا بتاريخ غير صالح (مثل 299999999990) وآيبانات وهمية مدرجة في tools/pii_allow.txt.
لا يطبع القيم المكتشفة كاملة. الخروج 1 عند وجود مخالفة."""
import base64, json, os, re, subprocess, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALLOW = set()
p = os.path.join(ROOT, "tools", "pii_allow.txt")
if os.path.exists(p):
    ALLOW = {l.split("#")[0].strip() for l in open(p, encoding="utf8") if l.split("#")[0].strip()}
W = [2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]

def cid_risky(c):
    cen = {"2": 1900, "3": 2000}.get(c[0])
    if not cen: return False
    try: datetime.date(cen + int(c[1:3]), int(c[3:5]), int(c[5:7])); date_ok = True
    except ValueError: date_ok = False
    k = 11 - sum(int(a) * w for a, w in zip(c[:11], W)) % 11
    return date_ok or (k < 10 and k == int(c[11]))

def jwt_role(t):
    try:
        seg = t.split(".")[1]; seg += "=" * (-len(seg) % 4)
        return json.loads(base64.urlsafe_b64decode(seg)).get("role")
    except Exception: return None

RE_CID = re.compile(r"(?<![0-9])[23][0-9]{11}(?![0-9])")
RE_PHONE = re.compile(r"(?<![0-9A-Za-z.#_-])(?:\+?965|00965)?[ -]?([569][0-9]{7})(?![0-9A-Za-z])")
# ملفات البيانات لا تدخل المستودع العام إطلاقًا: كشوف وكتب ونسخ احتياطية ومفاتيح
RE_DATAFILE = re.compile(r"\.(xlsx?|xlsm|csv|tsv|docx?|pptx?|pdf|eml|msg|dump|bak|sqlite3?|db|p12|pfx|p8|key|jks)$|(^|/)\.env(\.|$)", re.I)
RE_IBAN = re.compile(r"KW[0-9]{2}[A-Z]{4}[0-9A-Z]{22}")
RE_JWT = re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")
RE_SECRET = re.compile(r"sb_secret_[A-Za-z0-9_-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{32,}")
SKIP_EXT = (".png", ".ico", ".jpg", ".jpeg", ".webp", ".pdf", ".zip", ".woff", ".woff2", ".ttf", ".age", ".gif")

def mask(s): return s[:3] + "…" + s[-2:]

def read_tree(f):
    try: return open(os.path.join(ROOT, f), encoding="utf8").read()
    except (UnicodeDecodeError, FileNotFoundError, IsADirectoryError): return None

def scan(files, read=read_tree):
    bad = []
    for f in files:
        if f.startswith("vendor/"): continue
        if RE_DATAFILE.search(f) and f not in ALLOW: bad.append((f, 0, "ملف بيانات ممنوع في المستودع العام", f.rsplit(".", 1)[-1])); continue
        if f.endswith(SKIP_EXT) or f.endswith("pii_allow.txt"): continue
        txt = read(f)
        if txt is None: continue
        for i, line in enumerate(txt.splitlines(), 1):
            for m in RE_CID.findall(line):
                if m not in ALLOW and cid_risky(m): bad.append((f, i, "رقم مدني محتمل", mask(m)))
            for m in RE_PHONE.findall(line):
                if m not in ALLOW: bad.append((f, i, "رقم هاتف", mask(m)))
            for m in RE_IBAN.findall(line):
                if m not in ALLOW: bad.append((f, i, "آيبان", mask(m)))
            for m in RE_JWT.findall(line):
                if jwt_role(m) not in (None, "anon"): bad.append((f, i, "JWT بصلاحية " + str(jwt_role(m)), mask(m)))
            for m in RE_SECRET.findall(line): bad.append((f, i, "مفتاح سري", mask(m)))
    return bad

def git(*a): return subprocess.run(["git", "-c", "core.quotepath=off", *a], cwd=ROOT, capture_output=True)

def scan_commits(revs):
    """كل ملف تغيّر في كل commit سيُدفع، لا آخر نسخة وحدها: ما حُذف في commit لاحق يبقى ظاهرًا في التاريخ."""
    r = git("rev-list", *revs)
    if r.returncode: raise SystemExit("FAIL: تعذّر تحديد ما سيُدفع؛ أوقف الدفع احتياطًا")
    bad = []
    for c in r.stdout.decode().split():
        def read(f):
            b = git("show", f"{c}:{f}").stdout
            try: return b.decode("utf8")
            except UnicodeDecodeError: return None
        fs = git("diff-tree", "--root", "--no-commit-id", "--name-only", "-r", "-m", "--diff-filter=d", c).stdout.decode().split("\n")
        bad += [(f"{c[:8]}:{f}", i, k, m) for f, i, k, m in scan(sorted({f for f in fs if f}), read)]
    return bad

def scan_staged():
    def read(f):
        try: return git("show", f":{f}").stdout.decode("utf8")
        except UnicodeDecodeError: return None
    return scan([f for f in git("diff", "--cached", "--name-only", "--diff-filter=d").stdout.decode().split("\n") if f], read)

if __name__ == "__main__":
    if sys.argv[1:2] == ["--commits"]: bad = scan_commits(sys.argv[2:])
    elif sys.argv[1:2] == ["--staged"]: bad = scan_staged()
    else:
        files = sys.argv[1:] or git("ls-files").stdout.decode().split("\n")
        bad = scan([f for f in files if f])
    for f, i, k, m in bad: print(f"{f}:{i}: {k} ({m})")
    print("OK: لا بيانات حساسة" if not bad else f"FAIL: {len(bad)} مخالفة")
    sys.exit(1 if bad else 0)

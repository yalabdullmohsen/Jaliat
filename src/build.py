"""بناء الواجهة: الصفحة الأساسية (base/index.html) + تنسيق الوحدات + سكربتها، ثم التصغير وسياسة الأمان.
الأساس مكتمل بذاته: لا يُرقَّع هنا (v732). تغيير القائمة أو الترويسة أو الأيقونات في الملف نفسه.
الترتيب مكتوب هنا، والوحدة الجديدة (add218 فما فوق) تُضاف وحدها برقمها. components.css آخرًا: شكل المكوّنات المشتركة من ملف واحد."""
import datetime, hashlib, json, os, re, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, "modules"); ROOT = os.path.dirname(D)
read = lambda *p: open(os.path.join(*p), encoding="utf8").read()
def write(t, *p):
    with open(os.path.join(*p), "w", encoding="utf8") as f: f.write(t)
def order(names, ext):
    """القائمة المكتوبة ثم بقية الوحدات بأرقامها"""
    L = [n + ext for n in names.split()]; num = lambda f: int(re.match(r"add(\d+)", f).group(1))
    return L + sorted((f for f in os.listdir(M) if re.match(r"add\d+\.", f) and f.endswith(ext) and num(f) >= 218 and f not in L), key=num)
CSS_ORDER = """
    tokens add add2 add3 add4 add5 add6 add7 add8 add9 add62 add63 add65 add66
    add78 add79 add81 add82 add85 add87 add91 add92 add93 add97 add98 add99 add100 add101
    add102 add94 add95 add96 add120 add126 add150 add161 add170 add171 add172 add173 add180 add182
    add183 add184 add185 add190 add193 add195 add196 add191 add198 add199 add210 add217
"""
JS_ORDER = """
    add add2 add3 add4 add5 add6 add9 add10 add11 add12 add14 add15 add16 add17
    add18 add19 add20 add21 add22 add23 add24 add26 add27 add28 add29 add30 add32 add34
    add35 add37 add38 add39 add40 add41 add42 add43 add44 add45 add46 add47 add48 add49
    add50 add51 add53 add54 add55 add56 add57 add58 add59 add60 add61 add62 add63 add65
    add66 add67 add68 add69 add70 add71 add73 add74 add75 add76 add77 add78 add79 add81
    add82 add84 add85 add86 add87 add91 add92 add93 add94 add95 add96 add97 add98 add99
    add100 add101 add120 add121 add122 add123 add124 add125 add126 add150 add160 add161 add170 add171
    add172 add173 add180 add181 add182 add183 add184 add185 add187 add188 add189 add190 add191 add192
    add195 add196 add197 add198 add199 add200 add201 add202 add203 add204 add205 add206 add207 add208
    add209 add211 add212 add213 add214 add215 add216 add217
"""

# ---- الرموز: مصدر واحد. البوابة والتحقق من التصريح وتأكيد الخطبة تقرأ brand/tokens.css، ويُكتب من tokens.css بلا الألوان الأولية التي لا تستعملها ----
def brand_tokens():
    t = re.sub(r"/\*.*?\*/", "", read(M, "tokens.css"), flags=re.S)
    t = re.sub(r":root\{\s*--pal-.*?\n\}", "", t, count=1, flags=re.S).replace('url("brand/fonts/', 'url("fonts/') + """/* الأسماء القصيرة في صفحات البوابة */
:root{--g:var(--color-primary);--g2:var(--color-primary-strong);--gs:var(--color-primary-soft);--mu:var(--color-text-muted);--card:var(--color-surface);--w:var(--color-warning);--ws:var(--color-warning-soft);--sh:var(--shadow-card);--f-ui:var(--font-body)}
"""
    write("/* مولّد من src/modules/tokens.css (src/build.py). لا يُعدّل يدويًا */\n" + re.sub(r"\n\s*\n+", "\n", t).strip() + "\n", ROOT, "brand", "tokens.css")

# ---- سجل التحديثات من رسائل git. أعمال التطوير الداخلية لا تظهر للموظفين ----
DEV_ONLY = r"((إنجاز )?v\d+: ?)?(Merge|wip|docs:|توثيق|تنظيف|سجل إنجاز|اختبار|v\d+[a-z]\b|أدلة النسخة|محتوى \d)"
def changelog():
    out = subprocess.run(["git", "-C", ROOT, "log", "-80", "--format=%cI|%s"], capture_output=True, text=True).stdout.strip().splitlines()
    rows = [l.split("|", 1) for l in out if "|" in l]
    if os.environ.get("NEXT_MSG"): rows.insert(0, [datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=3))).isoformat(timespec="seconds"), os.environ["NEXT_MSG"]])
    names = json.loads(read(M, "chlog_ar.json")); res = []
    for at, msg in rows:
        t = names.get(msg, msg)
        if re.search("[\u0600-\u06FF]", t) and not re.match(DEV_ONLY, t, re.I): res.append([hashlib.md5(msg.encode()).hexdigest()[:8], at, t])
    return json.dumps(res, ensure_ascii=False)

# ---- التجميع ----
css = "".join(read(M, f) for f in order(CSS_ORDER, ".css") + ["components.css"])
# كود التقويم والخريطة المشترك مع البوابة أول الوحدات
js = read(ROOT, "brand", "cal-core.js").replace('if (typeof module !== "undefined") module.exports = KWMAP;', "") + "\n" + "\n".join(read(M, f) for f in order(JS_ORDER, ".js"))
if re.search(r"afterRender\s*=\s*function\s*\(\s*\)", js): raise SystemExit("خطأ: afterRender بلا معامل v في الوحدات")
# v322: السجل يُحقن بعد التصغير وتبقى هنا علامة ثابتة، وإلا تغيّر الملف المصغّر كله بحسب عمق تاريخ git
CHANGELOG_JS = 'const CHANGELOG = "__JL_CHANGELOG__";\n'
s = read(D, "base", "index.html")
for mark, part in (("/*__CSS__*/\n", css), ("/*__JS__*/", CHANGELOG_JS + js)):
    assert s.count(mark) == 1, mark
    s = s.replace(mark, part)
assert "الأوقاف" not in s.replace("awqaf", ""), "اسم الوزارة القديم في الكود"

# ---- إعداد الجهة (config.json): نسخ النظام لقسم أو إدارة أخرى (docs/CLONE.md) ----
CFG = json.loads(read(D, "config.json"))
DEF = {"ministry": "وزارة الشؤون الإسلامية", "admin_unit": "إدارة العلاقات الخارجية", "section": "قسم الجاليات ورعاية المهتدين وطلبة البعوث",
       "supabase_url": re.search(r'const SB_URL = "([^"]+)";', s).group(1), "supabase_anon_key": re.search(r'const SB_KEY = "([^"]+)";', s).group(1)}
for k, old in DEF.items():
    if CFG.get(k) and CFG[k] != old: s = s.replace(old, CFG[k])

# ---- الكتابة، ومنع الإيموجي، والتصغير، ثم سياسة الأمان آخرًا لأن بصمات السكربتات من الصفحة النهائية ----
brand_tokens(); write(s, D, "index.html"); print("ok", len(s))
subprocess.run([sys.executable, os.path.join(ROOT, "tools", "check-no-emoji.py")], check=True)
write(changelog(), D, ".changelog.json")
try: subprocess.run(["node", os.path.join(D, "minify.js"), os.path.join(D, "index.html"), os.path.join(D, ".changelog.json")], check=True)
finally: os.remove(os.path.join(D, ".changelog.json"))
sys.path.insert(0, os.path.join(ROOT, "tools")); import csp
write(csp.seal("index.html", read(D, "index.html")), D, "index.html")

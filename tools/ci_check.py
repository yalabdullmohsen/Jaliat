"""فحص النشر لإنجاز (يُشغَّل في GitHub Actions وعند الحاجة محليًا):
1) البناء من src/ ينجح، 2) ملفا الجذر المنشوران (index.html وapp.js وapp-more.js) مطابقان لناتج البناء (عدا سجل التحديثات ورقم النسخة)،
3) كل JavaScript في الصفحات والملفات يمر بفحص الصياغة، 4) ترجمات البوابة كاملة، 5) رقم كاش sw.js ارتفع إن تغيّرت الملفات المنشورة."""
import os, re, subprocess, sys, tempfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R)
fail = []
def norm(s):
    s = re.sub(r'CHANGELOG\s*=\s*\[\[.*?\]\]\s*([,;])', r'CHANGELOG=[]\1', s, flags=re.S)
    return re.sub(r'app\.js\?v=[0-9a-f]+', 'app.js?v=X', s)
committed = {f: open(f, encoding='utf-8').read() for f in ('index.html', 'app.js', 'app-more.js')}
r = subprocess.run([sys.executable, 'src/build.py'], capture_output=True, text=True)
if r.returncode: fail.append('فشل البناء: ' + (r.stderr or r.stdout)[-400:])
else:
    for f in ('index.html', 'app.js', 'app-more.js'):
        if norm(open('src/' + f, encoding='utf-8').read()) != norm(committed[f]):
            fail.append(f'{f} في الجذر لا يطابق ناتج البناء: شغّل python3 src/build.py ثم cp src/index.html src/app.js src/app-more.js .')
def check_js(code, where):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as t: t.write(code)
    p = subprocess.run(['node', '--check', t.name], capture_output=True, text=True); os.unlink(t.name)
    if p.returncode: fail.append(f'خطأ صياغة JavaScript في {where}: ' + next((l for l in p.stderr.splitlines() if 'Error' in l), p.stderr.strip()[:200])[:200])
    # v342 (سبب جذري لتعذّر الدخول عند بعض الناس): lookbehind في التعابير النمطية يكسر الملف كله على iOS أقدم من 16.4 فتبقى الصفحة «جارٍ التحميل»
    for m in re.finditer(r'\(\?<[=!]', code):
        fail.append(f'توافق الأجهزة القديمة: lookbehind (?<! أو (?<= في {where} سطر {code.count(chr(10), 0, m.start()) + 1}؛ استخدم بادئة (^|[^…]) بدلًا منه'); break
for f in sorted(os.listdir('.')) + ['brand/' + b for b in sorted(os.listdir('brand')) if b.endswith('.js')]:
    if f.endswith('.js'): check_js(open(f, encoding='utf-8').read(), f)
    if f.endswith('.html'):
        for i, s in enumerate(re.findall(r'<script(?![^>]*\bsrc=)(?![^>]*type="application/ld\+json")[^>]*>(.*?)</script>', open(f, encoding='utf-8').read(), re.S)):
            if s.strip(): check_js(s, f'{f} (سكربت {i + 1})')
r = subprocess.run([sys.executable, 'tools/check-portal-i18n.py'], capture_output=True, text=True)
if r.returncode: fail.append('ترجمات البوابة ناقصة: ' + r.stdout[-300:])
r = subprocess.run(['node', 'tools/app_parts.js', '--check'], capture_output=True, text=True)
if r.returncode: fail.append((r.stderr or r.stdout).strip()[-300:])
base = os.environ.get('CI_BASE_SHA', '')
if base and set(base) - {'0'}:
    ch = subprocess.run(['git', 'diff', '--name-only', base, 'HEAD'], capture_output=True, text=True).stdout.split()
    served = [c for c in ch if c in ('index.html', 'app.js', 'app-more.js', 'portal.html', 'verify.html', 'sermon.html') or c.startswith('portal-')]
    if served and 'sw.js' not in ch: fail.append('تغيّرت ملفات منشورة دون رفع رقم الكاش في sw.js (const C=\'jaliyat-vNNN\'): ' + ', '.join(served[:5]))
for x in fail: print('FAIL', x)
print('OK: البناء والملفات المنشورة والصياغة والترجمات سليمة' if not fail else f'{len(fail)} مشكلة'); sys.exit(1 if fail else 0)

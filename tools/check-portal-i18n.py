#!/usr/bin/env python3
"""يفحص أن كل نص عربي في واجهة البوابة له ترجمة في كل لغة. يفشل إذا نقص شيء.
التشغيل: python3 tools/check-portal-i18n.py"""
import glob, json, re, sys
src = open('portal.html', encoding='utf8').read()
js = src[src.index('<script>'):]
ar = re.compile('[؀-ۿ]')
keys = set(re.findall(r'\b(?:_t|field|say|err)\("([^"]+)"', js))
keys |= set(m.strip() for m in re.findall(r'(?:placeholder|aria-label|title)="([^"]*[؀-ۿ][^"]*)"', js))
keys |= set(m.strip() for m in re.findall(r'>([^<>\'"+]*[؀-ۿ][^<>\'"+]*)<', js))
# JL-SREPORT: وحدة تقرير الخطبة (portal-sreport.js) كل نصوصها العربية واجهة، فتُفحص كل سلاسلها بعد حذف التعليقات
def js_strings(t):
    # محلّل صغير لسلاسل JS: يتجاوز التعليقات ويقرأ كل سلسلة بعلامتها ('، "، `) فلا تختلط علامات HTML داخل السلاسل المفردة
    out, i, n = [], 0, len(t)
    while i < n:
        c = t[i]
        if t.startswith('/*', i): i = t.find('*/', i + 2) + 2 or n; continue
        if t.startswith('//', i) and (i == 0 or t[i - 1] in ' \t\n;{}(),'): i = t.find('\n', i); i = n if i < 0 else i; continue
        if c in '\'"`':
            j, b = i + 1, []
            while j < n and t[j] != c:
                if t[j] == '\\': b.append(t[j:j + 2]); j += 2; continue
                b.append(t[j]); j += 1
            if c == '"': out.append(''.join(b))
            i = j + 1; continue
        i += 1
    return out
for f in ('portal-sreport.js', 'portal-nav.js', 'portal-khat.js', 'portal-geo.js', 'portal-cal.js', 'portal-profile.js', 'portal-reqs.js', 'portal-reclink.js', 'portal-home.js', 'sermon.html'):
    t = open(f, encoding='utf8').read(); t = t[t.index('<script>'):] if f.endswith('.html') else t  # صفحة تأكيد الخطبة: سكربتها فقط
    keys |= set(x.strip() for x in js_strings(t) if ar.search(x))
# نصوص شهادة الشكر الرسمية تبقى بالعربية
SKIP = {'شهادة شكر', 'شهادة شكر وتقدير', 'يتقدّم قسم الجاليات بخالص الشكر والتقدير إلى', 'إدارة العلاقات الخارجية · قسم الجاليات ورعاية المهتدين وطلبة البعوث'}
keys = {k for k in keys if ar.search(k) and k not in SKIP}
bad = 0
for f in sorted(glob.glob('portal-i18n/*.json')):
    d = json.load(open(f, encoding='utf8'))
    miss = sorted(k for k in keys if k not in d)
    ph = [k for k, v in d.items() if sorted(re.findall(r'\{\d\}', k)) != sorted(re.findall(r'\{\d\}', v))]
    if miss or ph:
        bad += 1
        print(f, 'ناقص', len(miss), 'خلل أرقام', len(ph))
        for k in miss[:15] + ph[:5]:
            print('   ', k)
print('سليم: كل النصوص مترجمة' if not bad else 'توجد نواقص')
sys.exit(1 if bad else 0)

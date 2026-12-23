"""سياسة أمان المحتوى (CSP) لكل صفحة: لا يعمل إلا سكربت الموقع نفسه والمكتبات المثبتة بإصدارها، وتُحسب بصمة كل سكربت داخل الصفحة.
python3 tools/csp.py          يحدّث الصفحات المستقلة   |   --check   يفشل إن اختلفت (tools/tests/csp.test.js)
index.html يُختم داخل البناء (src/build.py). الترويسات (frame-ancestors وHSTS) لا تُضبط من صفحة ثابتة: مكانها Cloudflare."""
import base64, hashlib, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = "https://nybuospfwbbtejvjivhd.supabase.co"; CDN = "https://cdn.jsdelivr.net/npm/"
FONT = "https://fonts.googleapis.com"
def policy(scripts="", connect="", frame="", worker="'self'"):
    return {"default-src": "'self'", "script-src": "'self'" + scripts, "style-src": f"'self' 'unsafe-inline' {FONT}", "font-src": "'self' data: https://fonts.gstatic.com",
            "img-src": f"'self' data: blob: {SB}", "media-src": f"'self' data: blob: {SB}", "connect-src": f"'self' data: blob: {SB} {SB.replace('https', 'wss')} {SB.replace('.supabase', '.storage.supabase')}" + connect,
            "frame-src": "'self' blob: data:" + frame, "worker-src": worker, "object-src": "'none'", "base-uri": "'self'", "form-action": "'self'"}
LIBS = "".join(" " + CDN + p for p in ("tesseract.js@5.1.1/", "tesseract.js@v5.1.1/", "tesseract.js-core@v5.1.1/", "tesseract.js-core@5.1.1/", "@azure/msal-browser@3.27.0/", "html2canvas-pro@1.5.8/", "xlsx-js-style@1.2.0/", "@supabase/supabase-js@2.45.4/"))
AI = " https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co"
# ai-check.html صفحة فحص بلا دخول ولا بيانات، تقتطع دوال نقية من المصدر وتشغّلها، فلها وحدها eval
PAGES = {
    "index.html": policy(LIBS + " blob: 'wasm-unsafe-eval'", AI + " https://graph.microsoft.com https://login.microsoftonline.com https://api.pwnedpasswords.com", f" https://login.microsoftonline.com {SB}", "'self' blob:"),
    "portal.html": policy(), "sermon.html": policy(), "verify.html": policy(), "auth.html": policy(), "bawaba/index.html": policy(),
    "ai-check.html": policy(" blob: 'unsafe-eval' " + CDN + "@mlc-ai/web-llm@0.2.89/", AI, worker="'self' blob:")}
TAG = re.compile(r'<meta http-equiv="Content-Security-Policy" content="[^"]*">')
def seal(name, html):
    html = TAG.sub("", html)
    hs = ["'sha256-" + base64.b64encode(hashlib.sha256(b.encode("utf8")).digest()).decode() + "'" for a, b in re.findall(r"<script\b([^>]*)>(.*?)</script>", html, re.S) if "src=" not in a and "ld+json" not in a]
    p = dict(PAGES[name]); p["script-src"] = " ".join([p["script-src"], *dict.fromkeys(hs)])
    out, n = re.subn(r'(<meta charset="utf-8">)', lambda m: m.group(1) + '<meta http-equiv="Content-Security-Policy" content="' + "; ".join(k + " " + v for k, v in p.items()) + '">', html, count=1, flags=re.I)
    if n != 1: raise SystemExit(name + ": لا وسم charset")
    return out
def main():
    bad = []
    for f in PAGES:
        if f == "index.html" and "--check" not in sys.argv: continue
        p = os.path.join(R, f); a = open(p, encoding="utf8", newline="").read(); b = seal(f, a)
        if a != b:
            if "--check" in sys.argv: bad.append(f)
            else: open(p, "w", encoding="utf8", newline="").write(b)
    if bad: raise SystemExit("سياسة CSP لا تطابق السكربتات: " + "، ".join(bad) + "؛ شغّل python3 tools/csp.py")
if __name__ == "__main__": main()

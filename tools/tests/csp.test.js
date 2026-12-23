const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");
const ROOT = path.join(__dirname, "..", ".."), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8"), PAGES = ["index.html", "portal.html", "sermon.html", "verify.html", "auth.html", "bawaba/index.html", "ai-check.html"];
const js = [...fs.readdirSync(path.join(ROOT, "src/modules")).filter(f => f.endsWith(".js")).map(f => "src/modules/" + f), ...fs.readdirSync(ROOT).filter(f => /^portal.*\.js$/.test(f))];
test("كل صفحة تحمل سياسة CSP مطابقة لبصمات سكربتاتها، بلا unsafe-inline ولا eval للسكربت", () => {
  execFileSync("python3", [path.join(ROOT, "tools/csp.py"), "--check"]);
  for (const f of PAGES) { const m = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(rd(f)); assert.ok(m, f);
    const s = m[1].split("; ").find(x => x.startsWith("script-src ")); assert.ok(!/unsafe-inline|https:(\s|$)|\*/.test(s) && (f === "ai-check.html" || !s.includes("'unsafe-eval'")), f + ": " + s);
    assert.match(m[1], /object-src 'none'/); assert.match(m[1], /base-uri 'self'/); assert.match(m[1], /form-action 'self'/); }
});
test("لا معالجات أحداث داخل الوسوم (تمنعها CSP)", () => {
  for (const f of [...PAGES, "src/base/index.html", ...js]) assert.ok(!/\son(click|load|error|change|input|submit|focus)=["']/i.test(rd(f)), f);
});
test("قارئ PDF بلا تنفيذ كود من الملف (CVE-2024-4367)، وWord وإكسل في عامل معزول", () => {
  let n = 0; for (const f of js) for (const m of rd(f).matchAll(/getDocument\(([^;]*?)\)\.promise/g)) { n++; assert.match(m[1], /isEvalSupported:false/, f); }
  assert.ok(n >= 2); assert.match(rd("src/modules/add60.js"), /docx-read\.worker\.js/); assert.ok(!js.some(f => /mammoth\.extract/.test(rd(f))));
});
test("النظام والبوابة لا يُعرضان داخل إطار موقع آخر، وكل مستمع رسائل نافذة يتحقق من الأصل", () => {
  for (const f of ["index.html", "portal.html"]) assert.match(rd(f), /top\.location\.origin===location\.origin/, f);
  for (const f of js) for (const m of rd(f).matchAll(/window\.addEventListener\("message", *async e => \{\s*([^\n]{0,200})/g)) assert.match(m[1], /e\.origin !== location\.origin/, f);
});

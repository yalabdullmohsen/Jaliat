/* v256: إغلاق بنود السجل في الواجهة والأدوات: ARC-02 (سجل hooks)، SEC-13 (مرفقات الطلب بشرط القسم)، ARC-03 (الصفحات المستقلة وقفل العدد)،
   QA-02 (اختبار المتصفح في CI)، QA-04 (أطلس الشاشات) */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "../.."), MOD = path.join(ROOT, "src/modules"), read = f => fs.readFileSync(path.join(MOD, f), "utf8");
const ctx = (extra) => { const c = { logged: [], S: { me: { dept: "com_m" } }, ...extra }; c.logErr = (k, e) => c.logged.push(k + ":" + (e && e.message)); vm.createContext(c); vm.runInContext(read("add256.js"), c); return c; };

test("ARC-02: hookOn/hookRun — الترتيب، والمفتاح يمنع التكرار، وخطأ hook لا يكسر البقية ويُسجَّل، وإلغاء التسجيل", () => {
  const c = ctx(), out = [];
  vm.runInContext(`hookOn("afterRender", v => OUT.push("a:" + v), "k1"); hookOn("afterRender", () => { throw new Error("boom"); }, "bad");
    hookOn("afterRender", v => OUT.push("b:" + v)); hookOn("afterRender", v => OUT.push("a2:" + v), "k1");`, Object.assign(c, { OUT: out }));
  assert.equal(c.hookRun("afterRender", "home"), 2);
  assert.deepEqual(out, ["b:home", "a2:home"], "المفتاح يستبدل القديم");
  assert.deepEqual(c.logged, ["hook:afterRender:bad:boom"]);
  const off = c.hookOn("x", () => out.push("x")); off(); assert.equal(c.hookRun("x"), 0);
  assert.equal(c.hookRun("none"), 0); assert.throws(() => c.hookOn("x", 1), /hookOn: fn/);
});

test("ARC-02: نقطة النداء في afterRender الأساسية، والوحدتان المرحّلتان تستخدمان السجل، ولا أغلفة جديدة على afterRender", () => {
  assert.match(read("add.js"), /function afterRender\(v\)\{ hookRunRev\("afterRender:pre", v\); hookRun\("afterRender", v\); hookRun\("afterRender:chain", v\); \}/);
  assert.match(read("add24.js"), /hookOn\("afterRender", \(\) => nfPaint\(\), "add24:nfPaint"\)/); assert.ok(!/= afterRender;/.test(read("add24.js")));
  assert.match(read("add202.js"), /hookOn\("afterRender", \(\) => sideFootTidy\(\), "add202:sideFootTidy"\)/); assert.ok(!/_ar202/.test(read("add202.js")));
  const files = fs.readdirSync(MOD).filter(f => /^add\d*\.js$/.test(f)), wraps = {};
  for (const f of files) { const n = (read(f).match(/const _\w+ = afterRender;/g) || []).length; if (n) wraps[f] = n; }
  const total = Object.values(wraps).reduce((a, b) => a + b, 0);
  assert.ok(total === 0, `أغلفة afterRender ${total} > 0 (B13: حُوّلت كلها إلى السجل): استخدم hookOn("afterRender", fn, key) بدل الغلاف`);
  for (const f of Object.keys(wraps)) assert.ok(+(f.match(/\d+/) || [0])[0] < 256, `${f}: غلاف afterRender جديد بعد v256؛ استخدم hookOn`);
});

test("SEC-13: reqFileOk يقبل مجلد الطلب ومرفقات البوابة/الزيارات في نطاق القسم فقط", () => {
  const r = { id: "11111111-1111-1111-1111-111111111111", dept: "com_m" };
  const c = ctx();
  assert.equal(c.reqFileOk(r, r.id + "/1.jpg"), true);
  assert.equal(c.reqFileOk(r, "portal/acc-1/a1b2.pdf"), true);
  assert.equal(c.reqFileOk(r, "visits/2026/x.jpg"), true);
  for (const bad of ["22222222-2222-2222-2222-222222222222/1.jpg", r.id + "/../x/1.jpg", "/etc/x", "portal/a/../../b.pdf", "", null, "portal/a/b/c.pdf", "a\\b"]) assert.equal(c.reqFileOk(r, bad), false, String(bad));
  assert.equal(c.reqFileOk({ ...r, dept: "daw_w" }, r.id + "/1.jpg"), false, "طلب قسم آخر");
  const all = ctx({ S: { me: { dept: "all" } } }); assert.equal(all.reqFileOk({ ...r, dept: "daw_w" }, r.id + "/1.jpg"), true);
  const ctl = ctx({ S: { me: { dept: "ctl_com" } }, DP: { depts: [{ code: "com_m", parent: "ctl_com" }, { code: "ext_aid", parent: "ctl_ext" }] } });
  assert.equal(ctl.reqFileOk(r, r.id + "/1.jpg"), true); assert.equal(ctl.reqFileOk({ ...r, dept: "ext_aid" }, r.id + "/1.jpg"), false);
  const a11 = read("add11.js");
  assert.match(a11, /F = r\.files\.filter\(p => reqFileOk\(r, p\)\)/); assert.match(a11, /F\.map\(p => sb\.storage\.from\("requests"\)\.createSignedUrl/);
  assert.ok(!/r\.files\.map\(p => sb\.storage/.test(a11), "روابط موقّعة بلا فحص");
});

test("ARC-03: كاشف catch الصامت يشمل الصفحات المستقلة، ولا catch فارغة إطلاقًا (152 → 0): كل catch تسجّل الخطأ أو تعلّل التجاهل داخلها", () => {
  const X = require("./silent-catch.js");
  for (const p of ["portal.html", "sermon.html", "verify.html"]) assert.ok(X.files().includes(p), p);
  const files = [...X.files()], n = files.reduce((a, f) => a + (fs.readFileSync(path.join(ROOT, f), "utf8").match(/catch\s*(?:\(\s*[\w$]*\s*\))?\s*\{\s*\}/g) || []).length, 0);
  assert.equal(n, 0, `catch فارغة ${n} (قفل ARC-03 = 0): سجّل الخطأ عبر logErr أو اكتب تعليلًا داخل الكتلة`);
  const all = files.map(f => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  assert.ok((all.match(/logErr\("add\d+:\d+", e\)/g) || []).length >= 46, "مواضع منطق الواجهة تسجّل عبر logErr");
  assert.ok(!/catch\s*(?:\(\s*[\w$]*\s*\))?\s*\{\s*\/\*\s*\*\/\s*\}/.test(all), "تعليق فارغ ليس تعليلًا");
});

test("QA-02 وQA-04: وظيفة e2e في CI بـPlaywright ثابت الإصدار، والسكربت يغطي كل الشاشات بعرضين ويولّد الأطلس", () => {
  const w = fs.readFileSync(path.join(ROOT, ".github/workflows/check.yml"), "utf8");
  assert.match(w, /\n  e2e:\n/); assert.match(w, /playwright@1\.63\.0/); assert.match(w, /playwright install --with-deps chromium/);
  assert.match(w, /PW: \/tmp\/pw\/node_modules\/playwright\n\s+run: node tools\/e2e\/ci-smoke\.e2e\.js/); assert.match(w, /timeout-minutes: 10/);
  const s = fs.readFileSync(path.join(ROOT, "tools/e2e/ci-smoke.e2e.js"), "utf8");
  assert.match(s, /Object\.keys\(TITLES\)/); assert.match(s, /"1440,390"/); assert.match(s, /atlas\.json/); assert.match(s, /atlas\.html/);
  assert.match(s, /process\.env\.PW \|\|/); assert.match(s, /الشاشة فارغة/); assert.match(s, /طلبات شبكة خارجية/);
});

test("ARC-02 (B13): التحويل إلى pre/chain يطابق ترتيب سلسلة الأغلفة القديمة حرفيًا، ولا غلاف ولا إعادة تعريف لـ afterRender في أي وحدة", () => {
  // سلسلة قديمة مُحاكاة: ثلاثة أغلفة {pre; prev; post} فوق أساس فيه hook أصلي
  const legacy = [], c1 = ctx();
  vm.runInContext(`hookOn("afterRender", v => L.push("native:" + v));
    let ar = function(v){ hookRun("afterRender", v); };
    for (const i of [1, 2, 3]) { const p = ar; ar = function(v){ L.push("pre" + i); p(v); L.push("post" + i); }; }
    ar("x");`, Object.assign(c1, { L: legacy }));
  const now = [], c2 = ctx();
  vm.runInContext(`hookOn("afterRender", v => L.push("native:" + v));
    for (const i of [1, 2, 3]) { hookOn("afterRender:pre", v => L.push("pre" + i), "k" + i + ":pre"); hookOn("afterRender:chain", v => L.push("post" + i), "k" + i); }
    hookRunRev("afterRender:pre", "x"); hookRun("afterRender", "x"); hookRun("afterRender:chain", "x");`, Object.assign(c2, { L: now }));
  assert.deepEqual(now, legacy);
  assert.deepEqual(legacy, ["pre3", "pre2", "pre1", "native:x", "post1", "post2", "post3"]);
  for (const f of fs.readdirSync(MOD).filter(f => /^add\d*\.js$/.test(f))) {
    const t = read(f); assert.ok(!/(^|[^.\w])afterRender\s*=(?!=)/.test(t.replace(/typeof afterRender === "function"/g, "")), `${f}: إعادة تعريف afterRender؛ استخدم hookOn("afterRender:chain", fn, key)`); }
});


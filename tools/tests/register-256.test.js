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
  assert.ok((all.match(/logErr\("add\d+:\d+", e\)/g) || []).length >= 40, "مواضع منطق الواجهة تسجّل عبر logErr");
  assert.ok(!/catch\s*(?:\(\s*[\w$]*\s*\))?\s*\{\s*\/\*\s*\*\/\s*\}/.test(all), "تعليق فارغ ليس تعليلًا");
});

test("QA-02 وQA-04: وظيفة e2e في CI بـPlaywright ثابت الإصدار، والسكربت يغطي كل الشاشات بعرضين ويولّد الأطلس", () => {
  const w = fs.readFileSync(path.join(ROOT, ".github/workflows/check.yml"), "utf8");
  assert.match(w, /\n  e2e:\n/); assert.match(w, /ci-browser\.sh chromium/); assert.match(w, /ci-browser\.sh webkit/); assert.match(w, /ENGINE: webkit/); assert.match(require("node:fs").readFileSync(require("node:path").join(__dirname, "../ci-browser.sh"), "utf8"), /playwright@1\.63\.0/);
  assert.match(w, /PW: \/tmp\/pw\/node_modules\/playwright\n\s+run: \|\n\s+set -e\n\s+ATLAS=\/tmp\/atlas node tools\/e2e\/ci-smoke\.e2e\.js\n\s+node tools\/e2e\/ci-smoke-negative\.e2e\.js\n\s+node tools\/e2e\/role-matrix\.e2e\.js/); assert.match(w, /timeout-minutes: 10/);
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


/* ARC-02 (B14، 10/12/2026): بقية السلاسل boot9 وpriorities وpalAll (100 غلاف) صارت سجلًا. ترتيب السلسلة القديمة (من البناء قبل التحويل، 34eff6e)
   مثبّت هنا، والبناء الحالي يجب أن يسجّل الحلقات بالترتيب نفسه حرفيًا. الإثبات الحي في المتصفح: tools/e2e/arc02-order.e2e.js */
const LEGACY_ORDER = {
  boot9: "_boot9b _boot9s _boot9x _boot9h _boot9n _boot9q _boot9w _boot9xl22 _boot9a _boot9nf24 _boot9c25 _boot9r28 _boot9v29 _boot9tkr30 _boot9s49 _boot9s50b _boot9s53 _boot9s54 _boot959 _boot961 _boot9s72 _boot9s73 _boot960 _boot70 _boot9101 _boot9h185 _boot9s188 _boot9kt _boot9300",
  priorities: "_prio15 _prio17 _prio18 _prio23 _prio25 _prio28 _prio29 _prio30 _prio34 _prio37 _prio39 _prio49 _prio50s _prio53 _prio53s _prio54 _prio58 _prio72 _prio85 _prio93 _prio97 _prio87 _prio91 _prio101 _prio187 _prio188 _prio200",
  palAll: "_palAll2 _palAll9 _palAll11 _palAll12 _palAll14 _palAll15 _palAll15q _palAll17 _palAll18 _palAll23 _palAll25 _palAll26 _palAll27 _palAll28 _palAll29 _palAll58 _palAll97 _palAll206 _palAll211 _palAll216 _palAll217 _palAll220 _palAll221 _palAll231 _palAll232 _palAll233 _palAll235 _palAll235b _palAll246 _palAll254 _palAll255 _palAll290 _palAll281" };

test("ARC-02 (B14): لا غلاف ولا إعادة تعريف لـ boot9/priorities/palAll، والبناء يسجّل حلقاتها بترتيب السلسلة القديمة حرفيًا", () => {
  for (const f of fs.readdirSync(MOD).filter(f => /^add\d*\.js$/.test(f))) { const t = read(f);
    for (const n of ["boot9", "priorities", "palAll"]) {
      assert.ok(!new RegExp(`(^|[^.\\w])${n}\\s*=(?!=)`).test(t), `${f}: إعادة تعريف ${n}؛ استخدم hookOn("${n}", fn, key)`);
      assert.ok(!new RegExp(`=\\s*${n}\\s*;`).test(t), `${f}: حفظ ${n} لغلافها`); } }
  assert.match(read("add.js"), /function boot9\(\)\{[^\n]*hookRun\("boot9"\); \}/);
  assert.match(read("add.js"), /function palAll\(\)\{ return hookPipe\("palAll", palBase\); \}/);
  assert.match(read("add15.js"), /function priorities\(\)\{ return hookPipe\("priorities", prioBase\); \}/);
  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  for (const [n, want] of Object.entries(LEGACY_ORDER)) {
    const got = [...app.matchAll(new RegExp(`hookOn\\("${n}",[\\s\\S]*?"add\\d+:(_\\w+)"`, "g"))].map(m => m[1]).join(" ");
    assert.equal(got, want, `ترتيب ${n} في app.js يخالف السلسلة القديمة`); }
});

test("ARC-02 (B14): hookPipe يطابق سلسلة أغلفة التحويل القديمة حرفيًا (الترتيب، الناتج، بوابة التخزين المؤقت)، وhook يرمي لا يكسر البقية", () => {
  const run = code => { const L = [], c = ctx(); vm.runInContext(code, Object.assign(c, { L })); return { L, c }; };
  /* القديم: أساس ثم أغلفة A = prev(); push؛ والثالث غلاف تخزين مؤقت يتجاوز ما تحته عند تطابق التوقيع */
  const legacy = run(`let base = () => { L.push("base"); return ["b"]; }, pal = base, sig = 1; const C = { cache:null, sig:0 };
    for (const i of [1, 2]) { const p = pal; pal = () => { const A = p(); L.push("h" + i); A.push(i); return A; }; }
    { const p = pal; pal = () => { const s = sig; if (C.cache && C.sig === s) return C.cache; const A = p(); L.push("memo"); C.cache = A; C.sig = s; return A; }; }
    for (const i of [4, 5]) { const p = pal; pal = () => { const A = p().filter(x => x !== 2); L.push("h" + i); A.push(i); return A; }; }
    this.R = [pal(), pal()]; sig = 2; this.R.push(pal());`);
  const now = run(`const C = { cache:null, sig:0 }; let sig = 1; const base = () => { L.push("base"); return ["b"]; };
    for (const i of [1, 2]) hookOn("p", A => { L.push("h" + i); A.push(i); return A; }, "k" + i);
    hookOn("p", A => { L.push("memo"); C.cache = A; C.sig = C.s1; return A; }, "m", { gate:() => { const s = C.s1 = sig; return C.cache && C.sig === s ? C.cache : undefined; } });
    for (const i of [4, 5]) hookOn("p", A0 => { const A = A0.filter(x => x !== 2); L.push("h" + i); A.push(i); return A; }, "k" + i);
    this.R = [hookPipe("p", base), hookPipe("p", base)]; sig = 2; this.R.push(hookPipe("p", base));`);
  assert.deepEqual(now.L, legacy.L);
  assert.deepEqual(JSON.parse(JSON.stringify(now.c.R)), JSON.parse(JSON.stringify(legacy.c.R)));
  assert.deepEqual(legacy.L, ["base", "h1", "h2", "memo", "h4", "h5", "h4", "h5", "base", "h1", "h2", "memo", "h4", "h5"]);
  /* boot9: أساس ثم post بترتيب التسجيل */
  const b0 = run(`let b = () => L.push("base"); for (const i of [1, 2, 3]) { const p = b; b = () => { p(); L.push("p" + i); }; } b();`);
  const b1 = run(`for (const i of [1, 2, 3]) hookOn("boot9", () => L.push("p" + i), "b" + i); L.push("base"); hookRun("boot9");`);
  assert.deepEqual(b1.L, b0.L);
  /* hook يرمي: يُسجَّل ويُتجاوز ويستمر الباقي على الناتج السابق */
  const e = run(`hookOn("q", A => { A.push(1); return A; }, "a"); hookOn("q", () => { throw new Error("x"); }, "bad"); hookOn("q", A => { A.push(3); return A; }, "c"); this.R = hookPipe("q", () => []);`);
  assert.deepEqual([...e.c.R], [1, 3]); assert.deepEqual(e.c.logged, ["hook:q:bad:x"]);
});

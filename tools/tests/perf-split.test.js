// PERF31-1: السكربت الكبير خارج HTML في app.js مؤجَّلًا، ورقم الإصدار ?v= بصمة محتواه، وsupabase-js مؤجَّل قبله (الترتيب نفسه)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), crypto = require("node:crypto");
test("index.html بلا سكربت مضمَّن كبير، وapp.js بالبصمة نفسها، والترتيب supabase ← app ← brand كلها defer", () => {
  const h = fs.readFileSync(require.resolve("../../index.html"), "utf8");
  const js = fs.readFileSync(require.resolve("../../app.js"), "utf8");
  assert.ok(![...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].some(m => m[1].length > 100000), "لا سكربت مضمَّن كبير");
  const v = crypto.createHash("sha256").update(js).digest("hex").slice(0, 10);
  const tags = [...h.matchAll(/<script src="([^"]+)"[^>]*>/g)].map(m => m[0]);
  assert.equal(tags.length, 3);
  assert.match(tags[0], /src="\/vendor\/supabase-js@[\d.]+\/supabase\.js"[^>]* defer>/);
  assert.equal(tags[1], `<script src="app.js?v=${v}" data-more="app-more.js?v=${crypto.createHash("sha256").update(fs.readFileSync(require.resolve("../../app-more.js"))).digest("hex").slice(0, 10)}" defer data-need>`);
  assert.match(tags[2], /brand\/brand\.js" data-app="injaz" defer>/);
  assert.match(js, /SB_URL=/);
});

test("PERF31: loadWq بلا actions (تُجلب عند فتح الكتاب)، وكل عمود آخر في القائمة، ولا مستهلك لـactions خارج نافذة الكتاب", () => {
  const src = f => fs.readFileSync(require.resolve("../../src/modules/" + f), "utf8");
  const a17 = src("add17.js"), a79 = src("add79.js");
  const cols = a17.match(/const WQ_COLS = "([^"]+)"/)[1].split(",");
  assert.ok(!cols.includes("actions")); for (const c of ["id", "no", "subj", "body", "dir", "doc_date", "refs", "parent", "approval", "act_ok"]) assert.ok(cols.includes(c), c);
  assert.doesNotMatch(a17, /from\("watheqa_docs"\)\.select\("\*"\)/);
  assert.match(a79, /function wqFormBase\(id\)\{ const w = wqById\(id\); wqForm0\(id\); if \(w && w\.actions === undefined\) wqLoadActions\(w\)/);
  const users = fs.readdirSync(require.resolve("../../src/modules/add17.js").replace(/add17\.js$/, "")).filter(f => f.endsWith(".js") && /\bw\.actions\b|wqActSnip\(/.test(src(f)));
  assert.deepEqual(users.sort(), ["add17.js", "add465.js", "add62.js", "add79.js"], "add17: الجلب نفسه، add465: دفعة واحدة لما ينتظر الرد وحده، add62/add79: نافذة الكتاب");
});

const NPM = process.env.NPM_TOOLS || "/tmp/eb"; process.env.ESBUILD_PATH ||= require("node:path").join(fs.existsSync(NPM + "/node_modules/acorn") ? NPM : "/opt/npm-tools", "node_modules/esbuild");
const vm = require("node:vm"), { split, candidates } = require("../../src/split.js");
test("D-01: النواة أقل من 250 ك.ب بعد gzip", () => {
  const n = require("node:zlib").gzipSync(fs.readFileSync(require.resolve("../../app.js"))).length;
  assert.ok(n < 250 * 1024, `النواة ${n} بايت: شغّل node tools/perf/cold.js ثم أعد البناء`);
});
/* يشغّل الكود كما هو، ثم مقسَّمًا بنقل كل ما يمكن نقله والملف الثاني بعد النواة */
function runs(code) {
  const res = [], cold = new Set(candidates(code).map(c => c.key)), { core, more, moved } = split(code, cold);
  const go = files => { const log = []; let ctx; const el = {};
    ctx = vm.createContext({ setTimeout() {}, log, performance: { mark() {} }, navigator: {}, addEventListener() {}, document: { currentScript: { dataset: { more: "m.js" } }, createElement: () => el, head: { appendChild() {} } }, showStartupAssetError() { log.push("overlay"); } });
    files.forEach(f => vm.runInContext(f, ctx)); vm.runInContext("main()", ctx); return JSON.stringify(log); };
  res.push(go([code]), go([core, more])); return { res, moved, core, more };
}
test("D-01: التقسيم لا يغيّر النتيجة: التغليف، النداء الذاتي بعد التغليف، المتغيرات المحيطة، this، async، المولّدات", () => {
  const pad = "/* " + "x".repeat(80) + " */";
  const code = `"use strict";const T=3;let N=0;
function fact(n){${pad}return n<2?1:n*fact(n-1)}{const old=fact;fact=function(n){${pad}N++;return old(n)}}
function outer(q){${pad}{let T=5;N+=T}return T+q}
const o={k:2,m(a,b=4){${pad}return this.k*a+b},get g(){${pad}return this.k+1},f:function(){${pad}return arguments.length}};
function mk(z){const h=v=>{${pad}return v+z};return h}
function P(a){${pad}this.a=a}P.prototype.v=function(){${pad}return this.a};
const s1=(a,b)=>{${pad}return a-b},s2=(a,b)=>{${pad}return b-a};
function*gen(n){${pad}for(let i=0;i<n;i++)yield i}
async function as(x){${pad}return x+1}
function argc(a,b){${pad}return arguments.length}
class K{constructor(){this.r=7}q(){${pad}return this.r}}
function rec(){${pad}try{throw 1}catch(T){return T}}
function main(){log.push(fact(5),N,outer(1),N,o.m(3),o.g,o.f(1,2,3),mk(4)(5),new P(9).v(),s1(5,3),s2(5,3),[...gen(3)],as(1)instanceof Promise,argc(1),argc.length,new K().q(),rec())}`;
  const { res, moved } = runs(code); assert.ok(moved >= 12, "نُقل " + moved);
  assert.equal(res[1], res[0]);
});
test("D-01: مفتاح القائمة لا يتغير بتغير الأسماء المحلية، ويتغير بتغير الأسماء العامة", () => {
  const k = c => candidates(c)[0].key;
  assert.equal(k("function f(a,b){return go(a)+b.x}"), k("function f(t,e){return go(t)+e.x}"));
  assert.notEqual(k("function f(a){return go(a)}"), k("function f(a){return go2(a)}"));
});
test("D-01: انقطاع قبل وصول الملف الثاني يظهر رسالة وإعادة محاولة ولا يصمت", () => {
  /* الإقلاع ينتظر البقية إن كانت محفوظة في الجهاز (دون اتصال)، ولا ينتظرها في أول زيارة */
  assert.match(fs.readFileSync(require.resolve("../../src/base/index.html"), "utf8"), /async function boot\(\)\{[^}]*if\(typeof \$R!=="undefined"\)await \$R;/);
  const { core } = split('"use strict";function main(){return 1/* ' + "x".repeat(90) + " */}", new Set(candidates('"use strict";function main(){return 1/* ' + "x".repeat(90) + " */}").map(c => c.key)));
  const seen = [], tags = [];
  const ctx = vm.createContext({ setTimeout() {}, performance: { mark() {} }, navigator: {}, addEventListener() {}, document: { createElement: () => ({}), head: { appendChild(x) { tags.push(x); } } }, showStartupAssetError: (m, retry) => seen.push(retry) });
  vm.runInContext(core, ctx); assert.throws(() => vm.runInContext("main()", ctx), /app-more/); assert.equal(seen.length, 0, "ما دام يُحمَّل لا رسالة");
  tags[0].onerror(); assert.throws(() => vm.runInContext("main()", ctx), /app-more/); assert.equal(typeof seen[0], "function"); seen[0](); assert.equal(tags.length, 2);
  /* بدء الجلسة ينتظر البقية دائمًا، ولا eval في المحمّل */
  assert.match(fs.readFileSync(require.resolve("../../src/modules/add81.js"), "utf8"), /async function startUser\(session\)\{\s*(?:\/\*[^\n]*\n\s*)?if\(typeof \$P!=="undefined"&&!await \$P\)/);
  assert.ok(!/eval\)|XMLHttpRequest/.test(core));
});
test("v687: دوال الفتح في النواة لا في app-more.js (تُطلب قبل وصوله)", () => {
  const core = require("node:fs").readFileSync(require.resolve("../../src/app.js"), "utf8");
  for (const n of ["authLock", "authFetch", "isRead", "readFetch", "within", "bootPing", "bootKept"]) { const at = core.search(new RegExp(`[^\\w$]${n}=`)); assert.ok(at >= 0, n); assert.doesNotMatch(core.slice(at, at + n.length + 40), /\$L\(/, n); }
  for (const n of ["bootWait", "lcRead"]) { const at = core.indexOf(`function ${n}(`); assert.ok(at >= 0, n); assert.doesNotMatch(core.slice(at, at + 60), /\$L\(/, n); }
});

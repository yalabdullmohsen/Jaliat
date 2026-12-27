// v761 (أمر يوسف 27/12/2026): التحديث إجباري. لا نسخة تبقى قديمة، ولا دوران، ولا يُقطع عمل من خطوات.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const js = fs.readFileSync(path.join(__dirname, "../../src/modules/add463.js"), "utf8");
async function mk(o = {}){ const X = { now:1e12, re:0, bar:"", drawer:false, files:[], ask:[], fields:[], media:[], store:{ ...(o.store || {}) }, later:[], every:[], change:null };
  const B = { setAttribute(){}, set innerHTML(v){ X.bar = v; }, get innerHTML(){ return X.bar; } };
  const D = { hidden:!!o.hidden, addEventListener(){}, createElement:() => B, body:{ appendChild(){} }, querySelector:q => /dialog/.test(q) && (X.ask.length || X.dialog) ? {} : null,
    querySelectorAll:q => /type=file\]$/.test(q) ? X.files : /audio/.test(q) ? X.media : /^dialog/.test(q) ? X.ask : X.fields };
  X.win = { fetch:() => new Promise((ok, no) => { X.done = ok; X.fail = no; }) };
  const worker = { controller:o.ctl === false ? null : {}, addEventListener:(k, f) => { X.change = f; }, getRegistration:async () => ({ active:{}, update:async () => {} }) };
  X.U = new Function("navigator", "document", "location", "Date", "$", "window", "setTimeout", "setInterval", "clearInterval", "sessionStorage", "localStorage", "addEventListener", "esc", "isRead", js + ";return{UPD,updTick}")(
    { serviceWorker:worker }, D, { reload:() => X.re++ }, { now:() => X.now }, q => q === "#drawer" ? { hidden:!X.drawer } : B, X.win, (f, ms) => X.later.push([f, X.now + ms]), f => X.every.push(f), () => {},
    { getItem:k => X.store[k] ?? null, setItem:(k, v) => { X.store[k] = v; } }, { getItem:k => X.store[k] ?? null, setItem:(k, v) => { X.store[k] = v; } }, () => {}, x => x, (u, q) => /_list/.test(u));
  X.pass = ms => { for (const end = X.now + ms; X.now < end;) { X.now += 1000; for (const l of X.later.splice(0)) if (l[1] <= X.now) l[0](); else X.later.push(l); if (X.U.UPD.t !== 0 || X.U.UPD.at) if (X.every.length > 1) X.U.updTick(); } }; await null; await null; return X; }
test("المتاحة تتحدث فورًا، ظاهرة أو مخفية", async () => { for (const hidden of [false, true]) { const X = await mk({ hidden }); X.change(); X.pass(1000); assert.equal(X.re, 1); } });
test("أول تثبيت ليس تحديثًا، وما بعده تحديث ولو بقيت الصفحة مفتوحة", async () => {
  let X = await mk({ ctl:false }); X.change(); X.pass(5000); assert.equal(X.re, 0); X.change(); X.pass(2000); assert.equal(X.re, 1, "النشر الثاني");
  X = await mk({ ctl:false, store:{ "sw-on":"1" } }); X.change(); X.pass(2000); assert.equal(X.re, 1, "صفحة فُتحت بتحديث قسري وعاملها موجود"); });
test("من يكتب يُمهل ثلاث دقائق ثم تتحدث، ومن أرفق ملفًا ولو بعد العدّاد عشرًا", async () => {
  let X = await mk(); X.drawer = true; X.change(); assert.match(X.bar, /3:00/); assert.doesNotMatch(X.bar, /<button/); X.pass(170e3); assert.equal(X.re, 0); X.pass(15e3); assert.equal(X.re, 1);
  X = await mk(); X.drawer = true; X.change(); X.pass(60e3); X.files = [{ files:[1] }]; X.pass(200e3); assert.equal(X.re, 0); assert.match(X.bar, /يُرفق من جديد/); X.pass(400e3); assert.equal(X.re, 1);
  X = await mk(); X.ask = [{ value:"سبب", defaultValue:"" }]; X.change(); X.pass(300e3); assert.equal(X.re, 0, "نص السؤال لا يُستعاد"); X.pass(400e3); assert.equal(X.re, 1);
  for (const k of [{ fields:[{ value:"نص", defaultValue:"" }] }, { media:[{ paused:false }] }, { dialog:1 }]) { X = await mk(); Object.assign(X, k); X.change(); X.pass(60e3); assert.equal(X.re, 0, JSON.stringify(k)); X.pass(180e3); assert.equal(X.re, 1); } });
test("عمل من خطوات متتابعة لا يُقطع بين خطوتين، والقراءة لا تؤخر التحديث", async () => {
  const X = await mk(); void X.win.fetch("/rest/v1/acts", { method:"POST" }); X.change();
  for (let i = 0; i < 6; i++) { X.pass(20e3); assert.equal(X.re, 0, "خطوة " + i); X.done({}); await null; await null; X.pass(3000); assert.equal(X.re, 0, "بين الخطوات"); void X.win.fetch("https://graph.microsoft.com/x", { method:"PUT" }); }
  X.fail(new Error("x")); await null; await null; X.pass(9000); assert.equal(X.re, 1);
  const Y = await mk(); void Y.win.fetch("/rest/v1/rpc/coord_list", { method:"POST" }); void Y.win.fetch("/a"); Y.change(); Y.pass(1000); assert.equal(Y.re, 1); });
test("كتابة لا تنتهي لا تُبقي النسخة قديمة إلى الأبد", async () => { const X = await mk(); void X.win.fetch("/x", { method:"POST" }); X.change(); X.pass(12 * 6e4); assert.equal(X.re, 0); X.pass(3 * 6e4); assert.equal(X.re, 1); });
test("لا دوران: تحديث واحد في خمس دقائق، والثاني يُطبَّق بعدها", async () => { const X = await mk({ store:{ "upd-at":String(1e12 - 20e3) } }); X.change(); X.pass(200e3); assert.equal(X.re, 0); X.pass(90e3); assert.equal(X.re, 1); });

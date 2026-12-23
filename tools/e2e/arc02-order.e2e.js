// ARC-02 (B14): إثبات تطابق ترتيب التنفيذ بعد تحويل أغلفة boot9 وpriorities وpalAll إلى سجل hooks.
// يشغّل البناء القديم (OLD=<مجلد نسخة قبل التحويل مبنية>) والبناء الحالي في متصفح حقيقي ببيانات اصطناعية (seed.js وfake.js) ولدورين،
// ويسجّل لكل سلسلة تسلسل استدعاءات الدوال التي تستدعيها حلقاتها (بتغليف مؤقت لخصائص window) وتسلسل طلبات sb، ومخرجاتها كاملة؛
// ثم يقارن القديم بالجديد حرفيًا. palAll تُستدعى مرتين لتغطية مسار التخزين المؤقت (البوابة).
// التشغيل: OLD=/tmp/old-build node tools/e2e/arc02-order.e2e.js   (ROLES=u1,u5 افتراضيًا: مدير ومحرر)
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const NEW = path.join(__dirname, "..", ".."), OLD = process.env.OLD, ROLES = (process.env.ROLES || "u1,u5").split(",");
if (!OLD || !fs.existsSync(path.join(OLD, "app.js"))) { console.error("OLD=<مجلد البناء القديم> مطلوب"); process.exit(2); }
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
/* أسماء الدوال المستدعاة داخل حلقات السلاسل الثلاث (من المصدر الحالي) */
const SRC = fs.readdirSync(path.join(NEW, "src/modules")).filter(f => /^add\d*\.js$/.test(f)).map(f => fs.readFileSync(path.join(NEW, "src/modules", f), "utf8")).join("\n");
const NAMES = {};
for (const ch of ["boot9", "priorities", "palAll"]) {
  const ids = new Set();
  for (const m of SRC.matchAll(new RegExp(`hookOn\\("${ch}", [\\s\\S]*?"add\\d+:_\\w+"`, "g"))) for (const x of m[0].matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) ids.add(x[1]);
  NAMES[ch] = [...ids].filter(x => !/^(if|for|while|switch|function|return|catch|typeof|hookOn|setTimeout|setInterval|Promise|Set|Map|String|Number|Array|Object|Date|RegExp|Boolean|async)$/.test(x)).sort();
}
const serve = root => new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
    r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0, () => res(s)); });
async function probe(b, root, uid){
  const srv = await serve(root), base = `http://127.0.0.1:${srv.address().port}`, errs = [];
  const ctx = await b.newContext({ bypassCSP:true, viewport: { width: 1440, height: 900 }, serviceWorkers: "block", locale: "ar", timezoneId: "Asia/Kuwait" });
  await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status: 200, contentType: /\.css(\?|$)|fonts\.googleapis/.test(rt.request().url()) ? "text/css" : "text/javascript", body: "" }));
  await ctx.addInitScript(uid => { localStorage.setItem("uid", uid); localStorage.setItem(`jl-last-seen:${uid}`, "2026-12-01T00:00:00Z"); localStorage.setItem(`start91:${uid}`, "1"); sessionStorage.setItem("sri-retry", "1"); }, uid);
  await ctx.addInitScript({ path: path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof TITLES === "object" && typeof go === "function", null, { timeout: 20000 }); await p.waitForTimeout(2500);
  const out = await p.evaluate(NAMES => {
    const ser = v => JSON.stringify(v, (k, x) => typeof x === "function" ? "fn" : x);
    const trace = (ch, run) => { const L = [], keep = {};
      for (const n of NAMES[ch]) if (typeof window[n] === "function") { const f = keep[n] = window[n]; try { window[n] = function(){ L.push(n); return f.apply(this, arguments); }; } catch (_) { /* خاصية غير قابلة للكتابة */ } }
      const c0 = (window.__DB.calls || []).length; let r, err = null;
      try { r = run(); } catch (e) { err = String(e && e.message || e); }
      for (const n in keep) try { window[n] = keep[n]; } catch (_) { /* لا شيء */ }
      return { calls: L.join(" "), sb: (window.__DB.calls || []).slice(c0).map(c => ser(c)).join("\n"), out: ser(r), err }; };
    const R = {};
    R.priorities = trace("priorities", () => priorities());
    R.palAll1 = trace("palAll", () => palAll()); R.palAll2 = trace("palAll", () => palAll());
    S.view = "home"; R.boot9 = trace("boot9", () => boot9());
    return R;
  }, NAMES);
  await p.waitForTimeout(1500);
  out.boot9.sbAsync = await p.evaluate(() => (window.__DB.calls || []).length);
  await ctx.close(); srv.close(); out.errs = errs; return out;
}
(async () => {
  const b = await chromium.launch(), fails = [], rep = [];
  for (const uid of ROLES) {
    const o = await probe(b, OLD, uid), n = await probe(b, NEW, uid);
    for (const ch of ["priorities", "palAll1", "palAll2", "boot9"]) for (const k of ["calls", "sb", "out", "err"]) {
      if (o[ch][k] !== n[ch][k]) fails.push(`${uid}/${ch}/${k}: يختلف\n  قديم: ${String(o[ch][k]).slice(0, 300)}\n  جديد: ${String(n[ch][k]).slice(0, 300)}`); }
    const ne = n.errs.filter(e => !o.errs.includes(e)); if (ne.length) fails.push(`${uid}: أخطاء JS جديدة: ${ne.slice(0, 3).join(" | ")}`);
    rep.push(`${uid}: priorities ${JSON.parse(n.priorities.out || "[]").length} بندًا و${n.priorities.calls.split(" ").filter(Boolean).length} استدعاء؛ palAll ${JSON.parse(n.palAll1.out || "[]").length} عنصرًا و${n.palAll1.calls.split(" ").filter(Boolean).length}/${n.palAll2.calls.split(" ").filter(Boolean).length} استدعاء (بناء/مخزن)؛ boot9 ${n.boot9.calls.split(" ").filter(Boolean).length} استدعاء متزامن و${n.boot9.sb.split("\n").filter(Boolean).length} طلب sb متزامن`);
  }
  await b.close();
  if (fails.length) { console.error("FAIL arc02-order\n" + fails.join("\n")); process.exit(1); }
  console.log("PASS arc02-order: الترتيب والمخرجات متطابقة حرفيًا بين القديم والجديد\n" + rep.join("\n"));
})().catch(e => { console.error(e); process.exit(1); });

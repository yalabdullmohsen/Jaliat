// QA-02 (v256): اختبار متصفح سريع ومستقر داخل CI ببيانات اصطناعية (seed.js وfake.js، بلا شبكة): يفتح الواجهة بدور المدير ويمر على
// كل الشاشات المعرّفة في TITLES على 1440 و390، ويفشل عند أي خطأ JavaScript، أو شاشة ترمي، أو شاشة فارغة، أو طلب شبكة خارجي.
// QA-04 (أطلس الشاشات): مع ATLAS=<مجلد> يحفظ صورة لكل شاشة وعرض، وatlas.json (الشاشة، العنوان، العرض، الملف، عدد العناصر، الزمن)
// وatlas.html للتصفح. التشغيل: node tools/e2e/ci-smoke.e2e.js   |   ATLAS=/tmp/atlas node tools/e2e/ci-smoke.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), ATLAS = process.env.ATLAS || "";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json", ".woff2": "font/woff2" };
const WIDTHS = (process.env.WIDTHS || "1440,390").split(",").map(Number);
if (ATLAS) fs.mkdirSync(ATLAS, { recursive: true });
(async () => {
  const t0 = Date.now();
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
      r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], atlas = [], ext = new Set();
  for (const w of WIDTHS) {
    const ctx = await b.newContext({ viewport: { width: w, height: w > 600 ? 900 : 844 }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", timezoneId: "Asia/Kuwait" });
    /* لا شبكة خارجية: المكتبات الخارجية فارغة، والخطوط لا تُطلب؛ seed.js وfake.js يقدّمان sb */
    await ctx.route(u => !u.href.startsWith(base), rt => { const u = rt.request().url(); if (!/supabase|jsdelivr|fonts\.g|gstatic|tile\.openstreetmap\.org/.test(u)) ext.add(u.split("?")[0]);
      return /\.css(\?|$)|fonts\.googleapis/.test(u) ? rt.fulfill({ status: 200, contentType: "text/css", body: "" }) : rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }); });
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); let cur = "boot";
    p.on("pageerror", e => errs.push(`${w}/${cur}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|RangeError|Assignment to constant/.test(m.text())) errs.push(`${w}/${cur}: ${m.text().slice(0, 200)}`); });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof TITLES === "object" && typeof go === "function", null, { timeout: 15000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => document.getElementById("tg")?.remove());
    const views = await p.evaluate(() => Object.keys(TITLES));
    if (views.length < 30) errs.push(`${w}: عدد الشاشات ${views.length} أقل من المتوقع`);
    for (const v of views) {
      cur = v; const s = Date.now();
      const thrown = await p.evaluate(v => { try { closeDrawer?.(); } catch (_) { /* لا درج */ } try { go(v); return null; } catch (e) { return String(e && e.message || e); } }, v);
      if (thrown) errs.push(`${w}/${v}: go رمى ${thrown}`);
      await p.waitForTimeout(260);
      const st = await p.evaluate(() => { const el = document.getElementById("view"); return { n: el ? el.querySelectorAll("*").length : 0, txt: (el?.innerText || "").trim().length, title: document.getElementById("title")?.innerText || "" }; });
      if (!st.n && !st.txt) errs.push(`${w}/${v}: الشاشة فارغة`);
      if (ATLAS) { const file = `${v}-${w}.png`; await p.screenshot({ path: path.join(ATLAS, file) }); atlas.push({ view: v, title: st.title.split("\n")[0], width: w, file, nodes: st.n, ms: Date.now() - s }); }
    }
    await ctx.close();
  }
  await b.close(); srv.close();
  if (ext.size) errs.push("طلبات شبكة خارجية غير متوقعة: " + [...ext].slice(0, 5).join(" "));
  if (ATLAS) {
    fs.writeFileSync(path.join(ATLAS, "atlas.json"), JSON.stringify({ at: new Date().toISOString(), widths: WIDTHS, screens: atlas }, null, 1));
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const views = [...new Set(atlas.map(a => a.view))];
    fs.writeFileSync(path.join(ATLAS, "atlas.html"), `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>أطلس شاشات إنجاز</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;background:#faf7f0;color:#1d2b24}h1{font-size:22px}.v{margin:28px 0;border-top:1px solid #d8d0bd;padding-top:12px}.v h2{font-size:17px;margin:0 0 8px}.row{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}figure{margin:0}img{border:1px solid #d8d0bd;max-width:100%}figcaption{font-size:12px;color:#6b6b6b}.w1440 img{width:720px}.w390 img{width:240px}</style>
<h1>أطلس شاشات إنجاز (${views.length} شاشة × ${WIDTHS.length} عرض، بيانات اصطناعية)</h1>${views.map(v => `<section class="v" id="${esc(v)}"><h2>${esc(atlas.find(a => a.view === v).title || v)} <small>(${esc(v)})</small></h2><div class="row">${atlas.filter(a => a.view === v).map(a => `<figure class="w${a.width}"><img loading="lazy" src="${esc(a.file)}" alt="${esc(v)} ${a.width}"><figcaption>${a.width} بكسل · ${a.nodes} عنصر</figcaption></figure>`).join("")}</div></section>`).join("")}</html>`);
  }
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  if (errs.length) { console.error(`FAIL ci-smoke (${sec} ث)\n` + [...new Set(errs)].slice(0, 40).join("\n")); process.exit(1); }
  console.log(`PASS ci-smoke: كل الشاشات على ${WIDTHS.join(" و")} بلا أخطاء (${sec} ث)${ATLAS ? `، الأطلس: ${atlas.length} صورة في ${ATLAS}` : ""}`);
})().catch(e => { console.error(e); process.exit(1); });

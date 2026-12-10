// COH-1: صورة لوحة «المساعد ← الملخص» في نافذة نشاط، تُظهر سطر الخط الزمني لقيد INSERT.
// قبل: «إنشاء» — بعد: «إضافة» (موحّد من add400). التشغيل: node tools/e2e/coherence-audit-label.e2e.js [مجلد الصور]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || require.resolve("playwright"));
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/coherence-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  let panelText = "";
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${w}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    // فتح نافذة نشاط a1 (له قيد INSERT في seed.audit) ثم رسم لوحة «المساعد ← الملخص» بمسار الواجهة الحقيقي.
    panelText = await p.evaluate(() => {
      document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew").forEach(x => x.remove());
      S.acts.set("a1", { id: "a1", n: 12, type: "درس ديني", comm: "الجالية الفلبينية", mosque: "", gov: "العاصمة", days: [1, 3], time: "7:00 م", start: "2026-11-01", end: "2027-03-01", status: "مجدول", lect: "الشيخ محمد", lang: "الفلبينية", data: {} });
      derive(); go("acts"); render(); actForm("a1");
      const o = window.axSummary(window.axCtx());
      const box = document.createElement("aside");
      box.className = "ax-panel"; box.id = "ax-shot";
      box.style.cssText = "position:fixed;top:16px;left:16px;width:360px;max-height:90vh;overflow:auto;z-index:99999;display:block";
      box.innerHTML = `<div class="ax-h"><b>المساعد</b><span class="ax-local">محلي بلا إرسال</span></div>`
        + `<div class="ax-ctx"><span>الشاشة: <b>الأنشطة</b></span><span>السجل: <b>نشاط رقم 12</b></span></div>`
        + `<div class="ax-tools"><button type="button" class="btn btn-ghost" aria-pressed="true">الملخص</button></div>`
        + `<div class="ax-body">${window.axOutHTML(o)}</div>`;
      document.body.appendChild(box);
      return o.body.join("\n");
    });
    await p.waitForTimeout(300);
    const file = path.join(OUT, `ax-summary-${w}.png`);
    const el = await p.$("#ax-shot"); await (el ? el.screenshot({ path: file }) : p.screenshot({ path: file }));
    shots.push(file);
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log("نص اللوحة:\n" + panelText);
  if (!/الخط الزمني/.test(panelText)) errs.push("لا يظهر الخط الزمني في الملخص");
  console.log("الصور:", shots.join(", "));
  if (errs.length) { console.error("أخطاء:\n" + errs.join("\n")); process.exit(1); }
  console.log("تم بلا أخطاء");
})();

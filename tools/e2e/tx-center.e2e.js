// v225: «مركز المعاملات» في متصفح حقيقي ببيانات اصطناعية (seed.js) وخادم Supabase وهمي (fake.js: tx_list وtx_timeline)،
// يلتقط صورًا على 1440 و390 (القائمة ثم التفاصيل على الجوال)، ويفشل عند أي خطأ JavaScript أو إن لم تُطلب الدالتان.
// التشغيل: node tools/e2e/tx-center.e2e.js [مجلد الصور، الافتراضي /tmp/tx-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/tx-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const run = async (w, h, name, steps) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); /* جولة البداية تُعرض أول مرة فقط */ });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("txc"); }); await p.waitForTimeout(900);
    await steps(p);
    const calls = await p.evaluate(() => window.__DB.calls.filter(c => c[0] === "rpc").map(c => c[1]));
    await ctx.close(); return calls;
  };
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const calls = [];
  calls.push(...await run(1440, 900, "desktop", async p => {
    await shot(p, "tx-1440.png");
    await p.click('[data-txsel="wq:w7110"]'); await p.waitForTimeout(500); await shot(p, "tx-1440-wq.png");
    await p.fill("#txq", "الهنديه"); await p.waitForTimeout(800);                 /* تطبيع: الهندية = الهنديه */
    const n = await p.locator(".tx-row").count(); if (n !== 1) errs.push(`البحث المطبّع أعاد ${n} بدل 1`);
    await p.fill("#txq", ""); await p.waitForTimeout(700);
    await p.click("[data-txlate]"); await p.waitForTimeout(700); await shot(p, "tx-1440-late.png");
    const m = await p.locator(".tx-row").count(); if (m !== 3) errs.push(`فلتر المتأخر أعاد ${m} بدل 3`);
    const nav = await p.locator('#nav [data-nav="txc"]').count(); if (!nav) errs.push("لا زر في القائمة الجانبية");
  }));
  calls.push(...await run(390, 844, "mobile", async p => {
    await shot(p, "tx-390-list.png");
    await p.click('[data-txsel="ap:2611-7001"]'); await p.waitForTimeout(600); await shot(p, "tx-390-detail.png");
    await p.evaluate(() => document.querySelector(".tx-tl")?.scrollIntoView()); await p.waitForTimeout(200); await shot(p, "tx-390-timeline.png");
    const back = await p.locator("[data-txback]").isVisible(); if (!back) errs.push("لا زر رجوع على الجوال");
    await p.click("[data-txback]"); await p.waitForTimeout(300);
    if (!(await p.locator(".tx-lp").isVisible())) errs.push("الرجوع لم يُظهر القائمة");
  }));
  await b.close(); srv.close();
  for (const fn of ["tx_list", "tx_timeline"]) if (!calls.includes(fn)) errs.push("لم تُطلب " + fn);
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: مركز المعاملات بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

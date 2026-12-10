// v318 (notif-smart): صور «ملخص الآن» في جرس الإشعارات بعد الترتيب بالأولوية والتجميع وتنبيهات وثيقة الدقيقة.
// ببيانات اصطناعية (seed.js) وخادم وهمي (fake.js) في Chromium حقيقي. صور 390×844 و1440×900 فاتح وداكن.
// التشغيل: node tools/e2e/notif-smart.e2e.js [مجلد الصور، الافتراضي /tmp/notif-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/notif-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

// كتب صادرة بلا رد ومضى عليها أكثر من مدة الانتظار (14 يومًا) ⇒ «تجاوز مدة انتظار الرد» (عاجل)
const WQ = `window.__DB.watheqa_docs = [
  { id:"w9001", no:"2611-9001", doc_date:"01/11/2026", dir:"out", kind:"طلب", subj:"طلب الموافقة على درس ديني أسبوعي للجالية الهندية", to_whom:"مدير ادارة المساجد", body:"نرجو التكرم بالموافقة والإيعاز لمن يلزم", dept:"com_m", refs:[], actions:"", att_meta:[], synced_at:"2026-11-01T08:00:00Z" },
  { id:"w9002", no:"2611-9002", doc_date:"03/11/2026", dir:"out", kind:"طلب", subj:"طلب تصريح محاضرة شهرية للجالية البنغالية", to_whom:"مدير ادارة المساجد", body:"نرجو التكرم بالموافقة", dept:"com_m", refs:[], actions:"", att_meta:[], synced_at:"2026-11-03T08:00:00Z" },
  { id:"w9003", no:"2611-9003", doc_date:"05/11/2026", dir:"out", kind:"طلب", subj:"طلب الموافقة على دورة علمية للجالية الفلبينية", to_whom:"مدير ادارة المساجد", body:"نرجو التكرم بالإيعاز بالموافقة", dept:"com_m", refs:[], actions:"", att_meta:[], synced_at:"2026-11-05T08:00:00Z" }];
window.__DB.requests = [
  { id:"r1", no:41, status:"جديد", dept:"com_m", created_at:"2026-12-06T08:00:00Z", data:{ org:"الجالية الإندونيسية", comm:"إندونيسيا", coord:"منسق الجالية", subj:"درس أسبوعي للنساء" } },
  { id:"r2", no:42, status:"جديد", dept:"com_m", created_at:"2026-12-07T08:00:00Z", data:{ org:"الجالية السريلانكية", comm:"سريلانكا", coord:"منسق", subj:"محاضرة" } }];`;

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const run = async (w, h, dark) => {
    const t = dark ? "dark" : "light";
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", colorScheme: dark ? "dark" : "light" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ content: WQ });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${w}-${t}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${w}-${t}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(d => { if (d) document.documentElement.dataset.theme = "dark";
      // إغلاق أي جولة تعريفية تغطي الرأس
      for (const b of document.querySelectorAll("button")) if (/^\s*(إنهاء|تخطّي|تخطي)\s*$/.test(b.textContent)) { try { b.click(); } catch (e) { /* زر غير فعّال */ } }
      for (const s of ["#tg", ".tg", ".coach", ".tour", "[class*=coach]", "[class*=tour]", "[class*=onbo]"]) document.querySelectorAll(s).forEach(el => el.remove());
    }, dark); await p.waitForTimeout(400);
    // افتح الجرس ثم بوّب على «ملخص اليوم» (ملخص الآن = alerts())
    const ok = await p.evaluate(() => {
      const bell = document.getElementById("bell"); if (!bell) return "لا جرس";
      try { S.ncF = "now"; bellOpen(); } catch (e) { return "bellOpen: " + e.message; }
      return (typeof alerts === "function") ? JSON.stringify(alerts().map(a => [a.k, a.t])) : "لا alerts";
    });
    if (typeof ok === "string" && ok[0] !== "[") errs.push(`${w}-${t}: ${ok}`);
    else if (w === 1440 && !dark) console.log("alerts():", ok);
    await p.waitForTimeout(500);
    const pop = p.locator("#bell-pop");
    if (!(await pop.count())) errs.push(`${w}-${t}: لم تُفتح لوحة الإشعارات`);
    const file = path.join(OUT, `notif-summary-${w}-${t}.png`);
    if (await pop.count()) await pop.screenshot({ path: file }); else await p.screenshot({ path: file });
    shots.push(file);
    await ctx.close();
  };
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const dark of [false, true]) await run(w, h, dark);
  srv.close(); await b.close();
  console.log("الصور:", shots.join("، "));
  if (errs.length) { console.error("أخطاء:\n" + errs.join("\n")); process.exit(1); }
  console.log("تمت بلا أخطاء");
})();

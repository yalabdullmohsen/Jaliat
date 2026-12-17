// v317 (primary-smart): سطر «مسار المعاملة» المشترك في نافذة الكتاب ومركز المعاملات، في Chromium حقيقي ببيانات
// اصطناعية (seed.js: __DB.tx) وخادم وهمي (fake.js). صور 390×844 و1440×900 فاتح وداكن.
// التشغيل: node tools/e2e/tx-path.e2e.js [مجلد الصور، الافتراضي /tmp/tx-path-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/tx-path-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
// كتب تطابق معرّفاتها معاملات seed (wq:w7110 صادر، wq:w7102 وارد، wq:w6500 رد وارد منجز)
const COMMON = { dept:"com_m", synced_at:"2026-12-01T08:00:00Z", att_meta:[] };
const DOCS = "window.__DB.watheqa_docs = " + JSON.stringify([
  { id:"w7110", no:"2612-7110", dir:"out", kind:"طلب", doc_date:"03/12/2026", subj:"طلب الموافقة على دورة علمية للجالية الفلبينية في قاعة القسم",
    to_whom:"مدير إدارة مساجد محافظة حولي", sender:"إدارة مساجد محافظة حولي / #28105", action_state:"لم يُتخذ إجراء", status:"قيد المعالجة",
    last_action:"2026/12/03 10:30", created:"2026/12/03", body:"نرجو التكرم بالموافقة على إقامة دورة علمية للجالية الفلبينية", actions:"", ...COMMON },
  { id:"w7102", no:"2612-7102", dir:"in", kind:"وارد", doc_date:"01/12/2026", subj:"طلب إفادة عن نشاط دعوي في مسجد الهدى",
    to_whom:"مدير إدارة العلاقات الخارجية", sender:"مراقبة الجاليات والتعريف بالإسلام", action_state:"محال للدراسة", status:"قيد الدراسة",
    last_action:"2026/12/05 09:00", created:"2026/12/01", body:"يرجى موافاتنا بإفادة عن النشاط الدعوي في مسجد الهدى", approval:false, actions:"", ...COMMON },
  { id:"w6500", no:"2609-6500", dir:"in", kind:"موافقة", doc_date:"20/09/2026", subj:"الرد على طلب إقامة معرض تعريفي بالإسلام للجالية الفلبينية",
    to_whom:"مدير إدارة العلاقات الخارجية", sender:"مدير إدارة مساجد محافظة حولي", action_state:"تم الإجراء", status:"منجز",
    last_action:"2026/09/20 11:00", created:"2026/09/18", body:"لا مانع من إقامة المعرض التعريفي", approval:true, actions:"", ...COMMON }
]) + ";";

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const run = async (w, h, dark) => {
    const t = dark ? "dark" : "light";
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", colorScheme: dark ? "dark" : "light" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ content: DOCS });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${w}-${t}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${w}-${t}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(d => { document.getElementById("tg")?.remove(); if (d) document.documentElement.dataset.theme = "dark"; go("watheqa"); }, dark); await p.waitForTimeout(1500);
    // نافذة الكتاب: صادر ثم وارد
    for (const id of ["w7110", "w6500"]) {
      await p.evaluate(i => wqForm(i), id); await p.waitForTimeout(500);
      const box = p.locator(".drawer-b .wqpath-l");
      if (!(await box.count())) { errs.push(`${w}-${t}: لا سطر مسار في نافذة الكتاب ${id}`); }
      else { const txt = await box.first().innerText();
        if (!txt.includes("مسار المعاملة")) errs.push(`${w}-${t}: عنوان المسار مفقود ${id}`);
        if (id === "w7110" && !/منذ/.test(txt)) errs.push(`${w}-${t}: «منذ» مفقودة ${id}`);
        await shot(p, `path-drawer-${id}-${w}-${t}.png`);
        // السطر فوق لوحة «نتيجة الرد» للكتاب الصادر
        if (id === "w7110") { const order = await p.evaluate(() => { const b = document.querySelector(".drawer-b"); const a = b.querySelector(".wqpath"), r = b.querySelector(".rx"); return a && r ? (a.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING) ? "before" : "after" : "norx"; });
          if (order === "after") errs.push(`${w}-${t}: سطر المسار ليس فوق نتيجة الرد`); }
      }
      await p.evaluate(() => closeDrawer()); await p.waitForTimeout(200);
    }
    // مركز المعاملات: تفاصيل معاملة كتاب
    await p.evaluate(() => go("txc")); await p.waitForTimeout(900);
    await p.click('[data-txsel="wq:w7110"]').catch(() => {}); await p.waitForTimeout(600);
    const d = p.locator("#tx-detail .wqpath");
    if (!(await d.count())) errs.push(`${w}-${t}: لا سطر مسار في مركز المعاملات`);
    else { const dt = await d.first().innerText(); if (!dt.includes("مسار المعاملة")) errs.push(`${w}-${t}: مسار مركز المعاملات بلا عنوان`); }
    await shot(p, `path-txc-${w}-${t}.png`);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 2) errs.push(`${w}-${t}: تمرير أفقي ${over}px`);
    await ctx.close();
  };
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const dark of [false, true]) await run(w, h, dark);
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: سطر المسار في نافذة الكتاب ومركز المعاملات بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

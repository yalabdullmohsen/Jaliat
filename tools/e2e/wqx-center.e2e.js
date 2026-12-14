// v300 (B12-watheqa): «مركز المراسلات» وصفحة المعاملة ومراقبة التكامل داخل صفحة وثيقة، في متصفح حقيقي ببيانات اصطناعية (seed.js + كتب وثيقة اصطناعية)
// وخادم Supabase وهمي (fake.js). مرحلتان: قبل B12 (wqx_available غير موجودة ⇒ الصناديق من بيانات الصفحة) وبعدها (دوال wqx_* مقلَّدة).
// يلتقط صورًا على 390×844 و1440×900، فاتح وداكن، ويفشل عند أي خطأ JavaScript أو صندوق بعدد خاطئ.
// التشغيل: node tools/e2e/wqx-center.e2e.js [مجلد الصور، الافتراضي /tmp/wqx-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/wqx-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

/* كتب اصطناعية: طلبان صادران (أحدهما بلا رد ومتأخر)، موافقة مشروطة مرتبطة بمرفق، عدم موافقة، داخلي */
const DOCS = `window.__DB.watheqa_docs = [
  { id:"880001", no:"2611-5001", doc_date:"01/11/2026", dir:"out", kind:"طلب", subj:"طلب تصريح دروس الجالية الهندية بمسجد الرحمن", to_whom:"مدير ادارة مساجد محافظة حولي", body:"نرجو التكرم بالموافقة", signer:"مدير إدارة العلاقات الخارجية", dept:"com_m", synced_at:"2026-11-01T08:00:00Z", att_meta:[] },
  { id:"880002", no:"2611-7001", doc_date:"05/11/2026", dir:"in", kind:"موافقة", approval:true, parent:"880001", parent_by:"wqx_ref", subj:"الرد على طلب تصريح دروس الجالية الهندية", to_whom:"مدير إدارة العلاقات الخارجية", sender:"مدير ادارة مساجد محافظة حولي", body:"لا مانع بشرط التنسيق", dept:"com_m", synced_at:"2026-11-05T08:00:00Z", att_meta:[{ path:"880002/1.pdf", name:"كشف الدروس.pdf", type:"application/pdf", size:2048 }], att_text:"" },
  { id:"880003", no:"2610-5002", doc_date:"10/10/2026", dir:"out", kind:"طلب", subj:"طلب حجز القاعة الكبرى لمحاضرة الجالية الفلبينية", to_whom:"مدير ادارة مساجد محافظة العاصمة", body:"نرجو", signer:"مدير إدارة العلاقات الخارجية", dept:"com_m", synced_at:"2026-10-10T08:00:00Z", att_meta:null },
  { id:"880004", no:"2611-7002", doc_date:"12/11/2026", dir:"in", kind:"رفض", subj:"بشأن درس الجالية البنغالية", sender:"مدير ادارة مساجد محافظة الجهراء", body:"نعتذر عن عدم الموافقة", dept:"com_m", synced_at:"2026-11-12T08:00:00Z", att_meta:[] },
  { id:"880005", no:"2612-0100", doc_date:"02/12/2026", dir:"internal", kind:"داخلي", subj:"مذكرة داخلية بشأن جدول دروس الجاليات", body:"للعلم", dept:"com_m", synced_at:"2026-12-02T08:00:00Z", att_meta:[] }];`;
const ROWS = [
  { id:"880002", no:"2611-7001", doc_date:"05/11/2026", subj:"الرد على طلب تصريح دروس الجالية الهندية", dir:"in", kind:"موافقة", outcome:"مشروطة", confidence:0.8, confirmed:null, att:1, parent:"880001", replies:0, acts:2, review:false, expires:"31/01/2027" },
  { id:"880004", no:"2611-7002", doc_date:"12/11/2026", subj:"بشأن درس الجالية البنغالية", dir:"in", kind:"رفض", outcome:"عدم موافقة", confidence:0.85, confirmed:"عدم موافقة", att:0, replies:0, acts:0, review:false },
  { id:"880001", no:"2611-5001", doc_date:"01/11/2026", subj:"طلب تصريح دروس الجالية الهندية بمسجد الرحمن", dir:"out", kind:"طلب", outcome:"طلب", confidence:0.9, att:0, replies:1, acts:2, review:false },
  { id:"880003", no:"2610-5002", doc_date:"10/10/2026", subj:"طلب حجز القاعة الكبرى لمحاضرة الجالية الفلبينية", dir:"out", kind:"طلب", outcome:"طلب", confidence:0.9, att:0, replies:0, acts:0, review:true }];
const MOCK = `window.__DB.rpcFns = Object.assign(window.__DB.rpcFns || {}, {
  wqx_available: () => ({ v:"B12", mode:"shadow" }),
  wqx_center: a => ({ box:a.p_box, total:4, counts:{ all:5, in:2, out:2, internal:1, awaiting:1, approvals:1, refusals:1, action:2, attachments:1, overdue:1, linked:1, review:1 },
    rows:${JSON.stringify(ROWS)}.filter(r => a.p_box === "all" || (a.p_box === "approvals" ? ["مشروطة","موافقة"].includes(r.outcome) : a.p_box === "review" ? r.review : true)) }),
  wqx_timeline: a => ({ root:"880001", focus:a.p_doc, next:"أكّد نتيجة الرد (استنتاج آلي ليس قرارًا رسميًا)",
    items:[{ id:"880001", no:"2611-5001", date:"01/11/2026", dir:"out", kind:"طلب", role:"request", subj:"طلب تصريح دروس الجالية الهندية بمسجد الرحمن", to:"مدير ادارة مساجد محافظة حولي", from:"مدير إدارة العلاقات الخارجية", outcome:"طلب", att:[], att_state:"ok", versions:[{ ver:1, at:"2026-11-01T08:00:00Z" }] },
      { id:"880002", no:"2611-7001", date:"05/11/2026", dir:"in", kind:"موافقة", role:"reply", subj:"الرد على طلب تصريح دروس الجالية الهندية", from:"مدير ادارة مساجد محافظة حولي", status:"وارد", outcome:"مشروطة", confidence:0.8, confirmed:null, basis:"text",
        link:{ method:"ref", score:0.98, state:"confirmed_auto" }, att:[{ name:"كشف الدروس.pdf", type:"application/pdf", size:2048 }], att_state:"ok",
        versions:[{ ver:1, at:"2026-11-05T08:00:00Z" }, { ver:2, at:"2026-11-06T09:30:00Z" }],
        fields:{ letter_no:{ v:"2611-7001", src:"structured" }, letter_date:{ v:"05/11/2026", src:"structured" }, entity:{ v:"مدير ادارة مساجد محافظة حولي", src:"structured" },
          refs:[{ v:"2611-5001", src:"body", at:24, snip:"بالإشارة إلى كتابكم رقم 2611-5001" }], expires:{ v:"31/01/2027", how:"derived", src:"body" },
          mosques:[{ v:"مسجد الرحمن", src:"body", at:80 }, { v:"مسجد النور", src:"att", page:2, at:12 }], communities:[{ v:"الجالية الهندية", src:"body" }],
          speakers:[{ v:"محمد أحمد", src:"att", page:1 }], days:[{ v:"الجمعة", src:"att", page:1 }], times:[{ v:"بعد صلاة العشاء", src:"att", page:1 }],
          conditions:[{ v:"بشرط التنسيق مع إمام المسجد", src:"body", at:120 }] } }],
    events:[{ kind:"doc_new", at:"2026-11-05T08:00:10Z", doc:"880002" }, { kind:"conditional", at:"2026-11-05T08:00:11Z", doc:"880002", payload:{ outcome:"مشروطة" } }, { kind:"att_new", at:"2026-11-06T09:30:05Z", doc:"880002" }],
    review:[], acts:[{ id:"a1" }, { id:"a2" }], drafts:[{ id:"d1", subj:"إلحاقًا بكتابنا: طلب تجديد الدروس", status:"manual" }] }),
  wqx_health_info: () => ({ mode:"shadow", state:"late", last_ok:"2026-12-09T10:18:50Z", last_via:"user", last_doc:{ no:"2612-2735", at:"2026-12-09T10:18:45Z" }, docs:710,
    latency:{ n:42, p50_min:96, p90_min:1310, max_min:7140 }, sync_latency:{ n:48, p50_h:26.8, max_h:119 }, sync_pending:{ n:6, oldest:"2026-12-09T10:19:27Z" },
    queue:{ done:708, retry:1, dead:1 }, dead:[{ reason:"P0001: مثال سبب فشل", n:1 }], unlinked:100, review:{ legacy_match:15, link:2 }, att:{ unread:710, with:0, text_pending:0 },
    compare:{ n:3, fields:{ status:2, last_action:1 } }, key_age_days:12, sig:{ required:false, warn:"توقيع HMAC غير إلزامي: المسار بالرمز x-key يقبل طلبات بلا توقيع. فعّله بعد تحديث المرسل" }, can_mode:true, alerts:[{ kind:"alert_sync_pending", at:"2026-12-10T03:30:00Z", msg:"6 طلب مزامنة بلا جهاز يلتقطه" }],
    bridge_only:"قراءة الوارد وصفحات الكتب وبايتات المرفقات من وثيقة بجلسة الموظف وإرسالها خامًا إلى watheqa-ingest" })
});`;

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [], calls = [];
  const run = async (w, h, name, dark, b12, steps) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", colorScheme: dark ? "dark" : "light" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ content: DOCS + (b12 ? MOCK : "") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(d => { document.getElementById("tg")?.remove(); if (d) document.documentElement.dataset.theme = "dark"; go("watheqa"); }, dark); await p.waitForTimeout(3600);
    /* v347: «مركز المراسلات» في تبويب «المتابعة» */
    if (await p.locator("[data-wqtab=follow]").count()) { await p.click("[data-wqtab=follow]"); await p.waitForTimeout(300); }
    await p.evaluate(() => document.querySelector(".wqx-mon, .wqx")?.scrollIntoView({ block: "start" })); await p.waitForTimeout(300);
    await steps(p);
    calls.push(...await p.evaluate(() => window.__DB.calls.filter(c => c[0] === "rpc").map(c => c[1])));
    await ctx.close();
  };
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const count = async (p, box) => +(await p.locator(`[data-wqxbox="${box}"] .num`).innerText()).trim();
  // قبل B12: الصناديق من بيانات الصفحة
  await run(1440, 900, "before-desktop", false, false, async p => {
    await shot(p, "wqx-before-1440-light.png");
    const want = { all: 5, in: 2, out: 2, internal: 1, awaiting: 1, approvals: 1, refusals: 1, attachments: 1, overdue: 1 };
    for (const [k, v] of Object.entries(want)) { const n = await count(p, k); if (n !== v) errs.push(`قبل B12: صندوق ${k} = ${n} بدل ${v}`); }
    if (await p.locator('[data-wqxbox="review"]').count()) errs.push("قبل B12: صندوق المراجعة يجب ألا يظهر");
    await p.click('[data-wqxbox="awaiting"]'); await p.waitForTimeout(400);
    const L = await p.locator(".wqx-r").count(); if (L !== 1) errs.push(`ينتظر ردًا أعاد ${L} بدل 1`);
    await p.click('[data-wqxopen="880003"]'); await p.waitForTimeout(500); await shot(p, "wqx-before-1440-tx.png");
  });
  await run(390, 844, "before-mobile", false, false, async p => { await shot(p, "wqx-before-390-light.png");
    await p.click('[data-wqxbox="approvals"]'); await p.waitForTimeout(300); await p.click('[data-wqxopen="880002"]'); await p.waitForTimeout(500); await shot(p, "wqx-before-390-tx.png");
    const st = await p.locator(".wqx-steps li").count(); if (st !== 5) errs.push(`التسلسل ${st} خطوات بدل 5`); });
  // بعد B12
  for (const dark of [false, true]) {
    const t = dark ? "dark" : "light";
    await run(1440, 900, `after-desktop-${t}`, dark, true, async p => {
      await shot(p, `wqx-1440-${t}-monitor.png`);
      await p.evaluate(() => document.querySelector(".wqx")?.scrollIntoView({ block: "start" })); await p.waitForTimeout(300); await shot(p, `wqx-1440-${t}-center.png`);
      if ((await count(p, "review")) !== 1) errs.push("بعد B12: صندوق المراجعة");
      await p.click('[data-wqxopen="880002"]'); await p.waitForTimeout(700); await shot(p, `wqx-1440-${t}-tx.png`);
      if (!(await p.locator(".wqx-fields .wqx-src").count())) errs.push("لا مصادر للحقول المستخرجة");
      if (!(await p.locator("[data-wqxconf]").count())) errs.push("لا زر تأكيد النتيجة");
    });
    await run(390, 844, `after-mobile-${t}`, dark, true, async p => {
      await shot(p, `wqx-390-${t}-monitor.png`);
      await p.evaluate(() => document.querySelector(".wqx")?.scrollIntoView({ block: "start" })); await p.waitForTimeout(300); await shot(p, `wqx-390-${t}-center.png`);
      await p.click('[data-wqxopen="880002"]'); await p.waitForTimeout(700); await shot(p, `wqx-390-${t}-tx.png`);
      await p.evaluate(() => document.querySelector(".wqx-fields")?.scrollIntoView({ block: "start" })); await p.waitForTimeout(200); await shot(p, `wqx-390-${t}-fields.png`);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 2) errs.push(`تمرير أفقي ${over}px على الجوال (${t})`);
      await p.evaluate(() => closeDrawer()); await p.click('[data-wqxdraft=""]'); await p.waitForTimeout(400); await shot(p, `wqx-390-${t}-draft.png`);
    });
  }
  await b.close(); srv.close();
  for (const fn of ["wqx_available", "wqx_center", "wqx_timeline", "wqx_health_info"]) if (!calls.includes(fn)) errs.push("لم تُطلب " + fn);
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: مركز المراسلات قبل B12 وبعدها بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

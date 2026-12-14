// v312/v313 (B17 1.1.1): لوحة «سلامة مزامنة وثيقة» من wq_sync_health وحدها، والمحجوز للمراجعة، ودرجة ثقة الربط، في Chromium حقيقي
// ببيانات اصطناعية (seed.js) وخادم وهمي (fake.js). المراحل: قبل B17 (الدالة غير موجودة) ⇒ لا لوحة؛ رفض الخادم ⇒ لا لوحة؛
// المالك/رئيس القسم ⇒ اللوحة والقرار؛ مدير القسم ⇒ اللوحة بلا معزول ولا أزرار قرار. صور 390×844 و1440×900.
// التشغيل: node tools/e2e/sync-health.e2e.js [مجلد الصور، الافتراضي /tmp/sync-health-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/sync-health-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
const DOCS = `window.__DB.watheqa_docs = [
  { id:"880001", no:"2611-5001", doc_date:"01/11/2026", dir:"out", kind:"طلب", subj:"طلب تصريح دروس الجالية الهندية بمسجد الرحمن", to_whom:"مدير ادارة مساجد محافظة حولي", body:"نرجو التكرم بالموافقة", dept:"com_m", synced_at:"2026-11-01T08:00:00Z", att_meta:[], actions:"" },
  { id:"880002", no:"2611-7001", doc_date:"05/11/2026", dir:"in", kind:"موافقة", approval:true, parent:"880001", parent_by:"match", refs:[], subj:"بشأن دروس الجالية", sender:"مدير ادارة مساجد محافظة حولي", body:"لا مانع", dept:"com_m", synced_at:"2026-11-05T08:00:00Z", att_meta:[], actions:"" },
  { id:"880003", no:"2611-7002", doc_date:"06/11/2026", dir:"in", kind:"موافقة", approval:true, parent:"880001", parent_by:"ref", refs:["2611-5001"], subj:"الرد على كتابكم 2611-5001", sender:"مدير ادارة مساجد محافظة حولي", body:"إشارة إلى كتابكم 2611-5001 لا مانع", dept:"com_m", synced_at:"2026-11-06T08:00:00Z", att_meta:[], actions:"" }];`;
const HEALTH = boss => ({ dept:"com_m", at:new Date().toISOString(), last_sync:new Date(Date.now() - 50 * 60000).toISOString(), mode:"shadow", schedule_enabled:true, docs:701,
  last_run:{ at:new Date(Date.now() - 50 * 60000).toISOString(), counts:{ read:40, inserted:2, updated:3, unchanged:30, excluded:4, incomplete:1, denied_dept:0, failed:0, duplicate_in_batch:0, held_review:1 } },
  excluded_24h:{ excluded:4, incomplete:1, held_review:1 }, att_queue:{ unchecked:604, in_progress:1, complete:72, none_verified:3, temp_failed:2, needs_review:2 },
  att_quarantined:boss ? 6 : null, held_review:1, requests_open:0, requests_24h:{ superseded:10, unverified:1, complete:3 } });
const MOCK = (mode) => `window.__DB.settings = (window.__DB.settings || []).concat([{ key:"wq_sync_schedule", value:{ enabled:true, work_every_min:15, off_every_min:60, work_days:[0,1,2,3,4], work_from:"07:00", work_to:"14:30", tz:"Asia/Kuwait", att_batch:5, att_max_per_hour:60 } }]);
window.__DB.rpcFns = Object.assign(window.__DB.rpcFns || {}, {
  ${mode === "missing" ? `wq_sync_health: () => ({ message:"Could not find the function", code:"PGRST202" }),` : ""}
  ${mode === "forbidden" ? `wq_sync_health: () => ({ message:"forbidden", code:"42501" }),` : ""}
  ${["boss", "admin"].includes(mode) ? `wq_sync_health: () => (${JSON.stringify(HEALTH(mode === "boss"))}),` : ""}
  ${mode === "boss" ? `wq_review_list: () => ([{ id:7, doc_id:"880003", at:"${new Date(Date.now() - 50 * 60000).toISOString()}", approval_from:false, approval_to:true }]), wq_review_release: a => (window.__rel = a, a.p_apply ? "applied" : "rejected"),` : ""}
});`;

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const run = async (w, h, name, mode, dark, steps) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", colorScheme: dark ? "dark" : "light" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ content: DOCS + MOCK(mode) });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(d => { document.getElementById("tg")?.remove(); if (d) document.documentElement.dataset.theme = "dark"; go("watheqa"); }, dark); await p.waitForTimeout(2500);
    /* v347: الأقسام في تبويبات «وثيقة»: افتح تبويب القسم المطلوب */
    await p.evaluate(sel => { const el = document.querySelector(sel), v = document.getElementById("view"); const top = el && v && [...v.children].find(c => c.contains(el)); const k = top && top.dataset.wqt; const b = k && document.querySelector('[data-wqtab="' + k + '"]'); if (b) b.click(); }, "details.wqs"); await p.waitForTimeout(300);
    await steps(p);
    await ctx.close();
  };
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const panel = p => p.locator("details.wqs");
  // قبل B17 ورفض الخادم: لا لوحة، وبقية الصفحة تعمل
  for (const mode of ["missing", "forbidden"]) await run(1440, 900, mode, mode, false, async p => {
    if (await panel(p).count()) errs.push(`${mode}: اللوحة ظهرت`);
    if (!(await p.locator(".wqx").count())) errs.push(`${mode}: مركز المراسلات لم يظهر`);
  });
  // المالك/رئيس القسم
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const dark of [false, true]) await run(w, h, `boss-${w}`, "boss", dark, async p => {
    const t = dark ? "dark" : "light";
    if (!(await panel(p).count())) return errs.push(`boss-${w}: لا لوحة`);
    await p.evaluate(() => { const d = document.querySelector("details.wqs"); d.open = true; d.scrollIntoView({ block: "start" }); }); await p.waitForTimeout(400);
    await shot(p, `sync-health-${w}-${t}.png`);
    const txt = await panel(p).innerText();
    for (const want of ["آخر مزامنة", "مقارنة", "مفعّلة", "الموعد القادم", "جديد", "محدَّث", "بلا تغيير", "ملفات معزولة", "لم يُفحص", "بحاجة لمراجعة", "مغطاة بمزامنة أخرى", "تطبيق التغيير"])
      if (!txt.includes(want)) errs.push(`boss-${w}: لا «${want}»`);
    if (/\d+\/\d+\.(pdf|docx|jpg)|لا مانع|إشارة إلى كتابكم|error|sqlstate/i.test(txt)) errs.push(`boss-${w}: مسار أو نص كتاب أو خطأ في اللوحة`);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 2) errs.push(`تمرير أفقي ${over}px (${w}, ${t})`);
    await p.evaluate(() => document.querySelector(".wqs-hold")?.scrollIntoView({ block: "center" })); await p.waitForTimeout(200); await shot(p, `sync-health-${w}-${t}-hold.png`);
    if (w === 1440 && !dark) { await p.click('[data-wqshold="7"][data-ok="0"]'); await p.waitForTimeout(500);
      const rel = await p.evaluate(() => window.__rel); if (!rel || rel.p_hold !== 7 || rel.p_apply !== false) errs.push("رفض المحجوز: " + JSON.stringify(rel)); }
  });
  // مدير القسم: اللوحة بلا معزول ولا قرار
  await run(1440, 900, "admin", "admin", false, async p => {
    if (!(await panel(p).count())) return errs.push("admin: لا لوحة");
    await p.evaluate(() => { const d = document.querySelector("details.wqs"); d.open = true; }); await p.waitForTimeout(200);
    const txt = await panel(p).innerText();
    if (txt.includes("ملفات معزولة") || (await p.locator("[data-wqshold]").count())) errs.push("admin: المعزول أو أزرار القرار ظهرت");
    if (!txt.includes("القرار للمالك ورئيس القسم")) errs.push("admin: لا إشارة لمن يقرر");
  });
  // البند 4: درجة ثقة الربط في نافذة الكتاب
  for (const [w, h] of [[1440, 900], [390, 844]]) await run(w, h, `link-${w}`, "missing", false, async p => {
    await p.evaluate(() => wqForm("880002")); await p.waitForTimeout(600);
    const low = p.locator(".drawer-b .wql-low"); if (!(await low.count())) errs.push(`link-${w}: لا «بحاجة لمراجعة» للربط بالتشابه`);
    await shot(p, `link-review-${w}.png`);
    const st = await p.evaluate(() => ({ low: wqParent(wqById("880002")), high: wqParent(wqById("880003"))?.id, kids: wqKids(wqById("880001")).map(k => k.id) }));
    if (st.low !== null || st.high !== "880001" || JSON.stringify(st.kids) !== '["880003"]') errs.push(`link-${w}: ` + JSON.stringify(st));
    await p.evaluate(() => closeDrawer()); await p.evaluate(() => wqForm("880003")); await p.waitForTimeout(500);
    if (await p.locator(".drawer-b .wql-low").count()) errs.push(`link-${w}: رقم مرجعي مطابق عُرض للمراجعة`);
    if (w === 1440) { await p.evaluate(() => wqForm("880002")); await p.waitForTimeout(400); await p.click("[data-wqlok]"); await p.waitForTimeout(500);
      const ok = await p.evaluate(() => wqParent(wqById("880002"))?.id); if (ok !== "880001") errs.push("تأكيد الموظف لم يُعتمد في الجلسة"); }
  });
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: لوحة سلامة المزامنة ودرجة ثقة الربط بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

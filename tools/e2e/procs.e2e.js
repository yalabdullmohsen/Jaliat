// v238: محرك الإجراءات ومساعد إكمال المعاملة وربط الرادار في متصفح حقيقي ببيانات اصطناعية (seed.js + fake.js مع تقليد radar_sync وact_exec)
// يلتقط صورًا بعرض 1440 و390، ويتحقق: لا أخطاء JS، الشريط في درج النشاط والطلب والتصريح، «انتقل للمعالجة» في الرادار والإحاطة يفتح موضع الخطوة.
// التشغيل: node tools/e2e/procs.e2e.js [مجلد الصور، الافتراضي /tmp/procs-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/procs-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
/* fake.js بلا تعديل في المستودع: يُضاف مدخل لتقليد rpc إضافية من D.rpcx */
/* fake.js يقرأ الدوال الإضافية من D.rpcFns، فيُربط بها D.rpcx (v246: نقطة الحقن القديمة أُزيلت من fake.js) */
const FAKE = fs.readFileSync(path.join(__dirname, "fake.js"), "utf8");
if (FAKE.indexOf("D.rpcFns") < 0) throw new Error("fake.js لا يدعم D.rpcFns");

/* بيانات اصطناعية تُضاف فوق seed.js، والتواريخ نسبية لليوم */
function extra(){
  const D = window.__DB, iso = d => d.toISOString().slice(0, 10), day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }, ts = n => day(n) + "T09:00:00Z";
  const ref = (id, list) => { const r = D.refs.find(x => x.id === id); r.data.list = list; };
  ref("mosques", [{ id: "m1", name: "عبدالله المبارك", area: "الصالحية", gov: "العاصمة" }, { id: "m2", name: "الدولة الكبير", area: "القبلة", gov: "العاصمة" }]);
  ref("comms", [{ name: "الهندية" }, { name: "الفلبينية" }]);
  ref("docs", [{ no: "2611-50", date: day(-40), subj: "موافقة دروس", comm: "الهندية", start: day(-38), end: day(140) }, { no: "2611-77", date: day(-9), subj: "موافقة درس", comm: "الفلبينية", start: day(-5), end: day(170) }, { no: "2610-12", date: day(-70), subj: "موافقة", comm: "الهندية", start: day(-60), end: day(120) }]);
  const A = (id, n, o) => ({ id, dept: "com_m", data: { n, type: "درس ديني", comm: "الهندية", mosque: "m1", lect: "الشيخ أحمد", time: "بعد صلاة العشاء", days: [1, 3], status: "مجدول", start: "", end: "", ...o } });
  D.acts.push(A("a1", 1, { doc: "2611-50" }), A("a2", 2, { doc: "2611-77", comm: "الفلبينية", mosque: "m2" }), A("a3", 3, { doc: "2610-12" }));
  D.permits = [{ id: "p1", no: "P-2611-001", act_id: "a1", until: day(6), revoked: false, issued_at: ts(-35), issued_by: "u1", code: "12345678", data: { mosque: "عبدالله المبارك", sheikh: "الشيخ أحمد", comm: "الهندية" } },
    { id: "p3", no: "P-2610-004", act_id: "a3", until: day(120), revoked: false, issued_at: ts(-60), issued_by: "u1", code: "87654321", data: { mosque: "عبدالله المبارك", sheikh: "الشيخ أحمد", comm: "الهندية" } }];
  (D.requests = D.requests || []).push({ id: "r1", status: "جديد", created_at: ts(-6), updated_at: ts(-6), data: { org: "مركز الجالية الهندية", comm: "الهندية", coord: "منسق تجريبي", subj: "طلب درس أسبوعي", date: day(-6), acts: [] } },
    { id: "r2", status: "بانتظار الموافقة", created_at: ts(-4), updated_at: ts(-2), data: { org: "جمعية الجالية الفلبينية", comm: "الفلبينية", subj: "طلب دروس", doc: "2612-9", date: day(-4), acts: [] } });
  D.bookings = [{ id: 41, hall: "h1", day: day(1), t_from: "18:00", t_to: "20:00", status: "مبدئي", created_by: "u5", created_at: ts(-3), data: { title: "لقاء الجالية الفلبينية" } }];
  const R = (kind, title, reason, prio, view, ref, o) => ({ kind, title, reason, evidence: reason, prio, impact: "", owner: null, action: "", view, ref, at: ts(-3), due: null, needs_mgr: false, st: "open", score: 0, age_days: 3, skey: kind + ":" + ref, ...o });
  const items = [R("permit_expiring", "تصريح ينتهي قريبًا لنشاط جارٍ", `ينتهي التصريح خلال 6 يوم والنشاط مستمر`, "عالٍ", "acts", "a1", { owner: "u1", due: day(6), score: 9 }),
    R("approval_no_permit", "موافقة بلا تصريح بعد المهلة", "مضى 9 يوم على الموافقة ولم يصدر تصريح لـ 1 نشاط", "عالٍ", "permits", "2611-77", { score: 8 }),
    R("coord_request", "طلب منسق بلا بت", "مضى 6 يوم بلا قرار", "متوسط", "inbox", "r1", { score: 6 }),
    R("sermon_correction", "طلب إلغاء سجل خطبة معلّق", "الخطيب اعتذر ولم يُلقِ الخطبة", "عالٍ", "rewards", "3", { owner: "u5", needs_mgr: true, score: 7 }),
    R("finance_gap", "شهر غائب من سجل المكافآت", "غير محسوم", "متوسط", "rewards", day(-40).slice(0, 7), { needs_mgr: true, score: 5 }),
    R("task_overdue", "مهمة متأخرة", "تجاوزت موعدها بـ 9 يوم", "متوسط", "tasks", "1", { owner: "u5", score: 4 }),
    R("booking_urgent", "حجز قريب بلا بت", "الحجز غدًا وما زال مبدئيًا", "عالٍ", "halls", "41", { due: day(1), score: 8.5 })];
  D.rpcx = { radar_sync: () => items, radar_items: () => items, radar_stats: () => [{ resolved_7: 2, resolved_30: 9, avg_open_days: 4 }], booking_board: () => [],
    act_exec: () => ({ a3: { n: 4, last: day(-2), src: ["checkin"] } }) }; D.rpcFns = D.rpcx;
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), fail = [];
  const open = async (w, h, mobile) => {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, locale: "ar-KW", serviceWorkers: "block" });
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(extra);
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href) || /vendor\/supabase-js/.test(u.href), rt => /supabase-js|supabase\.js/.test(rt.request().url())
      ? rt.fulfill({ status: 200, contentType: "text/javascript", body: FAKE })
      : rt.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 30000 }).catch(() => errs.push("لم تكتمل البيانات")); await p.waitForTimeout(1500);
    await p.evaluate(() => { try { tourEnd(); } catch (e) {} document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew,#tr-card,#tr-ov").forEach(x => x.remove()); go("home"); }); await p.waitForTimeout(900);
    return { ctx, p, errs };
  };
  const shot = (p, n, full) => p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: !!full });
  const form = p => p.evaluate(() => S.form ? [S.form.kind, S.form.id || S.form.act || ""] : null);
  const back = async p => { await p.evaluate(() => { closeDrawer(); document.querySelectorAll("#tr-card,#tr-ov").forEach(x => x.remove()); go("home"); }); await p.waitForTimeout(400); };
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const { ctx, p, errs } = await open(w, h, mob);
    /* الإحاطة */
    const brief = await p.locator(".rd-brief").innerText().catch(() => "");
    if (!/انتقل للمعالجة|المسؤول/.test(brief) && w === 1440) fail.push(`${w}: الإحاطة بلا «انتقل للمعالجة»/المسؤول`);
    /* v281: «إحاطة اليوم» مطوية افتراضيًا في الرئيسية المركّزة: تُفتح قبل تصويرها */
    await p.evaluate(() => { const b = document.querySelector('.hf-fold[data-hf="brief"]'); if (b && b.getAttribute("aria-expanded") !== "true") b.click(); });
    await p.locator(".rd-brief").screenshot({ path: path.join(OUT, `brief-${w}.png`) });
    if (await p.locator(".rd-brief [data-rdgo]:not([data-rdgo^='booking_stale'])").count()) fail.push(`${w}: بقي سطر في الإحاطة لا يمر بمحرك الإجراءات`);
    /* سطر التصريح المنتهي في الإحاطة ← نموذج إصدار تصريح للنشاط a1 */
    /* v251: الإحاطة لا تكرر ما ظهر في «ماذا عليّ اليوم» (المفتاح الموحد)؛ فإن غاب السطر منها يُختبر أول سطر بمحرك الإجراءات */
    const pcSel = (await p.locator(".rd-brief [data-pcrd='permit_expiring:a1']").count()) ? ".rd-brief [data-pcrd='permit_expiring:a1']" : null;
    if (pcSel) await p.click(pcSel); else { const any = p.locator(".rd-brief [data-pcrd]").first(); if (await any.count()) await any.click(); }
    await p.waitForTimeout(500);
    let f = await form(p); if (pcSel ? (!f || f[0] !== "permit" || f[1] !== "a1") : !f) fail.push(`${w}: الإحاطة لم تفتح موضع المعالجة: ${f}`);
    await back(p);
    /* الرادار */
    await p.evaluate(() => go("radar")); await p.waitForTimeout(700);
    await shot(p, `radar-${w}`, true);
    const nGo = await p.locator(".rd-card [data-pcrd]").count(), nCards = await p.locator(".rd-card:not(.rd2-grp)").count();
    if (nGo < nCards) fail.push(`${w}: ${nCards - nGo} بطاقة رادار بلا «انتقل للمعالجة»`);
    await p.click(".rd-card [data-pcrd='coord_request:r1']"); await p.waitForTimeout(500);
    f = await form(p); if (!f || f[0] !== "req" || f[1] !== "r1") fail.push(`${w}: طلب المنسق لم يفتح درج الطلب: ${f}`);
    const bar = await p.locator("#drawer .pc-bar").first().textContent({ timeout: 3000 }).catch(() => ""); /* داخل «سجل المعاملة» المطوي في درج الطلب (add360) */
    if (!/استلام طلب المنسق ومراجعته/.test(bar) || !/تجاوز المدة الاسترشادية/.test(bar)) fail.push(`${w}: شريط الطلب لا يبين الخطوة المتأخرة: ${bar.slice(0, 120)}`);
    await shot(p, `req-r1-${w}`);
    await p.evaluate(() => { closeDrawer(); go("radar"); }); await p.waitForTimeout(400);
    await p.click(".rd-card [data-pcrd='approval_no_permit:2611-77']"); await p.waitForTimeout(500);
    f = await form(p); if (!f || f[0] !== "permit" || f[1] !== "a2") fail.push(`${w}: موافقة بلا تصريح لم تفتح إصدار تصريح a2: ${f}`);
    await back(p);
    /* الأدراج: النشاط والطلب والتصريح */
    await p.evaluate(() => openLink("act:a1")); await p.waitForTimeout(500);
    const ab = await p.locator("#drawer .pc-bar").innerText().catch(() => "");
    if (!/إصدار التصريح/.test(ab)) fail.push(`${w}: درج النشاط a1 لا يبين خطوة التصريح: ${ab.slice(0, 120)}`);
    await shot(p, `act-a1-${w}`);
    await p.click("#drawer .pc-go"); await p.waitForTimeout(500);
    f = await form(p); if (!f || f[0] !== "permit" || f[1] !== "a1") fail.push(`${w}: زر الشريط لم ينقل لإصدار التصريح: ${f}`);
    await back(p);
    await p.evaluate(() => openLink("req:r2")); await p.waitForTimeout(500); await shot(p, `req-r2-${w}`);
    const rb = await p.locator("#drawer .pc-bar").first().textContent({ timeout: 3000 }).catch(() => ""); if (!/تسجيل الموافقة/.test(rb)) fail.push(`${w}: درج الطلب r2 لا يبين تسجيل الموافقة`);
    await back(p);
    await p.evaluate(() => openLink("permit:p3")); await p.waitForTimeout(900); await shot(p, `permit-p3-${w}`);
    const pb = await p.locator("#drawer .pc-bar").innerText().catch(() => ""); if (!/اكتملت خطوات المعاملة/.test(pb)) fail.push(`${w}: درج التصريح p3 لا يبين الاكتمال: ${pb.slice(0, 120)}`);
    await back(p);
    const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ow > 1) fail.push(`${w}: تمرير أفقي ${ow}px`);
    const api = await p.evaluate(() => typeof window.procState === "function" && !!window.procState("activity", { act: S.byId.get("a1") })?.cur);
    if (!api) fail.push(`${w}: window.procState غير مكشوف`);
    if (errs.length) fail.push(`${w}: أخطاء JS: ` + [...new Set(errs)].join(" | "));
    await ctx.close();
  }
  await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("OK: الشريط في الأدراج، والرادار والإحاطة ينقلان لموضع الخطوة، بلا أخطاء JS. الصور في " + OUT);
})().catch(e => { console.error("FAIL", e); process.exit(1); });

// v244: «منظومة واحدة» — التنبيهات الموحدة (alertKey) والإغلاق الإداري في مركز المعاملات، في متصفح حقيقي ببيانات اصطناعية
// (seed.js + fake.js + تقليد radar_sync وobligations_list وtx_list_cls وtx_admin_close/tx_admin_reopen عبر D.rpcFns).
// يلتقط صور الرئيسية وصندوق عملي والالتزامات ومركز المعاملات على 1440 و390، ويتحقق (ما لم يكن BEFORE=1 لصور «قبل»):
//   البند نفسه مرة واحدة في كل شاشة مع وسم مصادره، المؤجل في الرادار لا يظهر في البقية، التاريخية منفصلة عن المتأخرة، والإغلاق الإداري بسبب.
// التشغيل: node tools/e2e/unify.e2e.js [مجلد الصور، الافتراضي /tmp/unify-shots] [بادئة أسماء الصور، الافتراضي after]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/unify-shots", PFX = process.argv[3] || "after", BEFORE = process.env.BEFORE === "1";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
const FAKE = fs.readFileSync(path.join(__dirname, "fake.js"), "utf8");

/* بيانات اصطناعية فوق seed.js، والتواريخ نسبية لليوم. أسماء وأرقام وهمية */
function extra(){
  const D = window.__DB, iso = d => d.toISOString().slice(0, 10), day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }, ts = n => day(n) + "T09:00:00Z";
  const ref = (id, list) => { const r = D.refs.find(x => x.id === id); if (r) r.data.list = list; };
  ref("mosques", [{ id: "m1", name: "عبدالله المبارك", area: "الصالحية", gov: "العاصمة" }, { id: "m2", name: "الدولة الكبير", area: "القبلة", gov: "العاصمة" }]);
  ref("comms", [{ name: "الهندية" }, { name: "الفلبينية" }]);
  ref("docs", [{ no: "2611-50", date: day(-40), subj: "موافقة دروس", comm: "الهندية", start: day(-38), end: day(140) }, { no: "2611-77", date: day(-9), subj: "موافقة درس", comm: "الفلبينية", start: day(-5), end: day(170) }]);
  const A = (id, n, o) => ({ id, dept: "com_m", data: { n, type: "درس ديني", comm: "الهندية", mosque: "m1", lect: "الشيخ أحمد", time: "بعد صلاة العشاء", days: [1, 3], status: "مجدول", start: "", end: "", ...o } });
  D.acts.push(A("a1", 1, { doc: "2611-50" }), A("a2", 2, { doc: "2611-77", comm: "الفلبينية", mosque: "m2" }));
  D.permits = [{ id: "p1", no: "P-2611-001", act_id: "a1", until: day(6), revoked: false, issued_at: ts(-35), issued_by: "u1", code: "12345678", data: { mosque: "عبدالله المبارك", sheikh: "الشيخ أحمد", comm: "الهندية" } }];
  (D.requests = D.requests || []).push({ id: "r1", no: 41, status: "جديد", created_at: ts(-6), updated_at: ts(-6), data: { org: "مركز الجالية الهندية", comm: "الهندية", coord: "منسق تجريبي", subj: "طلب درس أسبوعي", date: day(-6), acts: [] } },
    { id: "r2", no: 42, status: "بانتظار الموافقة", created_at: ts(-4), updated_at: ts(-2), data: { org: "جمعية الجالية الفلبينية", comm: "الفلبينية", subj: "طلب دروس", date: day(-4), acts: [] } });
  D.tasks.push({ id: 7, no: 7, title: "متابعة إصدار تصاريح الجالية الهندية", assignee: "u1", assigner: "u1", due: day(-4), status: "جديدة", waiting: null, created_at: ts(-10) });
  D.bookings = [{ id: 41, hall: "h1", day: day(1), t_from: "18:00", t_to: "20:00", status: "مبدئي", created_by: "u1", created_at: ts(-3), data: { title: "لقاء الجالية الفلبينية" } }];
  const R = (kind, title, reason, prio, view, ref, o) => ({ kind, title, reason, evidence: reason, prio, impact: "", owner: null, action: "", view, ref, at: ts(-3), due: null, needs_mgr: false, st: "open", score: 0, age_days: 3, skey: kind + ":" + ref, ...o });
  const radar = [R("permit_expiring", "تصريح ينتهي قريبًا لنشاط جارٍ", "ينتهي التصريح خلال 6 يوم والنشاط مستمر", "عالٍ", "acts", "a1", { owner: "u1", due: day(6), score: 9 }),
    R("approval_no_permit", "موافقة بلا تصريح بعد المهلة", "مضى 9 يوم على الموافقة ولم يصدر تصريح لـ 1 نشاط", "عالٍ", "permits", "2611-77", { score: 8 }),
    R("booking_urgent", "حجز قريب بلا بت", "الحجز غدًا وما زال مبدئيًا", "عالٍ", "halls", "41", { due: day(1), score: 8.5 }),
    R("coord_request", "طلب منسق بلا بت", "مضى 6 يوم بلا قرار", "متوسط", "inbox", "r1", { score: 6 }),
    R("task_overdue", "مهمة متأخرة", "تجاوزت موعدها بـ 4 يوم", "متوسط", "tasks", "7", { owner: "u1", score: 4 }),
    /* مؤجلة في الرادار: يجب ألا تظهر في صندوق العمل والالتزامات والرئيسية */
    R("coord_request", "طلب منسق بلا بت", "مضى 4 يوم بلا قرار", "متوسط", "inbox", "r2", { st: "snoozed", snooze_until: ts(3), st_reason: "بانتظار رد الجهة" })];
  const O = (kind, title, reason, ref, due, view) => ({ kind, title, reason, ref, ref_date: day(-9), due, owner: null, owner_label: "موظف القسم", action: "", view });
  const oblig = [O("approval_no_permit", "نشاط معتمد بلا تصريح", "1 نشاط مجدول بالموافقة ولم يصدر له تصريح", "2611-77", day(-6), "permits"),
    O("permit_expiry", "انتهاء تصريح نشاط جارٍ", "ينتهي التصريح والنشاط مستمر بعده", "P-2611-001", day(6), "permits"),
    O("request_reply", "طلب منسق بلا رد", "الحالة: جديد", "ط-41", day(-3), "inbox"),
    O("request_reply", "طلب منسق بلا رد", "الحالة: بانتظار الموافقة", "ط-42", day(-1), "inbox"),
    O("reward_month", "كشف مكافآت شهر غير معتمد", "12 خطبة مسجلة في الشهر بلا كشف معتمد", day(-40).slice(0, 7), day(-2), "rewards")];
  /* مركز المعاملات: صفوف seed + موافقتان تاريخيتان + الموافقة المتأخرة 2611-77 */
  const L = (t, id, label) => ({ t, id, label, st: "مؤكد", via: "رقم الموافقة في النشاط" });
  D.tx.push({ ref: "ap:2611-77", no: "2611-77", src: "approval", kind: "موافقة", party: "الجالية الفلبينية", subj: "موافقة درس، الجالية الفلبينية", at: day(-9), status: "بانتظار التصريح", owner: null, due: day(-6), late: 6, natt: 0,
      links: [L("act", "a2", "درس ديني · مسجد الدولة الكبير")], next_step: "إصدار التصريح", next_tok: "pact:a2", why: "1 نشاط جارٍ بلا تصريح", open: true, wid: null },
    { ref: "ap:2607-4400", no: "2607-4400", src: "approval", kind: "موافقة", party: "الجالية الإندونيسية", subj: "موافقة دروس أسبوعية، الجالية الإندونيسية", at: "2026-07-14", status: "بانتظار التصريح", owner: null, due: "2026-07-17", late: 146, natt: 0,
      links: [], next_step: "إصدار التصريح", next_tok: "pact:a1", why: "3 نشاط جارٍ بلا تصريح", open: true, wid: null, hist: true },
    { ref: "ap:2608-4510", no: "2608-4510", src: "approval", kind: "موافقة", party: "الجالية السريلانكية", subj: "موافقة محاضرة شهرية، الجالية السريلانكية", at: "2026-08-03", status: "بلا أنشطة مسجلة", owner: null, due: "2026-08-10", late: 122, natt: 0,
      links: [], next_step: "تسجيل الأنشطة من الموافقة", next_tok: "doc:2608-4510", why: "لا نشاط في النظام يحمل رقم هذه الموافقة", open: true, wid: null, hist: true });
  D.txClosed = {};
  /* tx_list_cls بقواعد الترحيل نفسها: المغلق إداريًا ← التاريخي ← المتأخر */
  const cls = r => { const c = D.txClosed[r.ref];
    if (c) return { ...r, cls: "closed", status: "مغلقة إداريًا", late: 0, due: null, open: false, next_step: "لا إجراء مطلوب", next_tok: null, why: "أُغلقت إداريًا: " + c.reason, closed: c };
    if (r.hist) return { ...r, cls: "hist", status: "تاريخية — تحتاج إغلاقًا إداريًا", late: 0, due: null, next_step: "مراجعة وإغلاق إداري", why: "موافقة سابقة لبدء تتبع التصاريح في النظام (2026-12-01)، فلا تُعد متأخرة. الحالة في البيانات: " + r.why, closed: null };
    return { ...r, cls: r.late > 0 ? "late" : r.open ? "open" : "done", closed: null }; };
  D.rpcFns = { radar_sync: () => radar, radar_items: () => radar, radar_stats: () => [{ resolved_7: 2, resolved_30: 9, avg_open_days: 4 }], booking_board: () => [], obligations_list: () => oblig,
    act_exec: () => ({}),
    tx_list_cls: a => { const f = a.p_filter || {};
      return D.tx.map(cls).filter(r => (!f.src || r.src === f.src) && (!f.status || r.status === f.status) && (!f.late || r.late > 0) && (!f.ref || r.ref === f.ref) && (!f.cls || r.cls === f.cls)
          && (r.cls !== "closed" || f.cls === "closed" || f.closed || f.ref))
        .map(r => ({ ...r, nconf: (r.links || []).length, nsug: 0 })).sort((x, y) => y.late - x.late || (x.cls === "hist") - (y.cls === "hist") || (y.open - x.open) || String(y.at).localeCompare(String(x.at))); },
    tx_admin_close: a => { if (String(a.p_reason || "").trim().length < 5) return { message: "سبب الإغلاق إلزامي (5 أحرف على الأقل)" };
      if (D.txClosed[a.p_ref]) return { message: "المعاملة مغلقة إداريًا من قبل" }; D.txClosed[a.p_ref] = { reason: a.p_reason.trim(), by: "u1", at: new Date().toISOString() }; return { ref: a.p_ref, action: "close" }; },
    tx_admin_reopen: a => { delete D.txClosed[a.p_ref]; return { ref: a.p_ref, action: "reopen" }; } };
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), fail = [], shots = [];
  const open = async (w, h, mobile) => {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: "ar-KW", serviceWorkers: "block", isMobile: mobile, hasTouch: mobile });
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(extra);
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href) || /vendor\/supabase-js/.test(u.href), rt => /supabase-js|supabase\.js/.test(rt.request().url())
      ? rt.fulfill({ status: 200, contentType: "text/javascript", body: FAKE })
      : rt.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(m.text()); });
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 30000 }).catch(() => errs.push("لم تكتمل البيانات")); await p.waitForTimeout(1500);
    await p.evaluate(() => { try { tourEnd(); } catch (e) {} document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew,#tr-card,#tr-ov").forEach(x => x.remove()); go("home"); }); await p.waitForTimeout(1200);
    return { ctx, p, errs };
  };
  const shot = async (p, n, full) => { const f = path.join(OUT, `${PFX}-${n}.png`); await p.screenshot({ path: f, fullPage: !!full }); shots.push(f); };
  const view = async (p, v) => { await p.evaluate(v => { closeDrawer(); go(v); }, v); await p.waitForTimeout(1200); await p.evaluate(() => render()); await p.waitForTimeout(300); };
  const txt = (p, sel) => p.locator(sel).allInnerTexts().then(a => a.join("\n")).catch(() => "");
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const { ctx, p, errs } = await open(w, h, mob);
    /* الرئيسية */
    await p.evaluate(() => render()); await p.waitForTimeout(400);
    await shot(p, `home-${w}`, true);
    if (!BEFORE) {
      const n7 = await p.evaluate(() => [...document.querySelectorAll("#view [data-ak]")].filter(e => e.dataset.ak === "task:7").length);
      if (n7 !== 1) fail.push(`${w}: المهمة 7 ظهرت ${n7} مرة في الرئيسية بدل مرة واحدة`);
      const home = await txt(p, "#view");
      if (/جمعية الجالية الفلبينية/.test(home)) fail.push(`${w}: الطلب المؤجل في الرادار ظهر في الرئيسية`);
      if (!(await p.locator(".ws-today .ak-tags").count())) fail.push(`${w}: لا وسم مصادر في «ماذا عليّ اليوم»`);
    }
    /* صندوق عملي */
    await view(p, "myinbox"); await shot(p, `myinbox-${w}`, true);
    if (!BEFORE) {
      const ib = await txt(p, "#view");
      if (/جمعية الجالية الفلبينية/.test(ib)) fail.push(`${w}: الطلب المؤجل في الرادار ظهر في صندوق عملي`);
      /* «صندوق عملي» للعمل الشخصي وحده منذ fbc0bb4e: المهمة المسندة تظهر مرة واحدة بلا وسوم */
      const t7 = (ib.match(/متابعة إصدار تصاريح الجالية الهندية/g) || []).length; if (t7 !== 1) fail.push(`${w}: المهمة 7 في صندوق عملي ${t7} مرة`);
    }
    /* الالتزامات */
    await view(p, "oblig"); await shot(p, `oblig-${w}`, true);
    if (!BEFORE) {
      const ob = await txt(p, "#view");
      if (/بانتظار الموافقة/.test(ob)) fail.push(`${w}: التزام الطلب المؤجل في الرادار ظهر في الالتزامات`);
      if (!/الرادار/.test(await txt(p, ".ob-card .ak-tags"))) fail.push(`${w}: لا وسم «الرادار» على التزامات مكررة في الرادار`);
    }
    /* مركز المعاملات */
    await view(p, "txc"); await p.waitForTimeout(600); await shot(p, `txc-${w}`, !mob);
    if (!BEFORE) {
      const late = await p.locator('[data-txcls="late"] .num').innerText().catch(() => "");
      const hist = await p.locator('[data-txcls="hist"] .num').innerText().catch(() => "");
      if (late.trim() !== "4" || hist.trim() !== "2") fail.push(`${w}: فلتر التصنيف: متأخرة ${late} وتاريخية ${hist} بدل 4 و2`);
      await p.click('[data-txcls="hist"]'); await p.waitForTimeout(800);
      await p.click('[data-txsel="ap:2607-4400"]'); await p.waitForTimeout(700);
      await shot(p, `txc-hist-${w}`, !mob);
      if (!(await p.locator("#tx-acr").count())) fail.push(`${w}: لا نموذج إغلاق إداري للمعاملة التاريخية`);
      else {
        await p.fill("#tx-acr", "قصير"); await p.click("[data-txac]"); await p.waitForTimeout(400);
        if (await p.evaluate(() => !!window.__DB.txClosed["ap:2607-4400"])) fail.push(`${w}: قُبل سبب أقصر من 5 أحرف`);
        await p.fill("#tx-acr", "موافقة قديمة قبل نظام التصاريح، تحقق القسم من انتهاء النشاط");
        await p.click("[data-txac]"); /* v253: تأكيد داخل الواجهة بدل confirm() */ await p.click('dialog.ucf[open] button[value="ok"]'); await p.waitForTimeout(1200);
        if (!(await p.evaluate(() => !!window.__DB.txClosed["ap:2607-4400"]))) fail.push(`${w}: لم يُسجَّل الإغلاق الإداري`);
        const h2 = await p.locator('[data-txcls="hist"] .num').innerText().catch(() => "");
        if (h2.trim() !== "1") fail.push(`${w}: التاريخية بعد الإغلاق ${h2} بدل 1`);
        await p.click('[data-txcls="closed"]'); await p.waitForTimeout(900);
        await p.click('[data-txsel="ap:2607-4400"]').catch(() => fail.push(`${w}: المغلقة لا تظهر بفلتر «مغلقة إداريًا»`)); await p.waitForTimeout(600);
        await shot(p, `txc-closed-${w}`, !mob);
        if (!(await p.locator("#tx-ror").count())) fail.push(`${w}: لا زر إعادة فتح للمدير`);
      }
    }
    if (!BEFORE) {
      const api = await p.evaluate(() => typeof window.alertKey === "function" && window.alertKey({ kind: "task_overdue", ref: "7" }, "radar") === "task:7" && window.alertKey({ k: "task", id: 7 }, "inbox") === "task:7");
      if (!api) fail.push(`${w}: window.alertKey غير مكشوف أو غير متسق`);
      const ax = await p.evaluate(() => { if (typeof axNext !== "function") return ""; const o = axNext({ view: "home", title: "", ent: null }); return (o.body || []).join("\n") + "\n" + (o.src || []).join("\n"); });
      if (!/الحالة الموحدة/.test(ax) || !/procState/.test(ax)) fail.push(`${w}: المساعد لا يقرأ الحالة الموحدة: ${ax.slice(0, 160)}`);
    }
    const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ow > 1) fail.push(`${w}: تمرير أفقي ${ow}px`);
    if (errs.length) fail.push(`${w}: أخطاء JS: ` + [...new Set(errs)].join(" | "));
    await ctx.close();
  }
  await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("OK" + (BEFORE ? " (قبل)" : "") + ": الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

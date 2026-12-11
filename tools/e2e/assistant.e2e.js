// v290: «مساعد إنجاز» الموحد في متصفح حقيقي ببيانات اصطناعية (seed.js/fake.js)، بلا أي اتصال خارجي.
// يتحقق من: نقطة دخول واحدة (الأزرار العائمة القديمة مخفية، وصفحتا Copilot والمساعد الذكي تفتحان المساعد)، الأسئلة الإلزامية الإحدى عشرة
// تُجاب بشارة مصدر وبلا أخطاء، مسار Copilot (انتقال وعودة) بلا رقم مدني ولا أسماء، حفظ الرد ملاحظة «من Copilot — غير متحقق»،
// المسودة لا تُنفذ إلا بضغطة، السجل المحلي بلا بيانات حساسة، لوحة المفاتيح على الجوال (visualViewport). صور: آيفون، تابلت، ماك فاتح وداكن.
// التشغيل: node tools/e2e/assistant.e2e.js [مجلد الصور، الافتراضي /tmp/wt-ai/shots-ai]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || path.join(ROOT, "shots-ai");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const CID = "299999999990";
fs.mkdirSync(OUT, { recursive: true });

function extra(){
  const D = window.__DB, iso = d => d.toISOString().slice(0, 10), day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }, ts = n => day(n) + "T09:00:00Z";
  const ref = (id, list) => { const r = D.refs.find(x => x.id === id); if (r) r.data.list = list; };
  ref("mosques", [{ id:"m1", name:"عبدالله المبارك", area:"الصالحية", gov:"العاصمة" }, { id:"m2", name:"الدولة الكبير", area:"القبلة", gov:"العاصمة" }, { id:"m3", name:"النور", area:"حولي", gov:"حولي" }]);
  ref("comms", [{ name:"الهندية" }, { name:"الفلبينية" }, { name:"البنغالية" }]);
  ref("docs", [{ no:"2611-50", date:day(-40), subj:"موافقة دروس", comm:"الهندية", start:day(-38), end:day(140) }]);
  const A = (id, n, o) => ({ id, dept:"com_m", data:{ n, type:"درس ديني", comm:"الهندية", mosque:"m1", lect:"الشيخ أحمد سالم", time:"بعد صلاة العشاء", days:[1, 3], status:"مجدول", start:day(-30), end:day(90), ...o } });
  D.acts.push(A("a1", 1, { doc:"2611-50" }), A("a2", 2, { comm:"الفلبينية", lect:"الشيخ يوسف حمد" }), A("a3", 3, { type:"محاضرة دينية", comm:"البنغالية", mosque:"m3", end:day(8), lect:"الشيخ محمد" }),
    A("a4", 4, { comm:"الفلبينية", mosque:"m2", end:day(20), lect:"" }), A("a5", 5, { comm:"الهندية", mosque:"m2", time:"بعد صلاة المغرب", days:[5] }));
  D.khatibs.push({ id:"k1", data:{ mosque:"عبدالله المبارك", pri:"خطيب أول", bak:"خطيب احتياط", comm:"الهندية" } }, { id:"k2", data:{ mosque:"النور", pri:"خطيب ثان", comm:"البنغالية" } });
  const fr = []; { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); while (fr.length < 8) { if (d.getDay() === 5 && iso(d) <= day(0)) fr.push(iso(d)); d.setDate(d.getDate() + 1); if (iso(d) > day(0)) break; } }
  D.sermons = fr.flatMap((f, i) => [{ id:"s1" + i, fri:f, kh_id:"k1", who:i % 3 ? "pri" : "bak" }, { id:"s2" + i, fri:f, kh_id:"k2", who:i === 1 ? "none" : "pri" }]);
  D.permits = [{ id:"p1", no:"P-2611-001", act_id:"a1", until:day(-3), revoked:false, issued_at:ts(-35), issued_by:"u1", code:"12345678", data:{ mosque:"عبدالله المبارك", sheikh:"الشيخ أحمد سالم", comm:"الهندية" } }];
  (D.requests = D.requests || []).push({ id:"r1", no:41, status:"بانتظار الموافقة", created_at:ts(-6), updated_at:ts(-6), data:{ comm:"الهندية", coord:"منسق تجريبي", subj:"طلب درس أسبوعي", acts:[] } });
  D.tasks.push({ id:"00000000-0000-4000-8000-100000000077", no:77, title:"اعتماد خطة الدروس", assignee:"u1", assigner:"u5", due:day(-2), status:"جديدة", waiting:"mgr", created_at:ts(-10) });
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const open = async (w, h, name, dark) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, locale: "ar-KW", serviceWorkers: "block", isMobile: false, hasTouch: w < 900, colorScheme: dark ? "dark" : "light" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg|microsoft|office|live\.com|msauth|openstreetmap|tile/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(d => { localStorage.setItem("uid", "u1"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); window.__PERMS = ["iban_view", "fin_export"];
      if (d) localStorage.setItem("jal9:theme", JSON.stringify("dark")); }, !!dark);
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(extra);
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    await ctx.addInitScript(() => { window.__opened = []; window.__clip = null; window.open = u => { window.__opened.push(String(u)); return null; };
      try { Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { window.__clip = t; }, readText: async () => window.__clipIn || "" }, configurable: true }); } catch (_) {} });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant|is not a function|Cannot read/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    p.on("dialog", d => d.accept());
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(1200);
    await p.evaluate(dk => { try { tourEnd(); } catch (e) {} document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew,#tr-card,#tr-ov").forEach(x => x.remove());
      if (dk) document.documentElement.setAttribute("data-theme", "dark"); }, !!dark);
    return { ctx, p };
  };
  const ask = async (p, q) => { const n0 = await p.locator("#ia .ia-a").count(); await p.fill("#ia-q", q); await p.press("#ia-q", "Enter");
    await p.waitForFunction(n => document.querySelectorAll("#ia .ia-a:not(.ia-wait)").length > n && !document.querySelector("#ia .ia-wait"), n0, { timeout: 8000 }).catch(() => errs.push("لا إجابة: " + q));
    return p.evaluate(() => { const m = [...document.querySelectorAll("#ia .ia-a")].pop(); return { badge: m?.querySelector(".ia-badge")?.textContent || "", title: m?.querySelector("h4")?.textContent || "", text: m?.innerText || "", rows: m?.querySelectorAll("tbody tr").length || 0, src: m?.querySelectorAll(".ia-src").length || 0 }; }); };

  /* ---- ماك 1440 فاتح ---- */
  { const { ctx, p } = await open(1440, 900, "mac");
    const legacy = await p.evaluate(() => ["#ax-fab", "#cp-fab", "#cpfab"].map(s => { const e = document.querySelector(s); return e && getComputedStyle(e).display !== "none" && !e.hidden ? s : null; }).filter(Boolean));
    if (legacy.length) errs.push("أزرار عائمة قديمة ظاهرة: " + legacy.join(","));
    if (!(await p.locator("#ia-btn").isVisible())) errs.push("زر مساعد إنجاز غير ظاهر في الشريط العلوي");
    await p.evaluate(() => go("aihub")); await p.waitForTimeout(300);
    if (!(await p.locator("#ia").isVisible())) errs.push("صفحة المساعد الذكي القديمة لم تُعد إلى المساعد الموحد");
    await shot(p, "ia-mac-welcome.png");
    const need = [["شنو المطلوب مني اليوم؟", "المطلوب منك اليوم"], ["الأنشطة التي تحتاج تجديدًا", "تجديد"], ["التصاريح المتأخرة", "التصاريح المتأخرة"], ["وين التعارضات؟", "تعارض"],
      ["ترتيب الخطباء بعدد الخطب", "ترتيب الخطباء"], ["توزيع الأنشطة على الجاليات", "توزيع"], ["تقرير شهري", "التقرير الشهري"], ["قارن هذا الشهر بالشهر الماضي", "مقارنة"],
      ["المعاملات التي تحتاج رئيس القسم", "رئيس القسم"], ["نواقص كشف المكافآت", "نواقص كشف المكافآت"], ["البيانات الناقصة", "البيانات الناقصة"]];
    const res = {};
    for (const [q, t] of need) { const r = await ask(p, q); res[q] = r;
      if (!r.title.includes(t)) errs.push(`«${q}» ⇒ عنوان غير متوقع: ${r.title}`); if (r.badge !== "بيانات إنجاز") errs.push(`«${q}» بلا شارة بيانات إنجاز: ${r.badge}`); if (!r.src) errs.push(`«${q}» بلا مصدر`); }
    if (!res["وين التعارضات؟"].rows) errs.push("التعارض لم يجد النشاطين المتعارضين");
    if (!res["التصاريح المتأخرة"].rows) errs.push("لم يُكتشف التصريح المنتهي لنشاط جارٍ");
    if (!res["ترتيب الخطباء بعدد الخطب"].rows) errs.push("ترتيب الخطباء فارغ");
    if (!res["المعاملات التي تحتاج رئيس القسم"].rows) errs.push("لم تظهر المهمة بانتظار رئيس القسم");
    if (!/تجديد/.test(res["الأنشطة التي تحتاج تجديدًا"].text) || !res["الأنشطة التي تحتاج تجديدًا"].rows) errs.push("التجديد بلا نتائج");
    await p.evaluate(() => { const m = [...document.querySelectorAll("#ia .ia-a")].find(x => /توزيع/.test(x.textContent)); m?.scrollIntoView({ block: "start" }); });
    await shot(p, "ia-mac-table.png");
    /* السطر ينقل إلى السجل */
    await p.evaluate(() => { const m = [...document.querySelectorAll("#ia .ia-a")].find(x => /تعارض/.test(x.querySelector("h4")?.textContent || "")); m?.querySelector("tr[data-iarow]")?.click(); }); await p.waitForTimeout(400);
    if (await p.evaluate(() => document.getElementById("drawer")?.hidden !== false)) errs.push("سطر النتيجة لم يفتح النشاط"); else await shot(p, "ia-mac-drawer-context.png");
    const ctxLine = await p.locator(".ia-ctx").innerText().catch(() => "");
    await p.evaluate(() => closeDrawer()); await p.waitForTimeout(200);
    if (!/نشاط/.test(ctxLine)) errs.push("مدير السياق لم يقرأ السجل المفتوح: " + ctxLine);
    /* المعرفة */
    const kb = await ask(p, "كيف أصدر تصريح درس؟"); if (!/قاعدة المعرفة|مساعد إنجاز/.test(kb.badge)) errs.push("سؤال الإجراء لم يذهب للمعرفة: " + kb.badge);
    /* Copilot: انتقال وعودة */
    const cp = await ask(p, `صغ خطاب شكر للشيخ أحمد سالم على درسه، رقمه المدني ${CID} وهاتفه 99887766`);
    if (cp.badge !== "Copilot · انتقال") errs.push("الصياغة لم تُوجّه إلى Copilot: " + cp.badge);
    if (/التزم|⟦/.test(cp.text.split("ما الذي سيُنسخ")[0])) errs.push("النص المجهز معروض افتراضيًا");
    await shot(p, "ia-mac-copilot-1.png");
    await p.locator("#ia .ia-a").last().locator("[data-iacpgo]").click(); await p.waitForTimeout(300);
    const st = await p.evaluate(() => ({ o: window.__opened.slice(), c: window.__clip || "" }));
    if (!/m365\.cloud\.microsoft|copilot\.cloud\.microsoft/.test(st.o.pop() || "")) errs.push("لم يُفتح Copilot");
    for (const bad of [CID, "99887766", "أحمد سالم"]) if (st.c.includes(bad)) errs.push("نص Copilot يحوي بيانات حساسة: " + bad);
    if (!/\[رقم مدني محجوب\]/.test(st.c)) errs.push("لم يُحجب الرقم المدني");
    await p.evaluate(c => { window.__clipIn = "مسودة خطاب شكر\nنشكر [اسم] على جهوده. تواصل على 99887766 أو " + c; }, CID);
    await p.locator("#ia .ia-a").last().locator("[data-iapaste]").click(); await p.waitForTimeout(200);
    await shot(p, "ia-mac-copilot-2.png");
    const n0 = await p.evaluate(() => (window.__DB.notes || []).length);
    await p.locator("#ia .ia-a").last().locator("[data-iasave]").click(); await p.waitForTimeout(600);
    const note = await p.evaluate(() => (window.__DB.notes || []).slice(-1)[0]), nb = JSON.stringify(note || {});
    if ((await p.evaluate(() => (window.__DB.notes || []).length)) !== n0 + 1) errs.push("لم يُحفظ رد Copilot ملاحظة");
    if (!/من Copilot — غير متحقق/.test(nb)) errs.push("الملاحظة بلا وسم «من Copilot — غير متحقق»");
    if (nb.includes(CID) || nb.includes("99887766")) errs.push("الملاحظة تحوي بيانات حساسة");
    /* المسودة لا تُنفّذ إلا بضغطة */
    const t0 = await p.evaluate(() => (window.__DB.tasks || []).length);
    const dr = await ask(p, "ذكرني باجر أراجع موافقات الجالية الفلبينية");
    if (dr.badge !== "مسودة إجراء") errs.push("التذكير لم يصبح مسودة: " + dr.badge);
    if ((await p.evaluate(() => (window.__DB.tasks || []).length)) !== t0) errs.push("المسودة نُفّذت بلا ضغطة");
    if (!(await p.locator("#ia .ia-a").last().locator("[data-iadraft]").count())) errs.push("بطاقة المسودة بلا زر المراجعة");
    await shot(p, "ia-mac-draft.png");
    const blk = await ask(p, "اعتمد كشف المكافآت لهذا الشهر"); if (!/غير متاح/.test(blk.title)) errs.push("الإجراء المالي لم يُمنع");
    /* السجل المحلي بلا بيانات حساسة */
    await p.click('[data-iaside="hist"]'); await p.waitForTimeout(200);
    const H = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /ia-h:/.test(k))));
    if (H.includes(CID) || H.includes("99887766") || H.includes("أحمد سالم")) errs.push("السجل المحلي يحوي بيانات حساسة");
    if (!/صغ خطاب/.test(H)) errs.push("السجل المحلي لم يحفظ المحادثة");
    await shot(p, "ia-mac-history.png");
    await p.click('[data-iaside="set"]'); await p.waitForTimeout(500); await shot(p, "ia-mac-settings.png");
    await p.click("[data-iacpset]"); await p.waitForTimeout(700);
    if (!(await p.locator("#ax-panel").isVisible())) errs.push("إعدادات تكامل Copilot القديمة لم تُفتح"); else await shot(p, "ia-mac-legacy-copilot-settings.png");
    await p.evaluate(() => axToggle(false)); await p.click("#ia-btn"); await p.waitForTimeout(200);
    await p.click("[data-iawide]"); await p.waitForTimeout(200); await shot(p, "ia-mac-wide.png");
    const ov = await p.evaluate(() => [...document.querySelectorAll("#ia *")].some(e => { const r = e.getBoundingClientRect(); return r.width && r.left < -1; }));
    if (ov) errs.push("محتوى خارج اللوحة على الحاسوب");
    await ctx.close(); }

  /* ---- بعد تطبيق B11: الأدوات من دوال الخادم (assistant_*) وسجل التدقيق المختصر ---- */
  { const { ctx, p } = await open(1440, 900, "mac-b11");
    await p.evaluate(() => { const D = window.__DB; D.alog = []; D.rpcFns = Object.assign(D.rpcFns || {}, {
      assistant_caps: () => ({ v:"1.0.0", audit:true, tools:["renew","permits_late","conflicts","comm_dist","khatib_rank","missing_data","head_wait","month_stats"] }),
      assistant_conflicts: () => ({ title:"تعارض الأنشطة", lines:["1 تعارض بين الأنشطة القائمة."], cols:[["a","النشاط"],["b","يتعارض مع"],["k","السبب"],["time","الوقت"]], rows:[{ _tok:"act:a1", a:"#1", b:"#2", k:"المسجد نفسه", time:"بعد صلاة العشاء" }], empty:"", src:[{ l:"الأنشطة (acts)", go:"acts" }] }),
      assistant_month_stats: a => { D.monthArg = a; return { title:"التقرير الشهري · " + (a.p_month || ""), lines:[], cols:[["label","المؤشر"],["n","العدد"]], rows:[{ label:"أنشطة قائمة خلال الشهر", n:7 }], src:[] }; },
      assistant_log: a => { D.alog.push(a); return null; } }); });
    await p.click("#ia-btn"); await p.waitForTimeout(200);
    const r = await ask(p, "وين التعارضات؟ المحاضر 299999999990");
    if (!/دالة خادم/.test(r.text)) errs.push("B11: الإجابة لم تأتِ من دالة الخادم");
    const m = await ask(p, "تقرير شهر نوفمبر 2026"); if ((await p.evaluate(() => window.__DB.monthArg?.p_month)) !== "2026-11") errs.push("B11: الشهر لم يُمرَّر بصيغة yyyy-mm");
    const L = await p.evaluate(() => window.__DB.alog);
    if (!L.length || L.some(x => !["data","kb","copilot","draft","help","tool"].includes(x.p_route))) errs.push("B11: سجل التدقيق لم يُستدعَ بمسار صالح: " + JSON.stringify(L));
    if (JSON.stringify(L).includes("299999999990") || JSON.stringify(L).includes("التعارضات؟")) errs.push("B11: سجل التدقيق يحمل نص السؤال");
    await shot(p, "ia-mac-b11.png"); await ctx.close(); }

  /* ---- مراسلات وثيقة: دوال B12 (قراءة فقط) خلف فحص التوفر، ولا تُرسل نتائجها إلى Copilot ---- */
  { const { ctx, p } = await open(1440, 900, "mac-b12");
    await p.click("#ia-btn"); await p.waitForTimeout(200);
    /* v323: قبل تطبيق B12 يجيب المساعد من كتب وثيقة المحمّلة بصلاحيات الموظف بدل «غير مفعّلة» */
    const off = await ask(p, "الكتب اللي ما انرد عليها"); if (!/كتب وثيقة/.test(off.title)) errs.push("B12 غير مطبّقة: لم يُجب من كتب وثيقة المحمّلة: " + off.title);
    await p.evaluate(() => { const D = window.__DB; D.rpcFns = Object.assign(D.rpcFns || {}, {
      wqx_available: () => ({ v:"B12", mode:"read" }),
      wqx_q_unanswered: a => { D.wqArg = a; return [{ id:"w7102", no:"2612-7102", subj:"طلب إفادة عن نشاط دعوي", date:"2026-12-01", days:9 }]; },
      wqx_q_today: () => [{ id:"w7110", no:"2612-7110", subj:"رد على طلب دورة", dir:"وارد", outcome:"موافقة", confirmed:false }] }); });
    await p.evaluate(() => { IA.wqx = undefined; });
    const un = await ask(p, "الكتب اللي ما انرد عليها");
    if (!un.rows || !/2612-7102/.test(un.text)) errs.push("B12: طلباتنا بلا رد لم تُعرض"); if ((await p.evaluate(() => window.__DB.wqArg?.p_days)) !== 7) errs.push("B12: p_days لم يُمرَّر");
    const td = await ask(p, "شنو وصل من وثيقة اليوم؟");
    if (!/غير مؤكد/.test(td.text) || !/استنتاج آلي/.test(td.text)) errs.push("B12: النتيجة غير المؤكدة بلا تنبيه أنها استنتاج آلي");
    await shot(p, "ia-mac-b12.png");
    await p.evaluate(() => document.querySelector("#ia .ia-a:last-of-type tr[data-iarow]")?.click()); await p.waitForTimeout(300);
    await p.evaluate(() => { try { closeDrawer(); } catch (_) {} if (!IA.open) iaToggle(true); });
    await ask(p, "صغ خطاب متابعة للجهة");
    await p.locator("#ia .ia-a").last().locator("[data-iacpgo]").click(); await p.waitForTimeout(300);
    const clip = await p.evaluate(() => window.__clip || "");
    if (/2612-71|وثيقة اليوم|رد على طلب/.test(clip)) errs.push("B12: نتائج وثيقة وصلت إلى نص Copilot");
    await ctx.close(); }

  /* ---- ماك 1440 داكن ---- */
  { const { ctx, p } = await open(1440, 900, "mac-dark", true);
    await p.click("#ia-btn"); await p.waitForTimeout(200); await shot(p, "ia-mac-dark-welcome.png");
    await ask(p, "وين التعارضات؟"); await ask(p, "صغ خطاب شكر لمنسق الجالية"); await shot(p, "ia-mac-dark-chat.png"); await ctx.close(); }

  /* ---- تابلت ---- */
  { const { ctx, p } = await open(820, 1180, "tablet");
    await p.click("#ia-btn"); await p.waitForTimeout(200); await ask(p, "توزيع الأنشطة على الجاليات"); await shot(p, "ia-tablet.png"); await ctx.close(); }

  /* ---- آيفون 390×844 مع لوحة مفاتيح محاكاة ---- */
  for (const dark of [false, true]) { const nm = dark ? "iphone-dark" : "iphone";
    const { ctx, p } = await open(390, 844, nm, dark);
    if (!(await p.locator("#ia-btn").isVisible())) errs.push(nm + ": زر المساعد غير ظاهر");
    await p.click("#ia-btn"); await p.waitForTimeout(300);
    const full = await p.evaluate(() => { const r = document.getElementById("ia").getBoundingClientRect(); return r.width >= innerWidth - 1 && r.height >= innerHeight - 2; });
    if (!full) errs.push(nm + ": المساعد ليس شاشة كاملة");
    await shot(p, `ia-${nm}-welcome.png`);
    await ask(p, "التصاريح المتأخرة"); await ask(p, "ترتيب الخطباء بعدد الخطب");
    await shot(p, `ia-${nm}-chat.png`);
    /* لوحة المفاتيح: مساحة مرئية 844-336 */
    await p.evaluate(() => { const fake = Object.assign(new EventTarget(), { height: 508, width: 390, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(window, "visualViewport", { value: fake, configurable: true }); iaVV(); document.getElementById("ia-q").focus(); });
    await p.waitForTimeout(200);
    const kb = await p.evaluate(() => { const f = document.querySelector(".ia-form").getBoundingClientRect(); return { bottom: f.bottom, top: f.top }; });
    if (kb.bottom > 508 + 1 || kb.top < 300) errs.push(`${nm}: مربع الكتابة لا يلتصق فوق لوحة المفاتيح (${JSON.stringify(kb)})`);
    await shot(p, `ia-${nm}-keyboard.png`);
    const ov = await p.evaluate(() => { const P = document.getElementById("ia").getBoundingClientRect(); return [...document.querySelectorAll("#ia *")].some(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > P.right + 1 || r.left < P.left - 1) && !e.closest(".ia-tw"); }); });
    if (ov) errs.push(nm + ": تجاوز أفقي");
    await ctx.close(); }

  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); console.log(shots.join("\n")); process.exit(1); }
  console.log("OK: مساعد إنجاز الموحد بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

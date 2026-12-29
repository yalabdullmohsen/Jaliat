// JL-PORTAL-HOME (v239): يفتح «بوابة إنجاز» بحساب منسق اصطناعي في متصفح حقيقي ويفحص:
// «ما ينتظرك» في الرئيسية، ومسودة «طلب جديد» (تُحفظ وتُستعاد بعد إعادة التحميل وتُمسح بعد الإرسال)،
// والتحقق الفوري من الحقول، والنسخ من نشاط سابق، ورحلة الطلب، وصفحتي التحقق وتأكيد الخطبة، بالعربية والإنجليزية والإندونيسية والأردية.
// كل البيانات اصطناعية، وخادم Supabase وهمي. التشغيل: node tools/e2e/portal-home.e2e.js
// اللقطات: SHOTS=/tmp/x node tools/e2e/portal-home.e2e.js (و ROOT=<مجلد> لتصوير نسخة أخرى، و ONLY_SHOTS=1 لتجاوز الفحوص)
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = process.env.ROOT || path.join(__dirname, "..", "..");
const SHOTS = process.env.SHOTS || "", ONLY = !!process.env.ONLY_SHOTS;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/json" };
const D = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const ME = { ok: true, comm: "الإندونيسية", dept: "com_m", me: { name: "عبدالله المنسق التجريبي", role: "منسق", civil: "", phone: "" },
  mosques: [{ name: "مسجد الاختبار الأول", gov: "العاصمة", area: "المرقاب" }, { name: "مسجد الاختبار الثاني", gov: "حولي", area: "السالمية" }],
  acts: [{ id: "a1", type: "درس ديني", title: "أحكام الصلاة", mosque: "مسجد الاختبار الأول", days: [1, 3], time: "بعد صلاة المغرب", lect: "الشيخ تجريبي أ", status: "قائم", grp: "now" },
    { id: "a2", type: "حلقة تحفيظ", title: "تحفيظ جزء عم", mosque: "مسجد الاختبار الثاني", days: [5], time: "بعد صلاة العصر", lect: "الشيخ تجريبي ب", status: "قائم", grp: "now" }],
  approvals: [{ no: "9001", end: D(10), answer: null, acts: [{ type: "درس ديني", mosque: "مسجد الاختبار الأول", days: [1], time: "بعد صلاة المغرب" }] },
    { no: "9002", end: D(12), answer: "نعم", acts: [{ type: "حلقة تحفيظ", mosque: "مسجد الاختبار الثاني" }] }],
  permits: [{ id: "p1", no: "77-1", code: "c0de", act: "a1", mosque: "مسجد الاختبار الأول", sheikh: "الشيخ تجريبي أ", until: D(6) }, { id: "p2", no: "77-2", code: "c0df", act: "a2", mosque: "مسجد الاختبار الثاني", until: D(120) }],
  requests: [{ no: 501, kind: "جديد", subj: "طلب درس ديني", status: "قيد المراجعة", stage: "دراسة الطلب", date: D(-3), reply: "يرجى إرفاق السيرة الذاتية للمحاضر." },
    { no: 502, kind: "استفسار", subj: "سؤال عن موعد الخطبة", status: "مكتمل", stage: "مكتمل", date: D(-1), reply: "الموعد يوم الجمعة القادم." },
    { no: 503, kind: "تجديد", subj: "تجديد الموافقة 8800", status: "معتمد", stage: "معتمد", date: D(-20), done: true, doc: "8800" }],
  team: [], news: [], circulars: [{ no: 7, kind: "تعميم", title: "مواعيد الدروس في الشتاء", body: "نص تجريبي", at: "2026-12-16T07:05:00Z" }], accounts: [] };
const JOURNEY = { stages: [{ k: "in", t: "استلام الطلب", at: D(-3) }, { k: "study", t: "دراسة الطلب", at: D(-2) }, { k: "letter", t: "الكتاب الرسمي", typ: 3 }, { k: "approval", t: "الموافقة", typ: 7 }, { k: "permit", t: "التصريح", typ: 2 }, { k: "start", t: "بدء النشاط", typ: 3 }], cur: 1, eta: D(15), est: true };
const PERMIT = { found: true, valid: true, revoked: false, started: true, day_ok: true, no: "77-1", sheikh: "الشيخ تجريبي أ", mosque: "مسجد الاختبار الأول", topic: "أحكام الصلاة", issued: D(-30), date: D(-30), time: "بعد صلاة المغرب", until: D(6), head: "رئيس القسم", prayer: "", days: [] };
const LANGS = (process.env.LANGS || "ar,en,id,ur").split(",");

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "portal.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(); const errs = [], fail = [], calls = [];
  const mk = async (w, lang) => {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: w < 500 ? 2 : 1 });
    await ctx.addInitScript(l => { if (!sessionStorage.getItem("init")) { sessionStorage.setItem("init", "1"); localStorage.setItem("pc-tg1", "1"); localStorage.setItem("pc-tg2", "1"); if (l !== "ar") localStorage.setItem("pc-lang", l); } }, lang);
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/, async rt => { const u = rt.request().url(), fn = (/\/rpc\/([\w]+)/.exec(u) || [])[1]; if (fn) calls.push(fn);
      const body = fn === "portal_me" ? ME : fn === "portal_me_journey" ? JOURNEY : fn === "verify_permit" ? PERMIT : fn === "sermon_info" ? { ok: true, name: "الشيخ تجريبي أ", mosque: "مسجد الاختبار الأول", area: "العاصمة", done: [D(-7), D(-14)] }
        : fn === "portal_me_submit" ? { ok: true, no: 601 } : fn === "portal_me_requests" ? { ok: true, items: [] } : fn === "portal_me_permits" ? { ok: true, permits: ME.permits }
        : fn && /comms|sermons|permits|reclinks|awards|recreqs|_inbox|signups|accounts|calendar/.test(fn) ? [] : fn === "portal_me_topic" ? null : fn ? { ok: true } : {};
      await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }); });
    const p = await ctx.newPage();
    p.on("pageerror", x => errs.push(lang + " " + w + ": " + x.message));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(m.text()); });
    return { ctx, p };
  };
  const shot = async (p, name) => { if (!SHOTS) return; await p.evaluate(() => document.getElementById("tg")?.remove()); await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); };
  const tab = async (p, k) => { await p.evaluate(() => document.getElementById("tg")?.remove()); await p.evaluate(k => { tab = k; draw(); }, k); await p.waitForTimeout(500); };
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

  for (const lang of LANGS) for (const w of [390, 1440]) {
    const { ctx, p } = await mk(w, lang);
    await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await p.waitForTimeout(1800);
    await tab(p, "home"); await shot(p, `home-${lang}-${w}`);
    if (!ONLY && w === 390) {
      const todo = await p.locator(".ph-todo").count();
      if (!todo) fail.push(lang + ": بطاقة «ما ينتظرك» لم تظهر");
      else { const n = await p.locator(".ph-todo .ph-r").count(); if (n < 4) fail.push(lang + ": «ما ينتظرك» فيها " + n + " بنود والمتوقع 4 على الأقل"); }
      if (await p.locator("text=أنشطة تقترب نهاية موافقتها").count()) fail.push(lang + ": قسم الموافقات القديم مكرر مع «ما ينتظرك»");
      const dir = await p.evaluate(() => document.documentElement.dir); if (dir !== (["ar", "ur", "fa"].includes(lang) ? "rtl" : "ltr")) fail.push(lang + ": اتجاه الصفحة " + dir);
    }
    await tab(p, "new");
    if (!ONLY && w === 390) {
      // النسخ من نشاط سابق يعبّئ النشاط الأول
      await p.locator("[data-phcp]").first().click(); await p.waitForTimeout(400);
      const mos = await p.inputValue('[data-i="0"][data-k="mosRaw"]'); if (mos !== "مسجد الاختبار الأول") fail.push(lang + ": النسخ من نشاط سابق لم يعبّئ المسجد: " + mos);
      // v385: المنطقة تُعبّأ من المسجد المسجل
      if (!(await p.locator('[data-i="0"][data-k="area"]').count())) fail.push(lang + ": لا حقل للمنطقة");
      const ar = await p.inputValue('[data-i="0"][data-k="area"]'); if (ar !== "المرقاب") fail.push(lang + ": المنطقة لم تُعبّأ: " + ar);
      // التحقق الفوري: مسح العنوان ثم مغادرته يُظهر رسالة تحت الحقل
      await p.fill('[data-i="0"][data-k="title"]', ""); await p.locator('[data-i="0"][data-k="title"]').blur(); await p.waitForTimeout(200);
      if (!(await p.locator(".f.inv .ph-e").count())) fail.push(lang + ": لم تظهر رسالة التحقق تحت الحقل الفارغ");
      await p.fill('[data-i="0"][data-k="title"]', "عنوان تجريبي"); await p.fill("#org", "جهة تجريبية"); await p.waitForTimeout(700);
      const dr = await p.evaluate(() => Object.keys(localStorage).filter(k => /^pc-(u:[^:]+:)?draft-/.test(k)) /* v248: مفتاح بهوية المنسق */.map(k => localStorage.getItem(k)).join(""));
      if (!/عنوان تجريبي/.test(dr) || !/جهة تجريبية/.test(dr)) fail.push(lang + ": المسودة لم تُحفظ في localStorage");
      await p.reload(); await p.waitForTimeout(1800); await tab(p, "new");
      const t2 = await p.inputValue('[data-i="0"][data-k="title"]').catch(() => ""), o2 = await p.inputValue("#org").catch(() => "");
      if ((await p.inputValue('[data-i="0"][data-k="area"]')) !== "المرقاب") fail.push(lang + ": المنطقة لم تُستعد من المسودة");
      if (t2 !== "عنوان تجريبي" || o2 !== "جهة تجريبية") fail.push(lang + ": المسودة لم تُستعد بعد إعادة التحميل: " + t2 + " | " + o2);
      if (!(await p.locator(".ph-draft").count())) fail.push(lang + ": لا يظهر شريط «استُعيدت مسودتك»");
      // إرسال ناقص: رسائل تحت كل حقل ناقص
      await p.fill('[data-i="0"][data-k="summary"]', ""); await p.locator('form[data-form="req"] button[type="submit"]').click(); await p.waitForTimeout(300);
      if (!(await p.locator('.f.inv [data-k="summary"], .f.inv .ph-e').count())) fail.push(lang + ": الإرسال الناقص لم يعلّم الحقول");
      await shot(p, `new-${lang}-${w}`);
      await p.fill('[data-i="0"][data-k="summary"]', "نبذة تجريبية"); await p.selectOption('[data-i="0"][data-k="lectOk"]', "معتمد");  await p.selectOption('[data-i="0"][data-k="people"]', { index: 2 });
      /* v743: أكثر من محاضر في الطلب، ويبقى بعد إعادة الرسم، والحد خمسة */
      let nq = null; const nh = q => { if (/portal_me_submit/.test(q.url())) nq = q.postData(); }; p.on("request", nh);
      await p.locator('[data-i="0"][data-k="lect"]').first().fill("محاضر أول"); for (const n of ["ثانٍ", "ثالث"]) { await p.locator("[data-lca]").first().click(); await p.keyboard.type("محاضر " + n); }
      await p.selectOption('[data-i="0"][data-k="lectOk"]', "معتمد"); await p.evaluate(() => draw()); await p.waitForTimeout(300); await shot(p, `new-lect-${lang}-${w}`); if (await p.locator('[data-i="0"][data-k="lect"]').count() !== 3) fail.push(lang + ": المحاضرون لم يبقوا بعد إعادة الرسم");
      { const g = await p.evaluate(() => [lcJoin("د/ محمد العلي"), lcJoin("أحمد / د/ محمد"), lcJoin("أحمد / أحمد")]); if (g.join("|") !== "د/ محمد العلي|أحمد / د/ محمد|أحمد") fail.push(lang + ": «د/ فلان» انقسم: " + g.join("|"));
        await p.locator("[data-lca]").first().click(); await p.keyboard.type("يُحذف"); await p.waitForTimeout(900); await p.locator("[data-lcx]").nth(3).click(); await p.waitForTimeout(900);
        if (await p.evaluate(() => Object.keys(localStorage).some(k => /draft-/.test(k) && /يُحذف/.test(localStorage.getItem(k))))) fail.push(lang + ": المحاضر المحذوف بقي في المسودة"); }
      for (let i = 0; i < 2; i++) await p.locator("[data-lca]").first().click(); if (await p.locator("[data-lca]").first().isVisible()) fail.push(lang + ": لا حد لعدد المحاضرين");
      await p.locator('form[data-form="req"] button[type="submit"]').click(); await p.waitForTimeout(800);
      p.off("request", nh); const lx = (JSON.parse(nq || "{}").p?.acts || [])[0]?.lect; if (lx !== "محاضر أول / محاضر ثانٍ / محاضر ثالث") fail.push(lang + ": محاضرو الطلب: " + lx);
      const left = await p.evaluate(() => Object.keys(localStorage).filter(k => /^pc-(u:[^:]+:)?draft-/.test(k)) /* v248: مفتاح بهوية المنسق */.length);
      if (left) fail.push(lang + ": المسودة لم تُمسح بعد الإرسال الناجح");
      if (!calls.includes("portal_me_submit")) fail.push(lang + ": لم يُرسل الطلب");
      // (طلب يوسف 29/12/2026) لكل نوع أسئلته: الحلقة بلا عنوان ولا نبذة، ولا يضيع ما كُتب عند تبديل النوع، والتجديد بلا موضوع
      { await p.evaluate(() => { tab = "new"; kind = "جديد"; acts = [{}]; FILES = []; draw(); }); const Q = k => p.locator(`[data-i="0"][data-k="${k}"]`), tag = k => Q(k).first().evaluate(x => x.tagName), ty = v => Q("type").selectOption({ index: ["درس ديني", "محاضرة دينية", "دورة علمية", "حلقة تحفيظ"].indexOf(v) });
        await Q("title").fill("عنوان مكتوب"); await ty("حلقة تحفيظ"); if (await tag("title") !== "SELECT" || await tag("summary") !== "SELECT") fail.push(lang + ": الحلقة تطلب عنوانًا مكتوبًا"); if (await Q("title").inputValue()) fail.push(lang + ": عنوان الدرس دخل برنامج الحلقة");
        await p.locator('form[data-form="req"] button[type="submit"]').click(); await p.waitForTimeout(200); await shot(p, `kind-halaqa-${lang}-${w}`);
        if (lang !== "ar") { const left = await p.evaluate(() => [...document.querySelectorAll('form[data-form="req"] .ah ~ *, form[data-form="req"] .att-opt, form[data-form="req"] .note-card')].flatMap(x => [...x.querySelectorAll("*")]).filter(x => !x.children.length && !x.closest(".pk")).map(x => x.textContent + "|" + (x.placeholder || "")).filter(t => /المحف|الحلقة|القرآن|الفئة|الطلاب|السيرة/.test(t))); if (left.length && lang !== "ur" && lang !== "fa") fail.push(lang + ": نص غير مترجم: " + left[0]); }
        await ty("محاضرة دينية"); if (await Q("title").inputValue() !== "عنوان مكتوب") fail.push(lang + ": ضاع العنوان عند تبديل النوع"); if (lang === "en") { await Q("start").focus(); await p.keyboard.type("02032027", { delay: 30 }); } else await Q("start").fill("2027-02-03"); await p.waitForTimeout(150); if (await Q("start").inputValue() !== "2027-02-03") fail.push(lang + ": كتابة التاريخ رقمًا رقمًا: " + await Q("start").inputValue()); if ((await p.evaluate(() => acts[0].days.join())) !== "3") fail.push(lang + ": تاريخ المحاضرة لم يحدد يومها"); await shot(p, `kind-lecture-${lang}-${w}`);
        await ty("دورة علمية"); if (await Q("start").count() !== 1 || await Q("end").count() !== 1 || await Q("start").inputValue()) fail.push(lang + ": تاريخا الدورة"); await shot(p, `kind-course-${lang}-${w}`);
        await ty("حلقة تحفيظ"); await Q("mosRaw").fill("مسجد الاختبار الأول"); await Q("title").selectOption({ index: 1 }); await Q("summary").selectOption({ index: 3 }); await Q("time").selectOption({ index: 2 }); await Q("people").selectOption({ index: 1 }); await Q("lectOk").selectOption("معتمد");
        let kq0 = null; const kh = q => { if (/portal_me_submit/.test(q.url())) kq0 = q.postData(); }; p.on("request", kh); await p.evaluate(() => { acts[0].days = [1]; draw(); }); await p.locator('form[data-form="req"] button[type="submit"]').click(); await p.waitForTimeout(700); p.off("request", kh);
        const A = (JSON.parse(kq0 || "{}").p?.acts || [])[0] || {}; if (A.title !== "حفظ القرآن الكريم" || A.summary !== "الفئة: بنين" || "start" in A || "was" in A) fail.push(lang + ": طلب الحلقة وصل ناقصًا: " + JSON.stringify(A));
        // v826: موافقة بلا نشاط مسجل: دروسها من الكتاب بأسمائها، وتجديدها يفتح الطلب بما لم يُجدَّد وحده
        await p.evaluate(D => { I.approvals.push({ no: "9003", start: "2026-07-06", end: D, rend: D, due: true, answer: null, letter: true, subj: "موافقة درس ديني", acts: [{ id: "L1", type: "درس ديني", mosque: "مسجد الاختبار الأول", days: [5], time: "بعد صلاة المغرب", due: false, by: "a1", pno: "JL-9", pu: "2027-05-23" }, { id: "L2", type: "درس ديني", mosque: "مسجد الاختبار الثاني", area: "السالمية", gov: "حولي", days: [6], time: "بعد صلاة المغرب", due: true }] }); tab = "home"; draw(); apDetails("9003"); }, D(8));
        const sh = await p.locator("#sh").innerText(); if (!/JL-9/.test(sh) || !/مسجد الاختبار الثاني/.test(sh) || lang === "ar" && !/لم يُجدَّد بعد/.test(sh)) fail.push(lang + ": تفاصيل الموافقة: " + sh.slice(0, 200)); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `ap-letter-${lang}-${w}.png`) });
        await p.locator('#sh [data-ra="نعم"]').click(); await p.waitForTimeout(300); const rf = await p.evaluate(() => [tab, kind, ref, acts.map(a => a.mosRaw + a.days + a.time).join("|")].join("/")); if (rf !== "new/تجديد/9003/مسجد الاختبار الثاني6بعد صلاة المغرب") fail.push(lang + ": تجديد موافقة الكتاب: " + rf);
        await p.evaluate(() => { tab = "new"; kind = "تجديد"; ref = ""; acts = [{}]; draw(); }); if (await Q("title").count() || await Q("summary").count()) fail.push(lang + ": التجديد يسأل عن الموضوع"); await p.evaluate(() => { kind = "جديد"; acts = [{}]; tab = "home"; draw(); }); }
      // v384: تعديل نشاط: يُرسل ما تغيّر فقط
      { await tab(p, "acts"); await p.locator("[data-chg]").first().click(); await p.waitForTimeout(400); await shot(p, `chg-${lang}-${w}`);
        let q0 = null; const h = q => { if (/portal_me_submit/.test(q.url())) q0 = q.postData(); }; p.on("request", h); const go1 = () => p.locator('form[data-form="chg"] button[type="submit"]').click();
        await go1(); await p.waitForTimeout(300); if (q0) fail.push(lang + ": أُرسل تعديل بلا تغيير");
        await p.fill("#ch-l", "محاضر آخر"); await p.locator('[data-chd="5"]').click(); await go1(); await p.waitForTimeout(700);
        const d = JSON.parse(q0 || "{}").p || {}, a0 = (d.acts || [])[0] || {}; if (a0.ed !== "edit" || a0.lect !== "محاضر آخر" || !a0.days?.includes(5) || a0.time || a0.mosque || !/المحاضر: محاضر آخر/.test(d.notes || "")) fail.push(lang + ": بيانات التعديل: " + JSON.stringify(a0) + (d.notes || ""));
        /* v743: «تعديل المحاضر» وحده، وأكثر من محاضر */
        await tab(p, "acts"); await p.locator("[data-chg]").first().click(); await p.selectOption("#ch-ed", "lect"); if (await p.locator("#ch-m").isVisible() || !(await p.locator("#ch-l").isVisible())) fail.push(lang + ": «تعديل المحاضر» لا يعرض المحاضر وحده");
        await p.fill("#ch-l", "محاضر أول"); await p.click("[data-lca]"); await p.keyboard.type("محاضر ثانٍ"); await p.click("[data-lca]"); await p.keyboard.type("محاضر ثالث"); await p.locator("[data-lcx]").nth(0).click(); await shot(p, `chg-lect-${lang}-${w}`); q0 = null; await go1(); await p.waitForTimeout(700);
        const l0 = (JSON.parse(q0 || "{}").p?.acts || [])[0] || {}; if (l0.ed !== "edit" || l0.lect !== "محاضر ثانٍ / محاضر ثالث" || l0.days || l0.mosque) fail.push(lang + ": أكثر من محاضر: " + JSON.stringify(l0));
        await tab(p, "acts"); await p.locator("[data-chg]").first().click(); await p.selectOption("#ch-ed", "notmine"); if (await p.locator("#ch-l").isVisible()) fail.push(lang + ": الحقول ظاهرة مع «ليس تابعًا لي»"); q0 = null; await go1(); await p.waitForTimeout(600); if (!/"ed":"notmine"/.test(q0 || "")) fail.push(lang + ": «ليس تابعًا لي» لم يُرسل"); p.off("request", h); }
      // v383: استبدال الخطيب: الرقم المدني للبديل إلزامي ويُرسل مع الطلب ولا يبقى في الجهاز
      await tab(p, "new"); await p.locator('[data-kind="استبدال"]').click(); await p.waitForTimeout(400);
      await p.fill("#sb-m", "مسجد الاختبار الأول"); await p.fill("#sb-n", "بديل تجريبي"); await p.locator("[data-fri]").first().click(); await shot(p, `subst-${lang}-${w}`);
      let sent = null; const on = q => { if (/portal_me_submit/.test(q.url())) sent = q.postData(); }; p.on("request", on);
      await p.locator('form[data-form="subst"] button[type="submit"]').click(); await p.waitForTimeout(400); if (sent) fail.push(lang + ": أُرسل الاستبدال بلا رقم مدني");
      await p.fill("#sb-c", "1".repeat(12)); await p.locator('form[data-form="subst"] button[type="submit"]').click(); await p.waitForTimeout(700);
      if (!/"subCid":"1{12}"/.test(sent || "")) fail.push(lang + ": الرقم المدني للبديل لم يُرسل"); if (await p.evaluate(() => Object.values(localStorage).join().includes("1".repeat(12)))) fail.push(lang + ": الرقم المدني بقي في الجهاز"); p.off("request", on);
    } else await shot(p, `new-${lang}-${w}`);
    await p.evaluate(() => openJourney(501)); await p.waitForTimeout(700); await shot(p, `journey-${lang}-${w}`);
    if (!ONLY && w === 390 && !(await p.locator(".jr-s.cur.open").count())) fail.push(lang + ": المرحلة الحالية لا تُفتح تلقائيًا في رحلة الطلب");
    await ctx.close();
  }
  for (const w of [390, 1440]) for (const lang of ["ar", "en", "ur"]) {
    const { ctx, p } = await mk(w, lang);
    await p.goto(`${base}/sermon.html#tok-test`); await p.waitForTimeout(900); await shot(p, `sermon-${lang}-${w}`);
    if (!ONLY && lang === "en" && w === 390 && !(await p.locator("text=Friday").count())) fail.push("sermon: لم تُترجم للإنجليزية");
    if (lang === "ar") { await p.goto(`${base}/verify.html#p1.c0de`); await p.waitForTimeout(900); await shot(p, `verify-${w}`);
      if (!ONLY && !(await p.locator("text=مسموح الآن").count())) fail.push("verify: لم يظهر «مسموح الآن» لتصريح ساري");
      await p.goto(`${base}/verify.html#bad`); await p.reload(); await p.waitForTimeout(500); if (!ONLY && !(await p.locator("text=رابط غير صالح").count())) fail.push("verify: الرابط الناقص لم يُرفض"); }
    await ctx.close();
  }
  await b.close(); srv.close();
  if (errs.length) fail.push("أخطاء JS: " + [...new Set(errs)].join(" | "));
  if (!ONLY && fail.length) { console.error("FAIL\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("OK: الرئيسية والمسودة والتحقق الفوري ورحلة الطلب والصفحات العامة" + (SHOTS ? "، واللقطات في " + SHOTS : ""));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

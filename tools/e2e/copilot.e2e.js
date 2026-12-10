// v254: «مساعد إنجاز الذكي — مدعوم من Microsoft 365 Copilot» في متصفح حقيقي ببيانات اصطناعية (seed.js/fake.js) وGraph مُقلَّد بالكامل
// (لا اتصال حقيقي بـ Microsoft هنا: الاختبار الحقيقي بحساب الوزارة يتطلب المالك/المسؤول). يتحقق من:
// 1) المفتاح مغلق ⇒ الطلب إلى Graph يحمل السؤال المقنّع وسياقًا وصفيًا فقط (لا اسم جهة ولا رقم مدني ولا مرفقات) والويب مغلق،
// 2) مدير الإدارة العامة يفعّل المفتاح عبر settings_set ⇒ يُرسل سياق مصرّح مقنّع بعلامات الحدود ومراجع تفتح المعاملة،
// 3) 403 ⇒ رسالة سبب واضحة وبديل غير متكامل والمساعد المحلي، 4) شاشة «حالة تكامل Copilot». صور 1440 و390.
// التشغيل: node tools/e2e/copilot.e2e.js [مجلد الصور، الافتراضي /tmp/copilot-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/copilot-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const CID = "299012345678";
fs.mkdirSync(OUT, { recursive: true });
const b64 = s => Buffer.from(s).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const JWT = "h." + b64(JSON.stringify({ scp:"Sites.Read.All Mail.Read People.Read.All Chat.Read ChannelMessage.Read.All ExternalItem.Read.All User.Read" })) + ".s";

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const run = async (w, h, name, steps) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    const G = { bodies: [], mode: "ok", reply: "" };
    await ctx.route(/graph\.microsoft\.com/, async rt => { const u = rt.request().url(), body = rt.request().postData();
      if (G.mode === "403") return rt.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: "Forbidden", message: "license" } }) });
      if (/\/copilot\/conversations$/.test(u)) return rt.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: "conv-1", turnCount: 0 }) });
      if (/chatOverStream$/.test(u)) { G.bodies.push(JSON.parse(body)); const q = JSON.parse(body).message.text, R = (t, n) => ({ id: "conv-1", messages: [{ "@odata.type": "#microsoft.graph.copilotConversationResponseMessage", id: "m" + n, text: t }] });
        const fin = { id: "conv-1", turnCount: 1, messages: [{ "@odata.type": "#microsoft.graph.copilotConversationRequestMessage", text: q }, { "@odata.type": "#microsoft.graph.copilotConversationResponseMessage", id: "m1", text: G.reply,
          attributions: [{ attributionType: "citation", providerDisplayName: "كتاب اصطناعي.docx", seeMoreWebUrl: "https://graph.microsoft.com/fake-doc" }] }] };
        return rt.fulfill({ status: 200, contentType: "text/event-stream", body: `data: ${JSON.stringify(R("جارٍ…", 1))}\nid:1\n\ndata: ${JSON.stringify(fin)}\nid:2\n\n` }); }
      return rt.fulfill({ status: 404, body: "{}" }); });
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("dialog", d => d.accept()); if (process.env.DBG) p.on("console", m => console.log("[console]", m.type(), m.text().slice(0, 300)));
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("txc"); }); await p.waitForTimeout(900);
    await steps(p, G);
    await ctx.close();
  };
  /* محاكاة حساب الوزارة: توكن اصطناعي بأذونات ناقصة عمدًا (OnlineMeetingTranscript.Read.All غير ممنوح) */
  const signIn = p => p.evaluate(jwt => { MS.app = {}; MS.account = { username: "employee@example.gov.kw" }; msToken = async () => jwt; }, JWT);
  /* v290: الزر العائم القديم ax-fab لم يعد نقطة دخول؛ إعدادات تكامل Copilot تُفتح من المساعد الموحد ← الإعدادات ← «إعدادات متقدمة» */
  const openCp = async p => { if (!(await p.locator("#ia").isVisible().catch(() => false))) { await p.click("#ia-btn"); await p.waitForTimeout(250); }
    if (!(await p.locator("[data-iacpset]").isVisible().catch(() => false))) { await p.click('[data-iaside="set"]'); await p.waitForTimeout(400); }
    await p.click("[data-iacpset]"); await p.waitForTimeout(700);
    if (await p.locator("[data-cpmback]").isVisible().catch(() => false)) { await p.click("[data-cpmback]"); await p.waitForTimeout(300); }
    if (!(await p.locator("[data-cpmform]").count())) { await p.click('[data-cpmtab="cp"]'); await p.waitForTimeout(500); } };
  const ask = async (p, q) => { await p.fill("#cpm-q", q); await p.press("#cpm-q", "Enter"); await p.waitForTimeout(900); };

  await run(1440, 900, "desktop", async (p, G) => {
    await p.click('[data-txsel="ap:2611-7001"]'); await p.waitForTimeout(500);
    await openCp(p); await shot(p, "cp-1440-signin.png");
    await signIn(p); await p.evaluate(() => axPaint());
    /* 1) المفتاح مغلق */
    G.reply = "هذا رد اصطناعي بسياق وصفي فقط.";
    await ask(p, `ما حالة هذه المعاملة؟ المستفيد ${CID}`);
    const b1 = G.bodies[0] || {}, ctx1 = (b1.additionalContext || []).map(x => x.text).join("");
    if (!b1.message) errs.push("لم يصل طلب Graph");
    else { if (b1.message.text.includes(CID)) errs.push("الرقم المدني في السؤال لم يُحجب");
      if (/الجالية الهندية|المليبارية/.test(ctx1)) errs.push("قيم فعلية أُرسلت والمفتاح مغلق");
      if (!/سياق وصفي فقط/.test(ctx1)) errs.push("لا سياق وصفي");
      if (b1.contextualResources?.webContext?.isWebEnabled !== false) errs.push("الويب غير مغلق");
      if (b1.contextualResources?.files) errs.push("مرفقات أُرسلت والمفتاح مغلق"); }
    await shot(p, "cp-1440-gated.png");
    /* 2) التفعيل من مدير الإدارة العامة عبر شاشة الحالة */
    await p.click("[data-cpmst]"); await p.waitForTimeout(400); await shot(p, "cp-1440-status-off.png");
    await p.click('[data-cpmflag="1"]'); await p.click('dialog.ucf[open] button[value="ok"]'); /* v253: تأكيد داخل الواجهة */ await p.waitForTimeout(600);
    const flag = await p.evaluate(() => [window.__DB.calls.some(c => c[1] === "settings_set" && c[2].p_key === "copilot_data_enabled"), CPM.dataOn]);
    if (!flag[0] || !flag[1]) errs.push("لم يُفعّل المفتاح عبر settings_set " + JSON.stringify(flag));
    await shot(p, "cp-1440-status-on.png");
    await p.click("[data-cpmback]"); await p.waitForTimeout(300);
    G.reply = "**التحليل:** المعاملة بانتظار إصدار التصريح [ر1]، والخط الزمني يوضح الورود [ر2].\n**الخطوة التالية:** إصدار التصريح (مسودة للمراجعة).";
    await p.click('[data-cpmact="an"]'); await p.waitForTimeout(1200);
    const b2 = G.bodies[1] || {}, ctx2 = (b2.additionalContext || []).map(x => x.text).join("");
    if (!/⟦بيانات-إنجاز السجل المفتوح⟧/.test(ctx2)) errs.push("لا كتلة السجل المفتوح بعد التفعيل");
    if (!/الجالية الهندية/.test(ctx2)) errs.push("السياق المصرّح لا يحمل بيانات السجل");
    if (ctx2.length > 6000) errs.push("تجاوز حد الحجم " + ctx2.length);
    const refs = await p.locator(".cpm-ref[data-cpmref]").count(); if (refs < 1) errs.push("لا مراجع سجلات في الرد");
    const cites = await p.locator("a.cpm-ref").count(); if (cites < 1) errs.push("لا استشهادات Microsoft 365");
    await shot(p, "cp-1440-answer.png");
    /* 3) 403 ⇒ سبب واضح وبديل */
    G.mode = "403"; await p.evaluate(() => { CPM.conv = null; });
    await ask(p, "لخّص الشاشة"); await shot(p, "cp-1440-403.png");
    const fb = await p.locator("[data-cpmop]").count(), why = await p.locator(".cpm-m.err").last().innerText();
    if (!fb || !/ترخيص/.test(why)) errs.push("لا بديل أو سبب الترخيص عند 403: " + why.slice(0, 80));
    await p.click("[data-cpmloc]"); await p.waitForTimeout(300);
    if (!(await p.locator(".ax-out").count())) errs.push("المساعد المحلي لم يعمل بعد تعذّر Copilot");
    await shot(p, "cp-1440-local.png");
  });
  await run(390, 844, "mobile", async (p, G) => {
    await openCp(p); await signIn(p); await p.evaluate(() => axPaint());
    G.reply = "رد اصطناعي للجوال: لا معاملات متأخرة تحتاج تدخلًا عاجلًا اليوم.";
    await p.click('[data-cpmsug="0"]'); await p.waitForTimeout(1000); await shot(p, "cp-390-chat.png");
    await p.click("[data-cpmst]"); await p.waitForTimeout(400); await shot(p, "cp-390-status.png");
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || [...document.querySelectorAll("#ax-panel *")].some(e => e.getBoundingClientRect().right > innerWidth + 1));
    if (ov) errs.push("تجاوز أفقي على الجوال");
  });
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: مساعد إنجاز الذكي (Graph مُقلَّد) بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

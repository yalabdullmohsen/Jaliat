// v263: مشروع «مساعد إنجاز» في Copilot Chat ونقل الرد بعد مراجعة بشرية (مبني على اختبار v255).
// v255: «وكيل إنجاز» في متصفح حقيقي ببيانات اصطناعية (seed.js/fake.js) وGraph مُقلَّد بالكامل (لا اتصال حقيقي بـ Microsoft هنا).
// يتحقق من: 1) المسار الافتراضي بلا تسجيل دخول = تجهيز السياق المصرّح ونسخه وفتح الرابط (Copilot Chat العام عند غياب رابط الوكيل)،
// 2) مدير الإدارة العامة يحفظ رابط الوكيل عبر settings_set ويُرفض رابط غير Microsoft، 3) الإجراء السياقي يفتح الرابط المحفوظ والحافظة تحمل نص الطبقة الوسيطة المقنّع،
// 4) تحديث حزمة المعرفة يرفع ملفات txt إلى مجلد Injaz-Agent-Knowledge بلا بيانات حساسة، 5) تعذّر Chat API (403) ⇒ التحول للوكيل. صور 1440 و390.
// التشغيل: node tools/e2e/copilot-agent.e2e.js [مجلد الصور، الافتراضي /tmp/agent-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/project-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const CID = "299012345678", AGENT = "https://m365.cloud.microsoft/chat/?titleId=T_00000000-0000-0000-0000-000000000000&source=embedded-builder";
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const run = async (w, h, name, steps) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    const G = { puts: [], copilot: 0 };
    await ctx.route(/graph\.microsoft\.com/, async rt => { const u = decodeURIComponent(rt.request().url()), m = rt.request().method();
      if (/\/copilot\//.test(u)) { G.copilot++; return rt.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { code: "Forbidden", message: "license" } }) }); }
      if (m === "PUT" && /\/me\/drive\/root:\/.*:\/content$/.test(u)) { G.puts.push({ u, body: rt.request().postDataBuffer()?.toString("utf8") || "", type: rt.request().headers()["content-type"] }); return rt.fulfill({ status: 201, contentType: "application/json", body: "{}" }); }
      if (m === "GET" && /\/me\/drive\/root:\/Injaz-Agent-Knowledge$/.test(u)) return rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ webUrl: "https://graph.microsoft.com/fake-onedrive/Injaz-Agent-Knowledge" }) });
      return rt.fulfill({ status: 404, body: "{}" }); });
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("cpm-tab", "cp"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(cid => { window.__DB.kb_items = [
      { id: "k1", kind: "دليل", title: "دليل إصدار التصاريح", body: "خطوات إصدار التصريح بعد تسجيل الموافقة.", tags: [], dept: "com_m", issued_on: "2026-11-01" },
      { id: "k2", kind: "تعميم", title: "تعميم سري اصطناعي", body: "لا يُنشر", tags: ["سري"], dept: "com_m", issued_on: "2026-11-02" },
      { id: "k3", kind: "قرار", title: "قرار مستفيد اصطناعي", body: "الرقم المدني " + cid, tags: [], dept: "com_m", issued_on: "2026-11-03" }]; }, CID);
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    await ctx.addInitScript(() => { window.__opened = []; window.__clip = null; window.open = (u, n) => { window.__opened.push(String(u)); return null; };
      try { Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { window.__clip = t; } }, configurable: true }); } catch (_) {} });
    const p = await ctx.newPage();
    p.on("dialog", d => d.accept()); if (process.env.DBG) p.on("console", m => console.log("[console]", m.type(), m.text().slice(0, 300)));
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("txc"); }); await p.waitForTimeout(900);
    await steps(p, G);
    await ctx.close();
  };
  /* v290: الزر العائم القديم ax-fab لم يعد نقطة دخول؛ إعدادات تكامل Copilot تُفتح من المساعد الموحد ← الإعدادات ← «إعدادات متقدمة» */
  const openCp = async p => { if (!(await p.locator("#ia").isVisible().catch(() => false))) { await p.click("#ia-btn"); await p.waitForTimeout(250); }
    if (!(await p.locator("[data-iacpset]").isVisible().catch(() => false))) { await p.click('[data-iaside="set"]'); await p.waitForTimeout(400); }
    await p.click("[data-iacpset]"); await p.waitForTimeout(700);
    if (await p.locator("[data-cpmback]").isVisible().catch(() => false)) { await p.click("[data-cpmback]"); await p.waitForTimeout(300); }
    if (!(await p.locator("[data-cpmform]").count())) { await p.click('[data-cpmtab="cp"]'); await p.waitForTimeout(500); } };
  const signIn = p => p.evaluate(() => { MS.app = {}; MS.account = { username: "employee@example.gov.kw" }; msToken = async () => "h.e30.s"; });

  const PROJ = "https://copilot.cloud.microsoft/home/projects#/projects/ab%3Acd_ef_gh-ij%3Akl.mn";
  await run(1440, 900, "desktop", async (p, G) => {
    await p.click('[data-txsel="ap:2611-7001"]'); await p.waitForTimeout(500);
    await openCp(p);
    await p.click("[data-cpmst]"); await p.waitForTimeout(400);
    await p.fill("#agt-url", "https://copilot.cloud.microsoft/home"); await p.click("[data-agtform] button[type=submit]"); await p.waitForTimeout(400);
    if (await p.evaluate(() => (window.__DB.settings || []).some(s => s.key === "copilot_agent" && s.value?.url))) errs.push("حُفظ رابط Copilot ليس مشروعًا");
    await p.fill("#agt-url", PROJ); await p.click("[data-agtform] button[type=submit]"); await p.waitForTimeout(600);
    const saved = await p.evaluate(() => (window.__DB.settings || []).find(s => s.key === "copilot_agent")?.value?.url);
    if (saved !== PROJ) errs.push("لم يُحفظ رابط المشروع: " + saved);
    if (!/مشروع «مساعد إنجاز»/.test(await p.locator("#ax-panel").innerText())) errs.push("الحالة لا تذكر المشروع");
    await shot(p, "project-1440-status.png");
    /* حزمة المعرفة تضم ملف التعليمات */
    await signIn(p); await p.click("[data-agkrun]"); await p.waitForTimeout(1500);
    const names = G.puts.map(x => x.u.split("Injaz-Agent-Knowledge/")[1]?.replace(/:\/content$/, ""));
    if (!names.includes("08-تعليمات-المساعد.txt")) errs.push("الحزمة بلا ملف التعليمات: " + names.join("، "));
    const ix = G.puts.find(x => /00-اقرأني/.test(x.u))?.body || "";
    if (!/08-تعليمات-المساعد/.test(ix)) errs.push("الفهرس لا يذكر ملف التعليمات");
    if (!/الإصدار 1/.test(ix)) errs.push("الفهرس بلا رقم إصدار");
    const man = await p.evaluate(() => (window.__DB.settings || []).find(s => s.key === "copilot_kb_manifest")?.value);
    if (!man || man.ver !== 1 || !man.files?.["08-تعليمات-المساعد.txt"]?.h) errs.push("لم يُحفظ بيان الإصدار: " + JSON.stringify(man).slice(0, 200));
    if (!/إصدار المعرفة/.test(await p.locator("#ax-panel").innerText())) errs.push("الحالة بلا إصدار المعرفة");
    await p.evaluate(() => document.querySelector(".agk-ver")?.scrollIntoView()); await shot(p, "project-1440-version.png");
    await p.evaluate(() => { MS.account = null; });
    await p.click("[data-cpmback]"); await p.waitForTimeout(300);
    /* التجهيز والفتح */
    await p.fill("#cpm-q", `ما الخطوة التالية؟ المستفيد ${CID}`); await p.press("#cpm-q", "Enter"); await p.waitForTimeout(700);
    let st = await p.evaluate(() => ({ o: window.__opened.slice(), c: window.__clip }));
    if (st.o[st.o.length - 1] !== PROJ) errs.push("الضغطة الواحدة لم تفتح المشروع تلقائيًا");
    await p.click(".agt-m >> nth=-1 >> [data-agtgo]"); await p.waitForTimeout(300);
    st = await p.evaluate(() => ({ o: window.__opened.slice(), c: window.__clip }));
    if (st.o[st.o.length - 1] !== PROJ) errs.push("لم يُفتح رابط المشروع: " + st.o[st.o.length - 1]);
    if (!/^التزم بتعليمات الملف «08-تعليمات-المساعد»/.test(st.c || "") || (st.c || "").includes(CID)) errs.push("نص اللصق بلا رأس التعليمات أو غير مقنّع");
    /* نقل الرد بعد المراجعة */
    await p.click(".agt-m >> nth=-1 >> .agp-back summary"); await p.waitForTimeout(200);
    const notes0 = await p.evaluate(() => (window.__DB.notes || []).length);
    await p.fill(".agt-m >> nth=-1 >> textarea[id^=agp-r-]", `مسودة للمراجعة\nالخطوة التالية: إصدار التصريح. المستفيد ${CID}\nالمصدر: 03-خطوات-الإجراءات`);
    await p.click('.agt-m >> nth=-1 >> [data-agpback][data-to="note"]'); await p.waitForTimeout(400);
    if ((await p.evaluate(() => (window.__DB.notes || []).length)) !== notes0) errs.push("حُفظ الرد دون إقرار المراجعة");
    await shot(p, "project-1440-back.png");
    await p.check(".agt-m >> nth=-1 >> input[id^=agp-ok-]");
    await p.click('.agt-m >> nth=-1 >> [data-agpback][data-to="note"]'); await p.waitForTimeout(800);
    const n = await p.evaluate(() => (window.__DB.notes || []).slice(-1)[0]);
    const nb = JSON.stringify(n || {});
    if (!n || !/بعد مراجعة بشرية/.test(nb) || nb.includes(CID) || !/إصدار التصريح/.test(nb)) errs.push("لم يُحفظ الرد ملاحظة مقنّعة: " + nb.slice(0, 300));
    if (!/حُفظ الرد ملاحظة للفريق/.test(await p.locator(".agt-m >> nth=-1").innerText())) errs.push("لا تأكيد بعد النقل");
    if (!/\[متابعة معاملة\]/.test(nb) || !/03-خطوات-الإجراءات/.test(nb)) errs.push("الملاحظة بلا تصنيف أو مصدر");
    await shot(p, "project-1440-done.png");
    /* أوامر حساسة من نص Copilot لا تُنفَّذ، ولا تنفيذ تلقائي */
    await p.evaluate(() => agtPrepare("سؤال ثانٍ")); await p.waitForTimeout(700);
    await p.click(".agt-m >> nth=-1 >> [data-agtgo]"); await p.waitForTimeout(400);
    if (process.env.DBG) console.log(await p.evaluate(() => JSON.stringify(CPM.chat.map(m => [m.role, !!m.opened, !!m.back]))));
    await p.click(".agt-m >> nth=-1 >> .agp-back summary"); await p.waitForTimeout(200);
    await p.fill(".agt-m >> nth=-1 >> textarea[id^=agp-r-]", 'نقترح: [{"op":"delete_act","n":1},{"op":"add_note","data":{"title":"اختبار"}}]');
    await p.check(".agt-m >> nth=-1 >> input[id^=agp-ok-]");
    await p.click('.agt-m >> nth=-1 >> [data-agpback][data-to="acts"]'); await p.waitForTimeout(500);
    const cx = await p.evaluate(() => ({ auto: !!document.querySelector("#cpx-auto"), safe: !!document.querySelector(".cpx-safe"), blk: [...document.querySelectorAll("[data-cpxrun]")].map(b => [b.disabled, b.textContent]), autoFlag: CPX.auto }));
    if (cx.auto || cx.autoFlag) errs.push("خيار التنفيذ التلقائي ما زال موجودًا");
    if (!cx.safe || !(cx.blk[0] && cx.blk[0][0] === true)) errs.push("أمر الحذف من نص Copilot غير محجوب: " + JSON.stringify(cx));
    const n2 = await p.evaluate(() => (window.__DB.acts || []).length);
    await p.evaluate(() => cpxRun(0)); await p.waitForTimeout(300);
    if ((await p.evaluate(() => (window.__DB.acts || []).length)) !== n2) errs.push("نُفّذ الحذف من نص Copilot");
    await p.evaluate(() => document.querySelector("#cpx")?.scrollIntoView()); await shot(p, "project-1440-cpx.png");
  });
  await run(390, 844, "mobile", async (p) => {
    await p.evaluate(u => { window.__DB.settings = (window.__DB.settings || []).concat([{ key: "copilot_agent", value: { url: u, by_name: "مدير اصطناعي" } }]); }, PROJ);
    await openCp(p); await p.click('[data-cpmsug="0"]'); await p.waitForTimeout(800);
    await p.click(".agt-m >> nth=-1 >> [data-agtgo]"); await p.waitForTimeout(300);
    await p.click(".agt-m >> nth=-1 >> .agp-back summary"); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector(".agp-back")?.scrollIntoView());
    await shot(p, "project-390-back.png");
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || [...document.querySelectorAll("#ax-panel *")].some(e => e.getBoundingClientRect().right > innerWidth + 1));
    if (ov) errs.push("تجاوز أفقي على الجوال");
  });
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: مشروع مساعد إنجاز ونقل الرد بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

// v255: «وكيل إنجاز» في متصفح حقيقي ببيانات اصطناعية (seed.js/fake.js) وGraph مُقلَّد بالكامل (لا اتصال حقيقي بـ Microsoft هنا).
// يتحقق من: 1) المسار الافتراضي بلا تسجيل دخول = تجهيز السياق المصرّح ونسخه وفتح الرابط (Copilot Chat العام عند غياب رابط الوكيل)،
// 2) مدير الإدارة العامة يحفظ رابط الوكيل عبر settings_set ويُرفض رابط غير Microsoft، 3) الإجراء السياقي يفتح الرابط المحفوظ والحافظة تحمل نص الطبقة الوسيطة المقنّع،
// 4) تحديث حزمة المعرفة يرفع ملفات txt إلى مجلد Injaz-Agent-Knowledge بلا بيانات حساسة، 5) تعذّر Chat API (403) ⇒ التحول للوكيل. صور 1440 و390.
// التشغيل: node tools/e2e/copilot-agent.e2e.js [مجلد الصور، الافتراضي /tmp/agent-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/agent-shots";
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

  await run(1440, 900, "desktop", async (p, G) => {
    await p.click('[data-txsel="ap:2611-7001"]'); await p.waitForTimeout(500);
    await openCp(p);
    if (!(await p.locator(".agt-route:not(.api)").count())) errs.push("المسار الافتراضي (الوكيل) لا يظهر بلا تسجيل دخول");
    await shot(p, "agent-1440-default.png");
    /* 1) بلا رابط وكيل: Copilot Chat العام بالسياق نفسه */
    await p.fill("#cpm-q", `ما حالة هذه المعاملة؟ المستفيد ${CID}`); await p.press("#cpm-q", "Enter"); await p.waitForTimeout(700);
    const t1 = await p.locator(".agt-m").last().innerText().catch(() => "");
    if (!/Copilot Chat/.test(t1)) errs.push("بلا رابط وكيل يجب أن يكون الهدف Copilot Chat");
    await p.click(".agt-m [data-agtgo]"); await p.waitForTimeout(300);
    let st = await p.evaluate(() => ({ o: window.__opened.slice(), c: window.__clip }));
    if (st.o[0] !== "https://m365.cloud.microsoft/chat/") errs.push("لم يُفتح Copilot Chat العام: " + st.o[0]);
    if (!st.c || st.c.includes(CID) || !/⟦بيانات-إنجاز/.test(st.c) || /الجالية الهندية/.test(st.c)) errs.push("نص الحافظة غير مقنّع أو ليس من الطبقة الوسيطة");
    if (G.copilot) errs.push("اتصال بـ Copilot API في المسار الافتراضي");
    /* 2) حفظ رابط الوكيل من شاشة الحالة (مدير الإدارة العامة) */
    await p.click("[data-cpmst]"); await p.waitForTimeout(400); await shot(p, "agent-1440-status-empty.png");
    await p.fill("#agt-url", "https://evil.example/chat/?titleId=T_1"); await p.click("[data-agtform] button[type=submit]"); await p.waitForTimeout(400);
    if (await p.evaluate(() => (window.__DB.settings || []).some(s => s.key === "copilot_agent"))) errs.push("حُفظ رابط غير Microsoft");
    await p.fill("#agt-url", AGENT); await p.click("[data-agtform] button[type=submit]"); await p.waitForTimeout(600);
    const saved = await p.evaluate(() => [window.__DB.calls.some(c => c[1] === "settings_set" && c[2].p_key === "copilot_agent"), (window.__DB.settings || []).find(s => s.key === "copilot_agent")?.value?.url]);
    if (!saved[0] || saved[1] !== AGENT) errs.push("لم يُحفظ رابط الوكيل عبر settings_set " + JSON.stringify(saved));
    /* 3) حزمة المعرفة: Graph مُقلَّد */
    await signIn(p); await p.click("[data-agkrun]"); await p.waitForTimeout(1500);
    const names = G.puts.map(x => x.u.split("Injaz-Agent-Knowledge/")[1]?.replace(/:\/content$/, ""));
    if (G.puts.length < 7 || !G.puts.every(x => /\/me\/drive\/root:\/Injaz-Agent-Knowledge\//.test(x.u))) errs.push("لم تُرفع الحزمة للمجلد المخصص: " + names.join("، "));
    if (!names.every(n => /\.txt$/.test(n || ""))) errs.push("ملفات ليست txt");
    const body = G.puts.map(x => x.body).join("\n");
    if (body.includes(CID) || /تعميم سري اصطناعي|لا يُنشر/.test(body)) errs.push("الحزمة تحمل بيانات مصنفة");
    if (!/دليل إصدار التصاريح/.test(body) || !/البت في طلب المنسق/.test(body)) errs.push("الحزمة تنقصها المعرفة أو المهل");
    if (names.some(n => /ملخص-تشغيلي/.test(n))) errs.push("ملخص تشغيلي والمفتاح مغلق");
    if (!(await p.locator("[data-agkurl]").count())) errs.push("لا زر نسخ رابط المجلد بعد الرفع");
    await shot(p, "agent-1440-status.png");
    /* 4) تعذّر Chat API ⇒ الوكيل */
    await p.click("[data-cpmback]"); await p.waitForTimeout(300);
    if (!(await p.locator(".agt-route.api").count())) errs.push("بعد تسجيل الدخول يجب أن يكون المسار ب مع زر الوكيل");
    await p.fill("#cpm-q", "لخّص الشاشة"); await p.press("#cpm-q", "Enter"); await p.waitForTimeout(900);
    if (!G.copilot) errs.push("لم يُجرَّب Chat API بعد تسجيل الدخول");
    if (!(await p.locator(".cpm-m.err [data-agtask]").count())) errs.push("لا زر «افتح في وكيل إنجاز» عند تعذّر Chat API");
    if (!(await p.locator(".agt-route:not(.api)").count())) errs.push("لم يتحول المسار للوكيل بعد 403");
    await p.click('[data-cpmact="an"]'); await p.waitForTimeout(700);
    await p.click(".agt-m >> nth=-1 >> [data-agtgo]"); await p.waitForTimeout(300);
    st = await p.evaluate(() => ({ o: window.__opened.slice(), c: window.__clip }));
    if (st.o[st.o.length - 1] !== AGENT) errs.push("لم يُفتح رابط الوكيل المحفوظ: " + st.o[st.o.length - 1]);
    if (!/سؤالي: حلّل هذا السجل/.test(st.c || "")) errs.push("الإجراء السياقي لم يُنسخ");
    await p.evaluate(() => { const d = document.querySelector(".agt-m:last-of-type details"); if (d) d.open = true; });
    await shot(p, "agent-1440-ready.png");
  });
  await run(390, 844, "mobile", async (p) => {
    await p.evaluate(() => { window.__DB.settings = (window.__DB.settings || []).concat([{ key: "copilot_agent", value: { url: "https://m365.cloud.microsoft/chat/?titleId=T_1", by_name: "مدير اصطناعي" } }]); });
    await openCp(p); await p.click('[data-cpmsug="0"]'); await p.waitForTimeout(800); await shot(p, "agent-390-ready.png");
    await p.click("[data-cpmst]"); await p.waitForTimeout(500); await shot(p, "agent-390-status.png");
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || [...document.querySelectorAll("#ax-panel *")].some(e => e.getBoundingClientRect().right > innerWidth + 1));
    if (ov) errs.push("تجاوز أفقي على الجوال");
  });
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: وكيل إنجاز (Graph مُقلَّد) بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

// v248: سياسة التخزين المحلي في متصفح حقيقي ببيانات اصطناعية (seed.js) وخادم Supabase وهمي (fake.js):
// المستخدم أ يكتب مسودة نشاط جديد ثم يخرج، ثم يدخل المستخدم ب على المتصفح نفسه فلا يرى مسودة ولا أي مفتاح للمستخدم أ.
// وحالة ثانية: تبديل الحساب دون خروج صريح (انتهاء الجلسة) يمسح مفاتيح الأول كذلك. صور على 1440 و390.
// التشغيل: node tools/e2e/local-storage.e2e.js [مجلد الصور، الافتراضي /tmp/ls-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/ls-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
const A = "u5", B = "u1";   /* أ: موظف جاليات، ب: مدير النظام (يرى القسم نفسه) */

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file }); shots.push(file); };
  const keys = p => p.evaluate(() => Object.keys(localStorage));
  const run = async (w, h, tag, logoutFirst) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", locale: "ar" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(([a, bb]) => { if (!sessionStorage.getItem("init")) { sessionStorage.setItem("init", "1"); localStorage.setItem("uid", a);
        for (const u of [a, bb]) { localStorage.setItem("start91:" + u, "1"); localStorage.setItem("jl-last-seen:" + u, "2026-12-01T00:00:00Z"); } } }, [A, B]);
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${tag}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${tag}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    /* أ يفتح نموذج نشاط جديد ويكتب فيه */
    await p.evaluate(() => { document.getElementById("tg")?.remove(); actForm(); }); await p.waitForTimeout(500);
    await p.fill("#f-lect", "الشيخ تجريبي للمسودة"); await p.fill("#f-doc", "2611-7001");
    await p.evaluate(() => { const n = document.querySelector("#drawer textarea"); if (n) { n.value = "للتواصل 99991234"; n.dispatchEvent(new Event("input", { bubbles: true })); } });
    await p.waitForTimeout(1400);
    const k1 = await keys(p), dk = k1.filter(k => k.startsWith(`jl8:d:${A}:`));
    if (!dk.length) errs.push(`${tag}: لم تُحفظ مسودة أ بمفتاح المستخدم`);
    const raw = await p.evaluate(ks => ks.map(k => localStorage.getItem(k)).join(""), dk);
    if (!/الشيخ تجريبي للمسودة/.test(raw)) errs.push(`${tag}: محتوى المسودة غير موجود`);
    if (/99991234/.test(raw)) errs.push(`${tag}: رقم هاتف في المسودة`);
    if (k1.some(k => k === "jal9:draft" || k.startsWith("tx240:d:"))) errs.push(`${tag}: مفتاح مسودة قديم بلا هوية`);
    await shot(p, `ls-${tag}-a-draft.png`);
    if (logoutFirst) {
      /* الخروج: الخادم الوهمي ينسى الجلسة */
      await p.evaluate(() => { closeDrawer?.(); sb.auth.signOut = async () => { localStorage.removeItem("uid"); return {}; }; });
      await p.evaluate(() => document.getElementById("logout").click()); await p.waitForTimeout(1500);
      const k2 = await keys(p);
      if (k2.some(k => /^jl8:[dc]:/.test(k))) errs.push(`${tag}: بقيت مسودات بعد الخروج`);
      if (k2.some(k => k.startsWith("enjaz-c1-"))) errs.push(`${tag}: بقي كاش البيانات بعد الخروج`);
      await shot(p, `ls-${tag}-logged-out.png`);
    } else await p.evaluate(() => closeDrawer?.());
    /* ب يدخل على المتصفح نفسه */
    await p.evaluate(u => localStorage.setItem("uid", u), B); await p.reload(); await p.waitForTimeout(1800);
    const k3 = await keys(p);
    const leftA = k3.filter(k => k.includes(A) && k !== "uid");
    if (leftA.length) errs.push(`${tag}: بقيت مفاتيح للمستخدم أ: ${leftA.join(", ")}`);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); actForm(); }); await p.waitForTimeout(700);
    const seen = await p.evaluate(() => ({ old: !!document.querySelector("#f-draft .smart"), tx: !!document.querySelector(".tx-draft"), lect: document.getElementById("f-lect")?.value || "" }));
    if (seen.old || seen.tx || seen.lect) errs.push(`${tag}: المستخدم ب يرى مسودة أ ${JSON.stringify(seen)}`);
    await shot(p, `ls-${tag}-b-clean.png`);
    await ctx.close();
  };
  await run(1440, 900, "desktop-logout", true);
  await run(390, 844, "mobile-logout", true);
  await run(1440, 900, "desktop-switch", false);
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: لا تسرّب للمسودات بين المستخدمين، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

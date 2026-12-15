// v224: لوحة القيادة التنفيذية في متصفح حقيقي ببيانات اصطناعية (seed.js + fake.js مع تقليد rpc exec_dashboard)
// يلتقط صورًا بعرض 1440 و390، ويتحقق: لا أخطاء JS، كل المؤشرات أزرار، الضغط على مؤشر ينقل لصفحته بفلترها، وغير المدير لا يرى المدخل.
// التشغيل: node tools/e2e/exec-dashboard.e2e.js [مجلد الصور، الافتراضي /tmp/exec-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/exec-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), fail = [];
  const open = async (w, h, uid, mobile) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, locale: "ar-KW", serviceWorkers: "block" });
    await ctx.addInitScript(u => { localStorage.setItem("uid", u); }, uid);
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), rt => /supabase-js|supabase\.js/.test(rt.request().url())
      ? rt.fulfill({ status: 200, contentType: "text/javascript", body: fs.readFileSync(path.join(__dirname, "fake.js"), "utf8") })
      : rt.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    const p = await ctx.newPage(), errs = [];
    if (process.env.DBG) { p.on("console", m => console.log("con", m.text().slice(0, 150))); p.on("framenavigated", f => console.log("nav", f.url())); p.on("pageerror", e => console.log("PE", e.message)); }
    p.on("pageerror", e => errs.push(e.message));
    await p.goto(`${base}/index.html#exec`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 30000 }).catch(() => errs.push("لم تكتمل البيانات")); await p.waitForTimeout(1200);
    await p.evaluate(() => { document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew").forEach(x => x.remove()); go("exec"); }); await p.waitForTimeout(900);
    return { ctx, p, errs };
  };
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const { ctx, p, errs } = await open(w, h, "u1", mob);
    const tiles = await p.locator(".ex-t").count(), txt = await p.locator("#view").innerText();
    if (tiles < 30) fail.push(`${w}: عدد المؤشرات ${tiles}`);
    if (!/لوحة القيادة|الطلبات والمعاملات/.test(txt + await p.title())) fail.push(`${w}: لم تظهر اللوحة`);
    await p.screenshot({ path: path.join(OUT, `exec-${w}.png`), fullPage: true });
    await p.screenshot({ path: path.join(OUT, `exec-${w}-view.png`) });
    await p.click('[data-exsrc]'); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, `exec-${w}-src.png`), fullPage: true });
    const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (ow > 1) fail.push(`${w}: تمرير أفقي ${ow}px`);
    if (w === 1440) {
      await p.click('[data-exgo="act_up"]'); await p.waitForTimeout(400);
      const st = await p.evaluate(() => [S.view, S.f.st]); if (st[0] !== "acts" || st[1] !== "قادم") fail.push("الأنشطة القادمة لم تنقل بالفلتر: " + st);
      await p.evaluate(() => go("exec")); await p.waitForTimeout(300);
      await p.click('[data-exrd="coord_request"]'); await p.waitForTimeout(400);
      const rd = await p.evaluate(() => [S.view, RD.fk]); if (rd[0] !== "radar" || rd[1] !== "coord_request") fail.push("الاختناق لم يفتح الرادار مفلترًا: " + rd);
      await p.evaluate(() => go("exec")); await p.waitForTimeout(300);
      await p.click('[data-exgo="req_new"]'); await p.waitForTimeout(400);
      const rq = await p.evaluate(() => [S.view, S.f.rqt]); if (rq[0] !== "inbox" || rq[1] !== "جديد") fail.push("الطلبات الجديدة لم تنقل بالفلتر: " + rq);
      const nav = await p.locator('#nav [data-nav="exec"]').count(); if (!nav) fail.push("لا مدخل في القائمة للمدير");
    }
    if (errs.length) fail.push(`${w}: أخطاء JS: ` + [...new Set(errs)].join(" | "));
    await ctx.close();
  }
  { const { ctx, p, errs } = await open(1440, 900, "u5", false);   // موظف: لا مدخل، والصفحة ترفض
    if (await p.locator('#nav [data-nav="exec"]').count()) fail.push("الموظف يرى مدخل لوحة القيادة");
    const t = await p.locator("#view").innerText(); if (!/للمدير ورئيس القسم والمراقبة فقط/.test(t)) fail.push("الموظف لم يُرفض");
    if (errs.length) fail.push("موظف: أخطاء JS: " + errs.join(" | ")); await ctx.close(); }
  await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("نجح: لوحة القيادة، الصور في " + OUT);
})();

// v778: «سجل إنجاز الموظفين»: المدير يرى موظفي القسم ويفتح سجل أحدهم ويصفّيه ويفتح المعاملة، والموظف يرى سجله وحده في «إنجازاتي».
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.env.SHOTS || "/tmp/deeds-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(b); })).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), errs = [];
  const ok = (c, m) => { if (!c) errs.push(m); };
  const run = async (uid, w, name, steps) => {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: "block", locale: "ar", timezoneId: "Asia/Kuwait" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(u => { localStorage.setItem("uid", u); sessionStorage.setItem("sri-retry", "1"); }, uid);
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(() => { const D = window.__DB, d = new Date(Date.now() + 108e5), day = n => new Date(d - n * 864e5).toISOString().slice(0, 10), at = (n, h) => `${day(n)}T${h}:00Z`, E = D.profiles.filter(p => p.active && p.role === "editor" && (p.dept || "com_m") === "com_m")[0].id;
      window.__E = E; D.deeds = [[E, "permit_issue", at(0, "05:10"), at(0, "05:10"), "tasks", "JL-20261216-001 · محاضر تجريبي · 2026-12-20", 1], [E, "req_do", at(0, "06:00"), at(0, "06:20"), null, "ط-9 · جالية تجريبية · معتمد", 1], [E, "sermon", at(1, "07:00"), at(1, "07:00"), "rewards", "", 14], ["u1", "act_new", at(0, "08:00"), at(0, "08:00"), "acts", "<img src=x onerror=window.__x=1>", 1]]; });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S !== "undefined" && S.me && S.view, null, { timeout: 15000 }); await p.waitForTimeout(900);
    await p.evaluate(() => document.getElementById("tg")?.remove()); await steps(p); await p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: تمرير أفقي`); await ctx.close(); };
  const open = async (p, t) => { await p.evaluate(t => { SD.per = "week"; S.f.tkt = t; go("tasks"); }, t); await p.evaluate(() => { SD.per = "all"; render(); }); await p.waitForSelector("#view .sd-bar"); await p.waitForFunction(() => SD.data && !SD.busy); await p.waitForTimeout(150); };
  for (const w of [390, 1280]) {
    await run("u1", w, `team-${w}`, async p => { await open(p, "ach"); const E = await p.evaluate(() => window.__E);
      ok(await p.locator(`[data-sdwho="${E}"]`).count() === 1, "بطاقة الموظف غائبة"); ok(/3 إجراءات/.test(await p.locator(`[data-sdwho="${E}"]`).innerText()), "عدد إجراءات الموظف"); });
    await run("u1", w, `person-${w}`, async p => { await open(p, "ach"); await p.click(`[data-sdwho="${await p.evaluate(() => window.__E)}"]`); await p.waitForSelector(".sd-day");
      ok(await p.locator(".sd-day .li").count() === 3, "إجراءات الموظف"); ok(/دفعة واحدة: 14/.test(await p.locator("#view").innerText()), "الدفعة لا تظهر"); ok(/20\/12\/2026/.test(await p.locator("#view").innerText()), "تاريخ العنوان بصيغة النظام");
      await p.click('[data-sdcat="1"]'); ok(await p.locator(".sd-day .li").count() === 1, "التصفية بالنوع"); await p.click('[data-sdcat="1"]'); });
  }
  const E = await (async () => { let e; await run("u1", 390, "mine-admin", async p => { e = await p.evaluate(() => window.__E); await open(p, "mydone"); ok(await p.locator(".sd-day .li").count() === 1, "«إنجازاتي» للمدير تخصه وحده"); ok(!(await p.evaluate(() => window.__x)), "حقن في العنوان"); }); return e; })();
  await run(E, 390, "mine-staff", async p => { await open(p, "ach"); ok(await p.locator("[data-sdwho]").count() === 0, "الموظف يرى غيره"); ok(await p.locator(".sd-day .li").count() === 3, "سجل الموظف نفسه"); });
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); } console.log("PASS staff-deeds");
})().catch(e => { console.error("FAIL", e); process.exit(1); });

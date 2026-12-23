// v669: كل صفحة ثانوية تبويب ظاهر ومحدَّد في مجموعتها، والملف الشامل يُبحث فيه من شاشته، والشرح مطوي، والعدّ سليم. التشغيل: node tools/e2e/unity.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const w of [320, 1280]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(`${w}: ${e.message}`); if (process.env.DBG) console.log(e.stack.slice(0, 400)); }); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `sg-${n}-${w}.png`) });
    p.on("console", m => process.env.DBG && console.log(m.text())); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    for (const [v, l] of [["lmap", "الخريطة"], ["coordeval", "التقييم"], ["mine", "خاصة"], ["staffday", "يوم كل موظف"], ["rbuild", "منشئ التقارير"], ["questions", "الأسئلة"], ["changes", "سجل التحديثات"], ["rewards", "السجل والمكافآت"]]) { await p.evaluate(v => go(v), v); await T(350);
      const r = await p.evaluate(() => ({ on:[...document.querySelectorAll("#view .vg-bar [aria-selected=true]")].map(x => x.textContent), ovf:document.documentElement.scrollWidth > innerWidth + 1, nav:!!document.querySelector('#nav .nv339-off') && [...document.querySelectorAll('#nav .nv339-off')].some(b => b.getClientRects().length) }));
      ok(r.on.length === 1 && r.on[0] === l, `${w}/${v}: التبويب المحدد «${r.on}»`); ok(!r.ovf, `${w}/${v}: تمرير أفقي`); ok(!r.nav, `${w}/${v}: صفحة ثانوية ظهرت في القائمة`); }
    await p.evaluate(() => { S.mosques = [{ id:"m1", name:"التجربة", area:"السالمية", gov:"حولي" }]; S.comms = [{ name:"التجريبية" }]; S.coords = [{ name:"منسق تجريبي", comm:"التجريبية", role:"منسق" }]; go("p360"); }); await T(300);
    await p.fill("#pf-q", "تجريبي"); await T(100); const L = await p.locator("#pf-r .p3-ent").count(); ok(L === 2, `${w}: نتائج البحث ${L}`); await p.fill("#pf-q", "السالمية"); await T(100); ok(await p.locator("#pf-r .p3-ent").count() === 1, `${w}: البحث بالمنطقة`); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `p360-${w}.png`) });
    await p.locator("#pf-r .p3-ent").click(); await T(400); ok(/التجربة/.test(await p.locator("#view").innerText()), `${w}: لم يُفتح الملف`); await p.getByRole("button", { name:"ملف آخر" }).click(); await T(200); ok(await p.locator("#pf-q").count() === 1, `${w}: «ملف آخر» لا يعيد البحث`);
    const X = await p.evaluate(() => [arFix("خلال 1 يوم"), arFix("ينتهي 2026-12-25 بعد 11 يوم"), arFix("ولم يصدر تصريح لـ 2 نشاط"), arFix("ولم يصدر تصريح لـ 5 نشاط"), arFix("2612-1234")]); ok(JSON.stringify(X) === JSON.stringify(["خلال يوم واحد", "ينتهي 25/12/2026 بعد 11 يومًا", "ولم يصدر تصريح لنشاطين", "ولم يصدر تصريح لـ 5 أنشطة", "2612-1234"]), `${w}: العدّ ${X.join(" | ")}`);
    await p.evaluate(() => go("radar")); await T(400); ok(await p.evaluate(() => { const d = document.querySelector("#view .how-b"); return !!d && !d.open; }), `${w}: شرح الرادار غير مطوي`);
    await p.evaluate(() => go("tasks")); await T(300); ok(!/undefined|null/.test(await p.locator("#view").innerText()), `${w}: قيمة فارغة ظاهرة في المهام`);
    if (SHOTS && w < 700) { await p.evaluate(() => { document.querySelector("#side").classList.add("open"); }); await T(400); await p.screenshot({ path:path.join(SHOTS, `nav-${w}.png`) }); } await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL unity\n" + errs.join("\n")); process.exit(1); } console.log("PASS unity");
})().catch(e => { console.error(e); process.exit(1); });

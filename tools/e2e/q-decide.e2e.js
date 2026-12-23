// v401: سؤال قرار بخيارات
// التشغيل: node tools/e2e/q-decide.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/q-decide.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1280]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(`${w}: ${e.message}`); if (process.env.DBG) console.log(e.stack.slice(0, 400)); }); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `qd-${n}-${w}.png`) });
    p.on("console", m => process.env.DBG && console.log(m.text())); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { const D = { no:90, dept:"com_m", from_id:S.me.id, to_id:S.me.id, created_at:"2026-12-16T12:00:00Z", seen_at:"2026-12-16T12:00:00Z", answer:null, link:"", opts:[{ k:"clear", t:"إزالتهم من الاحتياط" }, { k:"keep", t:"إبقاؤهم كما هم" }], body:"خطباء احتياط في غير مسجدهم\nسطر شرح <b>خام</b>" };
      S.qs = [{ ...D, id:"qd1", outcome:null }, { ...D, id:"qd2", no:91, answer:"إبقاؤهم كما هم", outcome:"إبقاؤهم كما هم" }]; loadQs = async () => {}; go("questions"); openLink("#q:qd1"); }); await T(600);
    ok(await p.locator("[data-qdo]").count() === 2 && await p.locator("[data-qdsave]").isDisabled(), `${w}: الخيارات والزر مقفل قبل الاختيار`); ok(/<b>خام/.test(await p.locator(".q-body").innerText()), `${w}: النص يُعرض حرفيًا`);
    await p.locator("[data-qdo]").first().click(); await T(200); await shot("choose"); await p.click("[data-qdsave]"); await T(700);
    ok(await p.evaluate(() => S.qs.find(x => x.id === "qd1").answer) === "إزالتهم من الاحتياط", `${w}: حُفظت الإجابة`);
    await p.evaluate(() => openLink("#q:qd2")); await T(500); ok(await p.locator("[data-qdo]:disabled").count() === 2 && await p.locator("[data-qdsave]").count() === 0 && /القرار المعتمد/.test(await p.locator("#drawer").innerText()), `${w}: المعتمد لا يُعدّل`); await shot("done");
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL q-decide\n" + errs.join("\n")); process.exit(1); } console.log("PASS q-decide");
})().catch(e => { console.error(e); process.exit(1); });

// v397: التعاميم لكل الموظفين، ورئيس القسم وحده يعمم، بالتاريخ والوقت
// التشغيل: node tools/e2e/circulars.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/circulars.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const DAY = n => new Date(Date.now() + n * 864e5 + 108e5).toISOString().slice(0, 10);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch({ args:["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  for (const w of [395, 1280]) { const ctx = await b.newContext({ viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(d => { const D = window.__DB; D.rpcFns = Object.assign(D.rpcFns || {}, { staff_lesson_cover:() => [{ act:"zA", until:d, pid:"p", pno:"JL-T-1", by:"zN", n:"900", doc:"Z-2" }] }); }, DAY(170)); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `cr-${n}-staff-${w}.png`) });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { const at = h => new Date(Date.now() - h * 36e5).toISOString(); window.__calls = [];
      const R = (id, no, title, aud, h) => ({ id, no, title, body:"يرجى من الجميع الالتزام بالمواعيد المعتمدة.\nوشكرًا لتعاونكم.", kind:"تعميم", aud, issued_at:at(h), issued_by:"u1", cancelled:false, dept:"com_m" });
      window.__DB.decisions = [R("c1", 2, "مواعيد الدوام في الأسبوع القادم", "all", 1), R("c2", 1, "تحديث بيانات المساجد", "portal", 30)]; Object.assign(window.__DB.rpcFns = window.__DB.rpcFns || {}, { circ_add:a => { __calls.push(a); return { id:"c3" }; } });
      CIRC.loaded = false; S.me.username = "staff"; go("home"); }); await T(1200); ok(await p.$(".cr-top"), `${w}: التعميم في الرئيسية`); await p.evaluate(() => scrollTo(0, 0)); await shot("home");
    ok(await p.$$eval('#nav [data-nav="circ"]', L => L.length) === 1, `${w}: القائمة`);
    await p.click(".cr-top"); await T(900); const x = await p.evaluate(() => ({ n:document.querySelectorAll(".cr-i").length, t:document.querySelector(".cr-i time")?.textContent, b:!!document.querySelector("[data-crnew],[data-crdel]") }));
    ok(x.n === 2 && /\d+\/\d+\/\d+.*\d+:\d+ [صم]/.test(x.t || "") && !x.b, `${w}: عرض الموظف ${JSON.stringify(x)}`); await p.evaluate(() => circForm()); ok(!(await p.$("#cr-t")), `${w}: الموظف لا يعمم`);
    await p.evaluate(() => { S.me.username = "fayez"; render(); }); await T(400); await shot("head"); await p.click("[data-crnew]"); await T(400); await p.fill("#cr-t", "تعميم تجريبي"); await p.fill("#cr-x", "نص"); await shot("form"); await p.click("[data-crsend]"); await T(600);
    const c = await p.evaluate(() => __calls[0]); ok(c && c.p_aud === "all" && c.p_title === "تعميم تجريبي", `${w}: الإرسال ${JSON.stringify(c)}`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL circulars\n" + errs.join("\n")); process.exit(1); } console.log("PASS circulars");
})().catch(e => { console.error(e); process.exit(1); });

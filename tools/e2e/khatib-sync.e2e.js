// v397: تعديل الخطيب من نافذة المسجد يسري على المنصة، وخطب السابق لا تنتقل إلى الجديد
// التشغيل: node tools/e2e/khatib-sync.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/khatib-sync.e2e.js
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
  for (const w of [395, 1280]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(d => { const D = window.__DB; D.rpcFns = Object.assign(D.rpcFns || {}, { staff_lesson_cover:() => [{ act:"zA", until:d, pid:"p", pno:"JL-T-1", by:"zN", n:"900", doc:"Z-2" }] }); }, DAY(170)); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `ks-${n}-staff-${w}.png`) });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    const m = await p.evaluate(() => { S.canWrite = true; const m = { id:"mz1", name:"مسجد المزامنة", area:"السالمية", gov:"حولي" }; S.mosques.push(m); mosBy.mz1 = m; const c = S.E.find(e => e.comm)?.comm;
      S.khatibs.set("kz1", { n:900, mosque:"مسجد المزامنة", area:"السالمية", gov:"حولي", comm:c, label:c, pri:"خطيب قديم", pph:"50000001", pid:"T-PRI", bak:"بديل", bph:"50000002", bid:"T-BAK", note:"" });
      SR.loaded = RH.loaded = KS.loaded = true; listForm("mos", "mz1"); return !!document.querySelector('#drawer [data-prio-open="kh:kz1"]'); }); ok(m, `${w}: الخطيب في نافذة المسجد`); await T(500); await shot("mosque");
    await p.click('#drawer [data-prio-open="kh:kz1"]'); await T(700); ok(await p.$("#k-pri"), `${w}: نموذج الخطيب`); await shot("form");
    const r = await p.evaluate(async () => { SR.loaded = RH.loaded = KS.loaded = true; await T.put("khatibs", "kz1", { ...S.khatibs.get("kz1"), pri:"خطيب جديد" }); const k = { pri:"الجديد", pid:"2", pph:"9" };
      return { re:[SR.loaded, RH.loaded, KS.loaded].join(), old:srPerson(k, "pri", { name:"السابق", pid:"1" }).name, cur:srPerson(k, "pri", { name:"س", pid:"2" }).name, nw:srPerson(k, "pri").name }; });
    ok(r.re === "false,false,false", `${w}: إعادة الجلب ${r.re}`); ok(r.old === "السابق" && r.cur === "الجديد" && r.nw === "الجديد", `${w}: صاحب الخطبة ${JSON.stringify(r)}`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL khatib-sync\n" + errs.join("\n")); process.exit(1); } console.log("PASS khatib-sync");
})().catch(e => { console.error(e); process.exit(1); });

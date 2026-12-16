// v393: قرارات يوسف في الواجهة: الباقي من موافقة جزئية، شرط الموافقة في التصريح، كتاب تعيين المنسق، إخفاء الأقسام بلا موظفين
// التشغيل: node tools/e2e/owner-decisions.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/owner-decisions.e2e.js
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
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `od-${n}-staff-${w}.png`) });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    const r = await p.evaluate(async () => { const c = S.E.find(e => e.comm)?.comm, mk = (id, m, day) => ({ ...S.E[0], id, doc:"Z-9", n:id, comm:c, mos:{ name:m, area:"السالمية" }, mosName:"مسجد " + m, mosRaw:m, lect:"محاضر", status:"مجدول", live:true, gov:"حولي", days:[day], daily:false, time:"بعد صلاة المغرب", title:"درس", notes:"" });
      const doc = { no:"Z-9", comm:c, end:addDays(TODAY, 90), start:TODAY, notes:"من نظام وثيقة، لا مانع بشرط التنسيق مع إمام المسجد والالتزام بالتعاميم" }; S.docs.unshift(doc); docBy["Z-9"] = doc; S.E.push(mk("zz1", "النور", 1));
      const A = (m, day) => ({ type:"درس ديني", mosRaw:m, gov:"حولي", area:"السالمية", days:[day], time:"بعد صلاة المغرب", lect:"محاضر " + m });
      S.reqs.unshift({ id:"rq9", no:99, status:"بانتظار الموافقة", created_at:new Date().toISOString(), files:[], data:{ src:"portal", kind:"جديد", comm:c, coord:"منسق", phone:"50000000", doc:"Z-9", acts:[A("النور", 1), A("الفجر", 4)] } });
      window.__x = [S.E.filter(e => e.doc === "Z-9").length, nkey("النور"), S.reqs[0].data.acts.length, slot("بعد صلاة المغرب")]; const rest = rqRest(S.reqs[0]), L = rqRestL(S.reqs[0]); await reqForm("rq9"); return { rest:rest.map(a => a.mosRaw), html:L.map(x => x.html).join(), cond:docCond(doc), depts:[...DEPT_OFF].length }; });
    await T(700); await shot("partial"); ok(r.rest.join() === "الفجر" && /الفجر/.test(r.html) && !/النور/.test(r.html), `${w}: الباقي ${JSON.stringify(r.rest)} ${JSON.stringify(await p.evaluate(() => window.__x))}`); ok(await p.$("[data-rrcp]"), `${w}: زر كتاب الباقي`); ok(/التنسيق مع إمام المسجد/.test(r.cond), `${w}: الشرط ${r.cond}`);
    const n = await p.evaluate(() => { closeDrawer(); permitForm(); pFill(S.E.find(e => e.id === "zz1")); return document.querySelector("#p-note")?.value; }); ok(/الشروط: .*التنسيق مع إمام المسجد/.test(n || ""), `${w}: ملاحظة التصريح ${n}`);
    const c = await p.evaluate(async () => { closeDrawer(); S.admin = true; listForm("co"); document.querySelector("#l-name").value = "منسق جديد"; const n0 = S.coords.length; await saveList(); const a = S.coords.length === n0 && !!document.querySelector("#l-doc"); document.querySelector("#l-doc").value = "2612-1"; return a; }); ok(c, `${w}: إضافة منسق بلا كتاب`); await T(400); await shot("coord");
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL owner-decisions\n" + errs.join("\n")); process.exit(1); } console.log("PASS owner-decisions");
})().catch(e => { console.error(e); process.exit(1); });

// v661: «مكرر» في طلبات الحسابات والأنشطة ومعه الفرق، والاسم المتشابه لشخص آخر ليس مكررًا. التشغيل: node tools/e2e/dup-label.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const w of [320, 395, 1280]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => { errs.push(`${w}: ${e.message}`); if (process.env.DBG) console.log(e.stack.slice(0, 400)); }); const T = s => p.waitForTimeout(s || 400), shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `sg-${n}-${w}.png`) });
    p.on("console", m => process.env.DBG && console.log(m.text())); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { const G = (id, at, o) => ({ id, kind:"sheikh", comm:"الجالية التجريبية", name:"شيخ تجريبي", civil:id.repeat(6), phone:"60000000", lang:"", status:"pending", at, ...o });
      paLoad = async () => {}; loadPortal = async () => {}; S.canWrite = true; S.pacc = []; S.pupd = [];
      S.psign = [G("a1", "2026-12-15T09:00:00Z", { status:"approved" }), G("a2", "2026-12-16T09:00:00Z", { kind:"recorder", comm:"جالية ثانية" }), G("b1", "2026-12-15T09:00:00Z", { name:"سيد عبد الاختبار", phone:"1000000" + "1" }), G("b2", "2026-12-16T10:00:00Z", { name:"شيخ عبدالاختبار", phone:"1000000" + "2", comm:"جالية ثالثة" }), G("c1", "2026-12-16T11:00:00Z", { name:"اسم مستقل", phone:"1000000" + "3" })];
      const R = (id, no, at, st, d) => ({ id, no, created_at:at, status:st, subject:"طلب درس", dept:"com_m", data:{ src:"portal", comm:"جالية تجريبية", kind:"جديد", acts:[{ type:"درس ديني", mosRaw:"مسجد التجربة", days:[1], time:"بعد صلاة العشاء", ...d }] } });
      S.reqs = [R("q1", 901, "2026-12-14T08:00:00Z", "جديد"), R("q2", 902, "2026-12-15T08:00:00Z", "جديد", { time:"بعد صلاة الفجر" }), R("q3", 903, "2026-12-15T09:00:00Z", "جديد", { mosRaw:"مسجد آخر" })]; S.f.pvt = "sign"; go("portal"); }); await T(700);
    const r = await p.evaluate(() => { const D = id => { const g = S.psign.find(x => x.id === id), o = dupOf(g); return [o.same.length, o.like.length].join(); }, t = id => { const x = document.createElement("div"); x.innerHTML = dupBox(S.psign.find(y => y.id === id)); return x.textContent; };
      return { d:["a1", "a2", "b1", "b2", "c1"].map(D).join(" "), a2:t("a2"), b2:t("b2"), q:["q1", "q2", "q3"].map(i => rqaDup(S.reqs.find(x => x.id === i))?.id || "").join("|"), qb:rqaBox(S.reqs[1]), card:document.querySelector("#sg-a2")?.innerText || "", cb:document.querySelector("#sg-b2")?.innerText || "" }; });
    ok(r.d === "0,0 1,0 0,1 0,1 0,0", `${w}: التصنيف ${r.d}`); ok(/^مكرر/.test(r.a2) && /الجالية/.test(r.a2) && /الصفة/.test(r.a2) && !/الهاتف/.test(r.a2), `${w}: الفرق ${r.a2}`);
    ok(/^ليس مكررًا/.test(r.b2) && /الفرق في الجالية/.test(r.b2) && /الفرق في الهاتف/.test(r.b2), `${w}: التشابه ${r.b2}`); ok(r.q === "|q1|", `${w}: طلب النشاط ${r.q}`); ok(/طلب مكرر مع/.test(r.qb) && /كان: بعد صلاة العشاء/.test(r.qb) && /صار: بعد صلاة الفجر/.test(r.qb), `${w}: فرق النشاط`);
    ok(/مكرر/.test(r.card) && /ليس مكررًا/.test(r.cb), `${w}: البطاقة`); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`);
    if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `dup-${w}.png`), fullPage:true }); 
    const pf = await p.evaluate(() => { const x = document.createElement("div"); x.innerHTML = pfCard({ k:"tell", of:"signup", id:"a2", who:"شيخ تجريبي", role:"مسجّل", comm:"جالية ثانية", phone:"60000000", at:"2026-12-16T09:00:00Z", stage:"tell", dec:"approved" }); return x.innerText || x.textContent; }); ok(/مكرر/.test(pf) && /السابق: /.test(pf), `${w}: بطاقة المتابعة`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL dup-label\n" + errs.join("\n")); process.exit(1); } console.log("PASS dup-label");
})().catch(e => { console.error(e); process.exit(1); });

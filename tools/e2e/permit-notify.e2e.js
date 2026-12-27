// طلب يوسف 27/12/2026: عند صدور التصريح رسالتان: للمنسق ولنائبه، كل واحدة باسمه وفيها تصاريح الكتاب والمستثنى منه
// التشغيل: node tools/e2e/permit-notify.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/permit-notify.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), assert = require("node:assert/strict");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright"), ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".woff2":"font/woff2" };
const seed = () => { const D = window.__DB, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), C = "جالية الاختبار", at = new Date().toISOString();
  D.refs.find(r => r.id === "coords").data.list = [{ name:"نائب تجريبي", role:"نائب منسق", phone:"50000001", comm:C, status:"نشط" }, { name:"منسق تجريبي", role:"منسق", phone:"50000000", comm:C, status:"نشط" }, { name:"منسق سابق", role:"منسق", phone:"50000002", comm:C, status:"سابق" }];
  D.watheqa_docs = [{ id:"L1", no:"2600-0001", dir:"out", dept:"com_m", kind:"طلب", subj:"طلب دروس", body:"نرجو الموافقة", doc_date:day(-3).split("-").reverse().join("/") }];
  D.permits = [1, 2].map(i => ({ id:"p" + i, no:"JL-T-" + i, act_id:"a" + i, dept:"com_m", until:day(150), revoked:false, issued_at:at, code:"AAAABBBB", data:{ sheikh:"محاضر " + i, mosque:"مسجد التجربة " + i + "، منطقة", time:"كل جمعة، بعد صلاة العصر", comm:C, book:{ no:"2600-0001" } } }));
  D.permit_auto = [{ id:9, dept:"com_m", letter_id:"L1", letter_no:"2600-0001", reply_id:"R1", reply_no:"2600-0001-02", act_key:"row:3", state:"excluded", reason:"الجهة لم توافق على هذا الدرس", detail:{ row:3, dec:"no", lect:"محاضر مستثنى", mosque:"مسجد التعارض" } }]; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(process.env.CHROMIUM_EXEC ? { executablePath:process.env.CHROMIUM_EXEC } : {}), errs = []; if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
  try { for (const w of [390, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, deviceScaleFactor:w < 600 ? 2 : 1, locale:"ar", timezoneId:"Asia/Kuwait", serviceWorkers:"block" });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    for (const x of ["seed.js", null, "fake.js"]) await ctx.addInitScript(x ? { path:path.join(__dirname, x) } : seed);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const shot = n => SHOTS && p.screenshot({ path:`${SHOTS}/pnotify-${n}-${w}.png` });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && typeof prMsg === "function", null, { timeout:20000 }); await p.waitForTimeout(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); S.me.can_permit = true; window.WA = []; waGo = (n, t, _, name) => WA.push([n, t, name]); go("permits"); }); await p.waitForFunction(() => document.querySelectorAll("#prs [data-prmsg]").length === 2, null, { timeout:9000 }); await p.waitForFunction(() => PAU.L?.length);
    const box = p.locator("#prs"); await box.scrollIntoViewIfNeeded(); assert.match(await box.innerText(), /المنسق[\s\S]*منسق تجريبي[\s\S]*النائب[\s\S]*نائب تجريبي/); assert.ok(!/منسق سابق/.test(await box.innerText())); await shot("card");
    for (const i of [0, 1]) await box.locator("[data-prmsg]").nth(i).click(); const W = await p.evaluate(() => WA); assert.deepEqual(W.map(x => x[2]), ["منسق تجريبي", "نائب تجريبي"]);
    W.forEach(([, t, n]) => { for (const x of ["*تمت الموافقة وصدر التصريح*", n, "JL-T-1", "JL-T-2", "محاضر مستثنى", "وفقكم الله"]) assert.ok(t.includes(x), n + ": " + x); assert.ok(!/undefined|null|شيخ|شكر|جزا/.test(t), t); }); if (process.env.PRINT) console.log(W[0][1]);
    /* كتاب فيه جاليتان: لكل جالية رسالتها بتصاريحها وحدها. والسابق لا يُعرض ولو حُفظ في التصريح */
    const X = await p.evaluate(() => { const o = S.byId, q = S.permits[1]; S.byId = new Map(); S.coords = [...S.coords, { name:"منسق ثان", role:"منسق", phone:"50000003", comm:"جالية أخرى", status:"نشط" }]; q.data = { ...q.data, comm:"جالية أخرى", coord:{ name:"منسق سابق", phone:"50000002" } }; const g = prGroups()[0], P = prPeople(g), r = P.map(c => [c.name, prMsg(g, c)]); S.byId = o; return r; });
    assert.deepEqual(X.map(x => x[0]), ["منسق تجريبي", "نائب تجريبي", "منسق ثان"]); assert.ok(X[0][1].includes("JL-T-1") && !X[0][1].includes("JL-T-2") && X[2][1].includes("JL-T-2") && !X[2][1].includes("JL-T-1") && !/مستثنى/.test(X[2][1]), "خلط بين جاليتين");
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "تجاوز " + w); await ctx.close(); }
    assert.deepEqual(errs, []); console.log("permit-notify PASS"); } finally { await b.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });

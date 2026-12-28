// v742 (طلب يوسف 27/12/2026): تجديد الموافقات مع «طلبات المنسقين»: بحالته ورقمه وأزراره، بلا تكرار مع طلب تجديد مسجل
// التشغيل: SHOTS=/tmp/x node tools/e2e/req-renew.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const setup = () => { S.me = S.me || { id:"u1", role:"admin", name:"موظف الاختبار" }; S.admin = true; S.canWrite = true; $("#login").hidden = true; $("#app").hidden = false;
  const c = S.comms?.[0]?.name || "الهندية", at = new Date(Date.now() - 864e5).toISOString(), doc = (no, d) => { const x = { no, comm:c, subj:"موافقة تجريبية", start:addDays(TODAY, -170), end:addDays(TODAY, d) }; S.docs.push(x); docBy[no] = x; };
  ["9101", "9102", "9103", "9104"].forEach((n, i) => doc(n, 5 + i * 5)); const A = { type:"درس ديني", days:[1], time:TIMES[0], comm:c, mosque:"", mosRaw:"مسجد التجربة", lect:"محاضر تجريبي", status:"جارٍ", start:addDays(TODAY, -100), end:addDays(TODAY, 40) };
  ["9101", "9102", "9103"].forEach((n, i) => S.acts.set("rn" + n, { ...A, n:970 + i, doc:n })); derive();
  const ans = (no, n, o = {}) => ({ doc_no:no, no:n, comm:c, answer:"نعم", at, note:"منسق تجريبي (نائب المنسق)\nالأنشطة في هذه الموافقة:", ...o }); S.renewAns = new Map([ans("9101", 801), ans("9102", 802, { alt:{ comm:"جالية أخرى", answer:"لا" } }), ans("9103", 803, { staff_state:"جاري عمل اللازم" }), ans("9104", 804)].map(x => [x.doc_no, x]));
  RRM.marks = { "doc:9103":{ at, by:"u1", comm:c }, "doc:9104":{ at, by:"u1", comm:c } };
  const box = () => [{ k:"renew", id:"9101", no:801, comm:c, at, due:addDays(TODAY, 5), sum:{ doc:"9101", end:addDays(TODAY, 5) } }, { k:"renew", id:"9102", no:802, comm:c, at, due:addDays(TODAY, 10), sum:{ doc:"9102", two:[{ comm:c, answer:"نعم" }, { comm:"جالية أخرى", answer:"لا" }] } }].filter(x => !window.__gone?.includes(x.id));
  __DB.rpcFns = Object.assign(__DB.rpcFns || {}, { staff_portal_inbox:box, staff_portal_followup:() => [] }); S.pin = box(); S.pfu = [];
  const R = (id, no, kind, st, d) => ({ id, no, status:st, dept:"com_m", created_at:new Date(Date.now() - 2 * 864e5).toISOString(), updated_at:at, files:[], data:{ src:"portal", comm:c, coord:"منسق تجريبي", kind, ...d } });
  S.reqs = [R("a1", 790, "جديد", "جديد", { acts:[{ type:"محاضرة", mosRaw:"مسجد آخر", days:[2], time:TIMES[1], lect:"محاضر" }] }), R("a2", 791, "تجديد", "قيد المراجعة", { renew_of:"9104", acts:[] })]; __DB.requests = S.reqs.map(r => ({ ...r })); go("inbox"); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [390, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `rn-${n}-${w}.png`) });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await p.waitForTimeout(1000);
    await p.evaluate(setup); await p.evaluate(() => document.querySelectorAll("#tg,.tour,.wn-pop,#tr-card,#tr-ov").forEach(x => x.remove())); await p.waitForTimeout(500); await shot("open");
    const rows = () => p.evaluate(() => [...document.querySelectorAll(".rk-r")].map(r => ({ no:r.querySelector(".rk-n .num")?.textContent, k:r.querySelector(".rk-n")?.textContent, t:r.textContent, b:[...r.querySelectorAll(".rk-b button")].map(b => b.textContent.trim()).filter(Boolean) })));
    let L = await rows(); const one = L.find(x => x.no === "ط-801"), two = L.find(x => x.no === "ط-802");
    ok(L.length === 4 && one && two, `${w}: التجديد ليس مع الطلبات: ${JSON.stringify(L.map(x => x.k))}`); ok(one && /تجديد موافقة/.test(one.k) && /مسجد التجربة/.test(one.t) && /منسق تجريبي/.test(one.t) && ["نسخ كتاب التجديد", "تم استلام الطلب", "لا يرغب بالتجديد", "حذف"].every(b => one.b.includes(b)), `${w}: صف التجديد ناقص: ${JSON.stringify(one)}`);
    ok(two && /جوابان مختلفان/.test(two.t) && two.b.includes("يُجدَّد") && !two.b.includes("تم استلام الطلب"), `${w}: الجوابان المختلفان: ${JSON.stringify(two)}`); ok(!L.some(x => x.no === "ط-804"), `${w}: تجديد له طلب مسجل ظهر مرتين`);
    ok(await p.evaluate(() => document.querySelector('.rk-t[data-rqt="act"] .num').textContent) === "4", `${w}: العدد لا يشمل التجديد`); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`);
    /* التفاصيل والبحث والتصفية بالنوع */
    await p.click('.rk-r[data-pin="renew|9101"] [data-rxx]'); await p.waitForTimeout(200); ok(/محاضر تجريبي/.test(await p.evaluate(() => document.querySelector(".rk-more")?.textContent || "")), `${w}: لا تفاصيل للتجديد`); await shot("more");
    await p.fill("#rqq", "801"); await p.waitForTimeout(500); L = await rows(); ok(L.length === 1 && L[0].no === "ط-801", `${w}: البحث برقم التجديد: ${L.length}`); await p.fill("#rqq", ""); await p.waitForTimeout(500);
    /* الأزرار تعمل من هنا: التأكيد بضغطتين ينقله إلى «بانتظار الموافقة»، والإرجاع يعيده */
    await p.evaluate(() => { window.__put = []; rrmPut = async f => { const m = { ...RRM.marks }; f(m); RRM.marks = m; window.__put.push(Object.keys(m)); }; sent346Coord = async () => {}; });
    await p.click('.rk-r[data-pin="renew|9101"] [data-rrm]'); await p.waitForTimeout(100); ok(await p.evaluate(() => $("#drawer").hidden && !window.__put.length), `${w}: التأكيد من ضغطة واحدة أو فتح نافذة`); await p.click('.rk-r[data-pin="renew|9101"] [data-rrm]'); await p.waitForTimeout(400);
    ok(!(await rows()).some(x => x.no === "ط-801"), `${w}: المؤكد بقي في «لم يُرد عليها»`); await p.click('.rk-t[data-rqt="بانتظار الموافقة"]'); await p.waitForTimeout(300); L = await rows(); ok(["ط-801", "ط-803"].every(n => L.some(x => x.no === n && x.b.includes("إرجاع"))), `${w}: المؤكد ليس في «بانتظار الموافقة»: ${JSON.stringify(L.map(x => [x.no, x.b]))}`); await shot("wait");
    const back = '.rk-r[data-prio-open="doc:9101"] [data-sent346back]'; await p.click(back); await p.click(back); await p.waitForTimeout(500); ok(!(await rows()).some(x => x.no === "ط-801") && await p.evaluate(() => rq5Cnt("act")) === 4, `${w}: الإرجاع لم يعده`);
    /* الضغط على الصف يفتح الموافقة، ونسخ الكتاب لا يفتح شيئًا */
    await p.click('.rk-t[data-rqt="act"]'); await p.waitForTimeout(300); await p.evaluate(() => { window.__open = []; openLink = l => window.__open.push(l); lt339Copy = async () => { window.__open.push("copy"); }; });
    await p.click('.rk-r[data-pin="renew|9101"] [data-rn2no]'); await p.waitForTimeout(150); ok((await p.evaluate(() => window.__open.join())) === "copy", `${w}: نسخ الكتاب: ${await p.evaluate(() => window.__open.join())}`); await p.click('.rk-r[data-pin="renew|9101"] .rk-tt'); await p.waitForTimeout(150); ok(/#doc:9101$/.test(await p.evaluate(() => window.__open.at(-1))), `${w}: الصف لا يفتح الموافقة`);
    /* «لا يرغب»: ضغطة أولى تطلب التأكيد دون فتح الموافقة، والثانية تسجّل وتحدّث العدد؛ والصفحة تحسب التجديدات مرة واحدة */
    const no = '.rk-r[data-pin="renew|9101"] [data-pinno]', n0 = await p.evaluate(() => { window.__open = []; return rq5Cnt("act"); }); await p.click(no); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !window.__open.length && $("#drawer").hidden), `${w}: «لا يرغب» يفتح الموافقة`); await p.evaluate(() => { window.__gone = ["9101"]; }); await p.click(no); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.querySelector('.rk-t[data-rqt="act"] .num').textContent) === String(n0 - 1), `${w}: العدد لم يتحدث بعد «لا يرغب»`);
    /* جواب وصل بعد فتح الصفحة: اسم مقدمه ورقمه من سجله */
    ok(await p.evaluate(async () => { const a = { ...S.renewAns.get("9102"), note:"مقدم جديد (نائب المنسق)" }; __DB.renew_answers = [a]; S.renewAns.delete("9102"); await pinLoad(); const r = rq5Renews().find(x => x.rn === "9102"); return r?.data.by.name === "مقدم جديد" && r.data.by.role === "نائب"; }), `${w}: الجواب الجديد بلا اسم مقدمه`);
    /* اطلاع فقط */
    await p.evaluate(() => { S.canWrite = false; render(); }); L = await rows(); ok(!L.some(x => x.b.some(b => /تأكيد|لا يرغب|حذف|يُجدَّد|إرجاع/.test(b))), `${w}: أزرار كتابة لحساب اطلاع`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL\n" + errs.join("\n")); process.exit(1); } console.log("req-renew: ok");
})().catch(e => { console.error(e); process.exit(1); });

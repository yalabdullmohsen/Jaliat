// v385: رقم الطلب (بحث وإرفاق تصريح)، حذف التسجيل باعتماد رئيس القسم، وبطاقة الطلب لا يخرج نصها، وتبويب «المؤكدة» في مكانه
// التشغيل: node tools/e2e/req-no.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/req-no.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const seed = () => { const D = window.__DB, at = new Date().toISOString(), d0 = at.slice(0, 10), far = new Date(Date.now() + 9e9).toISOString().slice(0, 10), b = { src:"portal", comm:"جالية الاختبار", coord:"منسق الاختبار ذو الاسم الطويل جدًا", date:d0, ack:{ at, by:"u1" } };
  const R = (id, no, st, d) => ({ id, no, dept:"com_m", status:st, files:[], created_at:at, updated_at:at, data:{ ...b, ...d } });
  D.requests = [R("n1", 30, "بانتظار الموافقة", { kind:"جديد", org:"مركز الاختبار للجالية (الجالية التجريبية)", subj:"طلب درس ديني", done:{ at, by:"u1" }, acts:[{ type:"درس ديني", mosRaw:"مسجد غير مسجل", area:"الفروانية", gov:"الفروانية", lect:"محاضر" }] }), R("n2", 31, "معتمد", { kind:"تجديد", subj:"تجديد", acts:[] })];
  D.permits = [{ id:"p1", no:"ت-0001", dept:"com_m", until:far, issued_at:at, revoked:false, data:{ sheikh:"شيخ الاختبار", mosque:"مسجد الاختبار", comm:"جالية الاختبار" } }];
  D.sermon_recs = [{ id:"r1", kind:"sermon", khatib:"خطيب الاختبار", comm:"جالية الاختبار", mosque:"مسجد الاختبار", fri:d0, path:"portal/x/1.m4a", dept:"com_m", created_at:at, at }];
  let del = []; window.__head = false;
  D.rpcFns = Object.assign(D.rpcFns || {}, { rec_del_list:() => ({ head:window.__head, items:del }), rec_del_request:a => { del = [{ id:1, rec_id:a.p_rec, kind:"sermon", khatib:"خطيب الاختبار", mosque:"مسجد الاختبار", fri:d0, reason:a.p_reason, by:"موظف", at, status:"pending" }]; return 1; },
    rec_edit:a => { window.__edit = a; Object.assign(D.sermon_recs[0], a.p); return { id:a.p_rec, ...a.p, kh_id:null }; }, rec_delete_now:a => { window.__now = a; D.sermon_recs = []; return { ok:true, path:null }; },
    rec_del_decide:a => { del = []; D.sermon_recs = []; window.__dec = a; return { ok:true, path:null }; }, staff_portal_inbox:() => [{ k:"request", id:"n1", no:30, comm:"جالية الاختبار", at, sum:{ kind:"جديد", status:"بانتظار الموافقة" } }, { k:"renew", id:"9", comm:"جالية أخرى", at, sum:{ doc:"2600-1", end:d0 } }],
    req_permit_link:a => { const r = D.requests.find(x => x.id === a.p_req), L = (r.data.permits || []).filter(x => x !== a.p_permit); r.data = { ...r.data, permits:a.p_on ? [...L, a.p_permit] : L }; return r.data; } }); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1440]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `reqno-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 350);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("inbox", { rqt:"open" }); }); await T(600); await shot("inbox");
    ok(await p.$$eval(".rk-r", L => L.length && L.every(c => { const R = c.getBoundingClientRect(); return [...c.querySelectorAll("*")].every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= R.left - 1 && r.right <= R.right + 1); }); })), `${w}: نص يخرج عن بطاقة الطلب`);
    for (const [q, n] of [["ط-31", "n2"], ["٣١", "n2"], ["30", "n1"], ["مسجد غير مسجل", "n1"]]) { await p.fill("#rqq", q); await T(500); ok(await p.$$eval(".rk-r", L => L.map(x => x.dataset.rq).join()) === n, `${w}: البحث «${q}»`); }
    await p.fill("#rqq", ""); await T(500);
    await p.evaluate(() => reqForm("n1")); await T(600); ok(await p.$("#rq-pms"), `${w}: لا خانة إرفاق تصريح`);
    if (await p.$("#rq-pms")) { await p.selectOption("#rq-pms", "p1"); await p.click("[data-rqpma]"); await T(); ok(await p.$('[data-rqpmo="p1"]'), `${w}: التصريح لم يُرفق`); await p.$eval(".rq-pm", e => e.scrollIntoView({ block:"center" })); await shot("permit"); ok(await p.evaluate(() => permitReq(S.permits[0])?.no) === 30, `${w}: التصريح لا يدل على طلبه`); }
    await p.evaluate(() => { closeDrawer(); S.f.pvt = "inbox"; return paLoad().then(() => go("portal")); }); await T(700); await p.click("[data-pvt=inbox]"); await T(700); await shot("portal");
    ok(await p.evaluate(() => !document.querySelector('[data-pvt="sent"],#nav [data-nav="sent"]')), `${w}: شاشة «المؤكدة» المكررة عادت`);
    ok(await p.$$eval(".pin-r", L => L.every(c => { const R = c.getBoundingClientRect(); return [...c.querySelectorAll("*")].every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= R.left - 1 && r.right <= R.right + 1); }); })), `${w}: صف البوابة يخرج عن إطاره`);
    ok(await p.evaluate(() => !document.querySelector("#view .pin-r") && document.querySelector('#view [data-go="inbox"]')), `${w}: طلبات المنسقين مكررة في صفحة الحسابات`);
    await p.evaluate(() => go("sermrec")); await T(900); ok(await p.$('[data-rddel="r1"]'), `${w}: لا زر حذف`); await shot("rec");
    if (await p.$('[data-rddel="r1"]')) { await p.click('[data-rddel="r1"]'); await T(); await p.click("[data-rdsend]"); await T(); ok(await p.$("#rd-r"), `${w}: قُبل بلا سبب`); await p.fill("#rd-r", "تسجيل تجريبي"); await p.click("[data-rdsend]"); await T(600);
      ok(await p.$(".rd-w") && !(await p.$("[data-rdok]")), `${w}: الموظف يرى زر الاعتماد أو لا شارة انتظار`);
      await p.evaluate(() => { window.__head = true; return rcdLoad().then(render); }); await T(); await shot("recdel"); await p.click("[data-rdok]"); ok(!(await p.evaluate(() => window.__dec)), `${w}: حُذف بضغطة واحدة`); await p.click("[data-rdok]"); await T(600); ok(await p.evaluate(() => window.__dec?.p_ok === true && !S.srecs.length), `${w}: لم يُحذف بعد الاعتماد`); }
    /* رئيس القسم: تعديل وحذف مباشران (31/12/2026) */
    await p.evaluate(() => { const at = new Date().toISOString(); __DB.sermon_recs = [{ id:"r2", kind:"sermon", khatib:"خطيب خاطئ", comm:"جالية الاختبار", mosque:"مسجد الاختبار", fri:TODAY.slice(0, 8) + "01", path:"portal/x/2.m4a", dept:"com_m", created_at:at }]; return srecLoad().then(render); }); await T(500);
    await p.click('[data-reced="r2"]'); await T(500); await shot("edit"); await p.fill("#re-k", "خطيب صحيح"); await p.click("[data-resave]"); await T(600);
    ok(await p.evaluate(() => window.__edit?.p.khatib === "خطيب صحيح" && S.srecs[0]?.khatib === "خطيب صحيح" && document.querySelector("#view").innerText.includes("خطيب صحيح")), `${w}: تعديل التسجيل لم يظهر`);
    await p.click('[data-rddel="r2"]'); await T(400); ok(!(await p.evaluate(() => window.__now)), `${w}: حُذف بلا تأكيد`); await shot("delnow"); await p.locator("dialog[open] button", { hasText:"حذف نهائيًا" }).click(); await T(700);
    ok(await p.evaluate(() => window.__now?.p_rec === "r2" && !S.srecs.length && !document.querySelector("#sra-r2")), `${w}: حذف رئيس القسم المباشر لم يتم`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL req-no\n" + errs.join("\n")); process.exit(1); } console.log("PASS req-no");
})().catch(e => { console.error(e); process.exit(1); });

// v807: «بانتظار الموافقة» في «طلبات المنسقين» تجمع الطلبات والتجديد والكتب المرسلة بلا طلب، وتُظهر حال رد كل منها، و«إصدار التصريح» يعبّئ النموذج بمدة الموافقة دون تجاوزها
// التشغيل: SHOTS=/tmp/x node tools/e2e/sent-permit.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const DAY = n => new Date(Date.now() + n * 864e5 + 108e5).toISOString().slice(0, 10);
const seed = () => { const D = window.__DB, at = new Date().toISOString(); D.signed = "https://nybuospfwbbtejvjivhd.supabase.co/storage/v1/object/sign/requests/"; window.__att = [];
  D.rpcFns = Object.assign(D.rpcFns || {}, { permit_attach:a => { window.__att.push(a); return { id:"px", no:a.p_no || "EXT-1", act_id:a.p_act, until:a.p_until, revoked:false, dept:"com_m", issued_at:at, issued_by:"u1", code:"AAAABBBB", data:{ ext_path:a.p_path, ext_url:a.p_url, sheikh:"محاضر أول", mosque:"مسجد التجربة، السالمية", kind:"درس ديني" } }; } }); };
const setup = () => { const DM = n => { const d = new Date(Date.now() + n * 864e5 + 108e5).toISOString().slice(0, 10).split("-"); return `${d[2]}/${d[1]}/${d[0]}`; }; const at = new Date().toISOString(); S.me = S.me || { id:"u1", role:"admin", name:"موظف الاختبار" }; S.admin = true; $("#login").hidden = true; $("#app").hidden = false;
  S.E.push({ id:"R1", n:91, comm:"الاختبارية - منسق أول", doc:"2606-0001", type:"درس ديني", title:"درس ديني", lect:"محاضر أول", mosName:"التجربة", area:"السالمية", gov:"حولي", days:[6], time:"بعد صلاة المغرب", status:"مجدول", cf:[] }); S.byId.set("R1", S.E.at(-1));
  S.docs.push({ no:"2606-0001", date:"2026-07-30", start:"2026-07-30", end:"2027-01-29", comm:"الاختبارية - منسق أول" }); docBy["2606-0001"] = S.docs.at(-1);
  S.wq.push({ id:"901", no:"2612-0901", dir:"out", kind:"طلب", doc_date:"17/12/2026", subj:"طلب تجديد الموافقة على إقامة درس ديني (تجديد 2606-0001)", body:"يرجى التكرم بالموافقة على تجديد درس ديني تجديداً للموافقة رقم 2606-0001", refs:["2606-0001"] },
    { id:"902", no:"2612-0901-02", dir:"in", kind:"موافقة", approval:true, parent:"901", parent_by:"thread", doc_date:"20/12/2026", subj:"طلب تجديد", body:"تم التجديد", refs:[] },
    /* كتاب أُرسل مباشرة بلا طلب، وآخر موافقته معلّقة على جهة أخرى، وثالث وصلت موافقته فلا ينتظر، ومتابعة كتاب حُسم أصله */
    { id:"911", no:"2612-0911", dir:"out", kind:"طلب", doc_date:DM(-3), subj:"طلب تجديد دروس دينية للجالية البنغلاديشية بمحافظة الجهراء", body:"درس", refs:[] },
    { id:"912", no:"2612-0912", dir:"out", kind:"طلب", doc_date:DM(-9), subj:"طلب إقامة درس ديني للجالية الهندية", body:"درس", refs:[] }, { id:"913", no:"2612-0912-02", dir:"in", kind:"موافقة", approval:true, parent:"912", parent_by:"thread", doc_date:DM(-1), subj:"رد", body:"لا مانع", refs:[] },
    { id:"914", no:"2612-0914", dir:"out", kind:"طلب", doc_date:DM(-9), subj:"طلب إقامة درس ديني للجالية النيبالية", body:"درس", refs:[] }, { id:"915", no:"2612-0914-02", dir:"in", kind:"موافقة", approval:true, parent:"914", parent_by:"thread", doc_date:DM(-1), subj:"رد", body:"لا مانع", refs:[] },
    { id:"916", no:"2612-0916", dir:"out", kind:"طلب", doc_date:DM(-2), subj:"متابعة طلب درس ديني للجالية النيبالية (كتابنا رقم 2612-0914)", body:"درس", refs:[] });
  PAU.L = [{ id:1, letter_id:"912", reply_id:"913", letter_no:"2612-0912", state:"review", reason:"الموافقة معلّقة على موافقة جهة أخرى، لا يصدر قبل وصولها", detail:{ row:1 } }]; PAU.at = Date.now() + 9e6;
  RRM.marks = { ...(RRM.marks || {}), "doc:2606-0001":{ at, by:"u1", comm:"الاختبارية - منسق أول" } }; S.permits = []; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); p.on("console", m => m.type() === "error" && errs.push("console: " + m.text().slice(0, 200)));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `sp-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 400);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof TITLES === "object" && typeof go === "function", null, { timeout:20000 }); await T(1500);
    await p.evaluate(setup); await p.evaluate(() => { document.getElementById("tg")?.remove(); go("sent"); }); await T(600); await shot("sent");
    /* قرارات الخادم لم تصل بعد: لا زر إصدار ولا «وصلت الموافقة»؛ وما صدر تصريحه لا يُعرض للإصدار ثانية */
    const early = await p.evaluate(() => { const L = PAU.L, r = rq5All().find(x => x.rn === "2606-0001"); PAU.L = null; const a = [rq5Let(r)[0], rq5Issue(r)]; PAU.L = L; S.permits = [{ id:"z", act_id:"R1", revoked:false, until:"2027-07-29", data:{ book:{ no:"2612-0901" }, sheikh:"محاضر أول" } }]; const b = [rq5Let(r)[0], rq5Issue(r)], d = rq5All().find(x => x.rn === "2606-0001").status; S.permits = []; return { a, b, d }; });
    ok(early.a[0] === "وصل رد الجهة" && !early.a[1] && early.b[0] === "لا يبقى فيه تصريح" && !early.b[1] && early.d === "معتمد", `${w}: زر الإصدار قبل وصول القرارات أو بعد الصدور: ${JSON.stringify(early)}`);
    const W = await p.$$eval(".rk-r", L => L.map(x => x.innerText.replace(/\s+/g, " "))), one = W.find(x => /2606-0001|إصدار التصريح/.test(x)) || "";
    ok(await p.evaluate(() => S.view) === "inbox" && await p.evaluate(() => document.querySelector('.rk-t.on')?.dataset.rqt) === "بانتظار الموافقة", `${w}: الرابط القديم لا يفتح «بانتظار الموافقة»`);
    ok(W.length === 3 && +(await p.locator('.rk-t[data-rqt="بانتظار الموافقة"] .num').innerText()) === 3, `${w}: العدد: ${JSON.stringify(W)}`);
    ok(/وصلت الموافقة/.test(one) && /إصدار التصريح/.test(one) && /إرجاع/.test(one), `${w}: صف التجديد: ${one}`);
    ok(W.some(x => /2612-0911/.test(x) && /ننتظر الرد/.test(x)), `${w}: الكتاب المرسل بلا طلب لا يظهر`); ok(W.some(x => /2612-0912/.test(x) && /معلّقة على جهة أخرى/.test(x) && !/إصدار/.test(x)), `${w}: المعلّق على جهة أخرى`);
    ok(!W.some(x => /2612-091[46]/.test(x)), `${w}: ما حُسم ما زال ينتظر`);
    ok(await p.evaluate(() => Math.max(...[...document.querySelectorAll(".rk-r")].map(x => x.scrollWidth - x.clientWidth))) <= 1, `${w}: نص يخرج عن الصف`);
    await p.click('[data-sent443="2612-0901"]'); await T(900); await shot("form");
    const f = await p.evaluate(() => ({ sh:$("#p-sheikh")?.value, d:$("#p-date")?.value, e:$("#p-date2")?.value, doc:S.form?.doc, nd:S.form?.newDoc?.end }));
    ok(f.sh === "محاضر أول" && f.doc === "2612-0901" && f.nd === "2027-07-29" && f.d >= "2027-01-30" && f.e === "2027-07-29", `${w}: النموذج: ${JSON.stringify(f)}`);
    await p.evaluate(() => { const d = $("#p-date"); d.value = "2027-02-06"; d.dispatchEvent(new Event("change", { bubbles:true })); }); await T();
    ok(await p.evaluate(() => $("#p-date2").value) === "2027-07-29", `${w}: النهاية تحركت مع البداية`);
    const bulk = await p.evaluate(() => { closeDrawer(); const P = o => ({ id:o, no:o, act_id:"R1", revoked:false, data:{ book:{ no:o === "old" ? "2606-0001" : "2612-0901" } } });
      S.permits = [P("old")]; const a = pWqItems(wqById("902")); S.permits = [P("old"), P("new")]; const b = pWqItems(wqById("902")); S.permits = []; return [a.length, !!a[0]?.top, b.length]; });
    await p.evaluate(() => { S.permits = [{ id:"pp", no:"JL-20270130-001", act_id:"R1", revoked:false, until:"2027-07-29", issued_by:"u1", issued_at:"2026-12-21T09:10:04Z", code:"AAAABBBB", dept:"com_m", data:{ sheikh:"محاضر أول", mosque:"مسجد التجربة، السالمية", date:"2027-01-30", time:"كل سبت، بعد صلاة المغرب", book:{ no:"2612-0901" } } }]; $("#view").innerHTML = `<div class="wq-list"><div class="ps-row">` + permitSelection(S.permits[0]) + permitListRow(S.permits[0]) + `</div></div>`; }); await T(500);
    const by = await p.$$eval(".pl-by", L => L.map(x => x.innerText.replace(/\s+/g, " ")).join("|")); await shot("permits");
    ok(/(أصدره .+|أُصدر) 21\/12\/2026 12:10 م/.test(by), `${w}: من أصدر التصريح ومتى: ${by}`); await p.evaluate(() => { S.permits = []; });
    ok(bulk.join() === "1,true,0", `${w}: أنشطة كتاب التجديد للإصدار الجماعي: ${bulk}`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL sent-permit\n" + errs.join("\n")); process.exit(1); } console.log("PASS sent-permit");
})().catch(e => { console.error(e.message, errs); process.exit(1); });

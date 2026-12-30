// حجز المسرح والقاعات (أمر يوسف 30/12/2026): قسم مستقل عن كتب الدروس، بند واحد لكل طلب، والاعتماد بضغطة. بيانات اصطناعية.
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), assert = require("node:assert/strict");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright"), ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".woff2":"font/woff2" };
const seed = () => { const D = window.__DB, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), dmy = n => day(n).split("-").reverse().join("/");
  const W = (id, no, dir, o) => ({ id, no, dir, dept:"com_m", doc_date:dmy(-2), kind:dir === "out" ? "طلب" : "وارد", approval:false, subj:"طلب حجز قاعة علي ثنيان الغانم للجالية التجريبية", body:"يرجى التكرم بالموافقة على حجز القاعة", refs:[], actions:"", synced_at:new Date().toISOString(), ...o });
  D.watheqa_docs = [W("1", "2612-9001", "out"), W("2", "2612-9001-02", "in", { parent:"1", parent_by:"thread", body:"نحيطكم علماً بأن تاريخ الحجز متاح، ومن الشروط معاينة المسرح قبل الحجز. منسق حجز القاعات ت:50000002" }),
    W("3", "2612-9002", "out", { subj:"طلب حجز مسرح للجالية الثانية", body:`حجز المسرح يوم ${dmy(20)}` }), W("4", "2612-9002-02", "in", { parent:"3", parent_by:"thread", subj:"طلب حجز مسرح للجالية الثانية", body:"تهديكم الإدارة أطيب تحية. نحيطكم علما بأن التاريخ المذكور محجوز من قبلكم لنشاط آخر." })];
  D.hallL = [{ ids:[11, 12], to:"مؤكد", req:"1", no:"2612-9001", reply:"2", reply_no:"2612-9001-02", subj:"طلب حجز قاعة علي ثنيان الغانم للجالية التجريبية", comm:"جالية أ", clash:null, slots:[{ hall:"thunayan", day:day(9), from:"18:30", to:"21:00" }] },
    { ids:[13], to:"مؤكد", req:"5", no:"2612-9003", reply:null, reply_no:null, subj:"طلب حجز مسرح", comm:null, clash:[{ id:"bx", t:"جالية ب" }], slots:[{ hall:"thunayan", day:day(15), from:"17:00", to:"20:00" }] }]; D.dec = [];
  D.rpcFns = { ...(D.rpcFns || {}), wq_hall_pending:() => D.hallL, wq_hall_decide:a => { D.dec.push(a); D.hallL = D.hallL.filter(x => x.ids[0] !== a.p_ids[0]); return { ok:true, n:2, hall:"booked", no_comm:null }; } }; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), errs = []; if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
  for (const w of [390, 1440]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, locale:"ar-KW", serviceWorkers:"block" });
    await ctx.route(u => !u.href.startsWith(base) || /vendor\/supabase-js/.test(u.href), rt => rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    for (const x of ["seed.js", null, "fake.js"]) await ctx.addInitScript(x ? { path:path.join(__dirname, x) } : seed); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && S.wq?.length, null, { timeout:20000 }); await p.waitForTimeout(700);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("watheqa"); }); await p.waitForSelector(".hlx [data-hlx]", { timeout:8000 });
    const T = (await p.locator(".hlx").innerText()).replace(/\s+/g, " "); console.log(w, T);
    for (const x of ["حجز المسرح والقاعات 3", "جالية أ", "6:30", "معاينة المسرح", "منسق القاعات 50000002", "متعارض", "جالية ب", "محجوز من قبلكم", "أبلغ المنسق"]) assert.ok(T.includes(x), x + " غير موجود: " + T);
    assert.equal(await p.locator(".hlx [data-hlx]").count(), 1, "المتعارض بلا زر اعتماد"); assert.equal(await p.evaluate(() => wqTodo().length), 0, "كتب الحجز ليست في قائمة الدروس"); assert.equal(await p.locator(".wqtodo:not(.hlx) .wc").count(), 0);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "تمرير أفقي " + w); assert.equal(await p.locator(".hlx").first().isVisible(), true);
    if (SHOTS) await p.locator(".hlx").screenshot({ path:`${SHOTS}/hall-${w}.png` });
    /* قائمة تجددت قبل الضغطة ولم تُرسم: الزر يحسم المعروض عليه لا ما حل مكانه */
    await p.evaluate(() => { HLX.L = [{ ...HLX.L[0], ids:[99], no:"2612-9099" }, ...HLX.L]; });
    await p.click(".hlx [data-hlx]"); await p.waitForFunction(() => document.querySelectorAll('.hlx [data-hlx="11,12"]').length === 0 && __DB.dec.length); assert.deepEqual(await p.evaluate(() => __DB.dec), [{ p_ids:[11, 12], p_accept:true }], "ضغطة واحدة تحسم الكتاب ورده");
    await p.evaluate(() => { S.coords = [{ name:"منسق تجريبي", phone:"50000001", comm:"جالية ب", role:"منسق" }]; }); await p.click('.hlx [data-wnmk="4"]'); await p.waitForFunction(() => S.wqn.has("4") && !document.querySelector('.hlx [data-wnmk="4"]')); assert.equal(await p.evaluate(() => S.wqn.get("4").outcome), "اعتذار");
    await p.evaluate(() => go("halls")); await p.waitForSelector(".hlx"); if (SHOTS) await p.screenshot({ path:`${SHOTS}/hall-page-${w}.png` }); await ctx.close(); }
  await b.close(); srv.close(); assert.deepEqual(errs, []); console.log("hall-approve PASS");
})().catch(e => { console.error(e); process.exit(1); });

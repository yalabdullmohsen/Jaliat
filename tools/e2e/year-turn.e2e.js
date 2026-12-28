/* موظف يعمل يوم 2/1/2027 مع 79 مسجدًا: المكافآت، والتسجيلات، والتقرير الشهري، والطباعة. بيانات وهمية. */
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), assert = require("node:assert/strict");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.resolve(__dirname, "../.."), OUT = process.env.SHOTS || "/tmp/year-turn"; fs.mkdirSync(OUT, { recursive:true });
const seed = () => { const D = window.__DB, pid = n => String(280000000000 + n), N = 79, at = f => f + "T10:00:00Z";
  D.khatibs = Array.from({ length:N }, (_, i) => ({ id:"k" + i, dept:"com_m", data:{ n:i + 1, mosque:"مسجد التجربة " + (i + 1), area:"منطقة " + (i % 9 + 1), gov:"حولي", comm:"جالية " + (i % 12 + 1), pri:"خطيب تجريبي " + (i + 1), pid:pid(i), bak:"احتياط تجريبي " + (i + 1), bid:pid(500 + i) } }));
  const rec = (i, fri) => ({ id:`r-${fri}-${i}`, kind:"sermon", dept:"com_m", fri, kh_id:"k" + i, mosque:"مسجد التجربة " + (i + 1), khatib:"خطيب تجريبي " + (i + 1), comm:"جالية " + (i % 12 + 1), secs:900, status:"done", path:"portal/x/" + i + ".m4a", created_at:at(fri), recorded_at:at(fri), proof:{ uploaded:at(fri), bytes:9e6, civil:pid(i) } });
  const DEC = ["2026-12-04", "2026-12-11", "2026-12-18", "2026-12-25"];
  D.sermon_recs = DEC.flatMap(f => Array.from({ length:N }, (_, i) => rec(i, f))).concat(Array.from({ length:60 }, (_, i) => rec(i, "2027-01-01"))); window.__rec = rec;
  let id = 1; D.sermons = Array.from({ length:N }, (_, i) => ({ id:id++, fri:"2027-01-01", kh_id:"k" + i, dept:"com_m", who:i === 70 ? "none" : "pri", name:"خطيب تجريبي " + (i + 1), pid:pid(i), amount:20, src:i > 74 ? "held" : null, note:i > 74 ? "بلا تسجيل: تجربة" : "", updated_at:at("2027-01-01") }));
  D.khatib_bank = Array.from({ length:N }, (_, i) => ({ cid:pid(i), name:"خطيب تجريبي " + (i + 1), bank:i % 2 ? "بنك بوبيان" : "بنك وربة", dept:"com_m", iban_last4:"0001", iban_ok:true }));
  D.reward_history = Array.from({ length:N }, (_, i) => ({ id:i + 1, month:"2026-12", cid:pid(i), name:"خطيب تجريبي " + (i + 1), bank:i % 2 ? "بنك بوبيان" : "بنك وربة", count:4, amount:80, dept:"com_m", iban_last4:"0001", iban_ok:true })); };
(async () => {
  const types = { ".html":"text/html", ".js":"text/javascript", ".json":"application/json", ".css":"text/css", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, new URL(q.url, "http://localhost").pathname), (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type":types[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : d); })).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = "http://127.0.0.1:" + srv.address().port, b = await chromium.launch();
  try { for (const width of [395, 1440]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width, height:900 }, locale:"ar", timezoneId:"Asia/Kuwait", serviceWorkers:"block" });
    await ctx.route(u => !u.href.startsWith(base), r => r.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(r.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); sessionStorage.setItem("sri-retry", "1"); });
    for (const x of [{ path:path.join(__dirname, "seed.js") }, seed, { path:path.join(__dirname, "fake.js") }]) await ctx.addInitScript(x);
    const p = await ctx.newPage(), errors = []; p.on("pageerror", e => errors.push(e.message)); await p.clock.install({ time:new Date("2027-01-02T09:00:00+03:00") });
    await p.goto(base + "/index.html"); await p.waitForFunction(() => typeof S === "object" && S.me && typeof go === "function" && S.khatibs.size === 79, null, { timeout:20000 });
    const shot = n => p.screenshot({ path:`${OUT}/${n}-${width}.png` }), wide = async n => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "تمرير أفقي: " + n);
    /* المكافآت: الشهر يناير 2027 والكشف 74 خطبة من 79 سجلًا */
    await p.evaluate(() => { document.getElementById("tg")?.remove(); SR.tab = "sheet"; go("rewards"); }); await p.locator("#sr-sheet .sr-tbl5 tbody tr").first().waitFor();
    assert.match(await p.locator(".sr-month").innerText(), /يناير 2027/); assert.equal(await p.locator("#sr-sheet .sr-tbl5 tbody tr").count(), 74); assert.match(await p.locator("#sr-sheet tfoot").innerText(), /74/); await shot("sheet"); await wide("الكشف");
    /* المطبوع: كل الأسماء، لا أول 30 منها */
    const printed = async (sel, want) => { await p.emulateMedia({ media:"print" }); await p.evaluate(() => document.body.classList.add("print-sheet")); assert.equal(await p.evaluate(s => [...document.querySelectorAll(s)].filter(x => x.getClientRects().length).length, sel), want, "صفوف المطبوع"); assert.equal(await p.locator("#sr-sheet .c170-more:visible").count(), 0); await p.evaluate(() => document.body.classList.remove("print-sheet")); await p.emulateMedia({ media:null }); };
    await printed("#sr-sheet .sr-tbl5 tbody tr", 74);
    if (width === 1440) { await p.evaluate(() => document.body.classList.add("print-sheet")); await p.pdf({ path:`${OUT}/sheet.pdf`, preferCSSPageSize:true, printBackground:true }); await p.evaluate(() => document.body.classList.remove("print-sheet")); }
    /* في الكشف بلا تسجيل: 14، بلا المعلّق وما لم تُلقَ؛ والتذكير لا يطلب ما سُجّل */
    const nr = p.locator(".dc-m"); await nr.waitFor(); assert.equal(await nr.locator("summary .chip").innerText(), "14"); await nr.locator("summary").click(); await nr.scrollIntoViewIfNeeded(); await shot("norec");
    assert.equal(await p.evaluate(() => priorities().filter(x => /سجّل خطب جمعة/.test(x.t)).length), 0); await p.evaluate(() => SR.rows.delete("2027-01-01|k3")); assert.match(await p.evaluate(() => priorities().find(x => /سجّل خطب جمعة/.test(x.t)).t), /1 غير مسجلة/);
    await p.evaluate(() => go("home")); await p.waitForTimeout(300); await p.screenshot({ path:`${OUT}/home-${width}.png`, fullPage:true }); await p.evaluate(() => { SR.loaded = false; go("rewards"); });
    /* تسجيل وصل بعد فتح الصفحة يظهر دون إعادة تحميل */
    await p.evaluate(() => { SR.tab = "grid"; render(); }); const cell = p.locator('.sr-cell[data-src="2027-01-01|k78"]'); await cell.waitFor({ state:"attached" }); const ms = await p.evaluate(() => { const t = performance.now(); vRewards(); return performance.now() - t; }); console.log("رسم الشبكة", Math.round(ms), "م.ث"); await shot("grid"); await wide("الشبكة");
    await p.evaluate(() => { window.__DB.sermon_recs.push(__rec(78, "2027-01-01")); }); await p.clock.fastForward(61000);
    await cell.evaluate(e => e.click()); await p.waitForFunction(() => document.querySelector('.sr-pop [data-sr-audio="pri"]')?.dataset.srAudio && /سُجّل الصوت/.test(document.querySelector('.sr-pop [data-sr-audio="pri"]').textContent), null, { timeout:5000 }); await p.evaluate(() => srPopClose());
    /* كشوف البنوك: البحث لا ينقص المطبوع */
    await p.evaluate(() => { window.print = () => { window.__printed = document.querySelectorAll("#sr-sheet .rh-t tbody tr").length; }; SR.tab = "hist"; render(); }); await p.locator("#rhq").waitFor(); await p.locator("#rhq").fill("خطيب تجريبي 79"); await p.waitForTimeout(200);
    assert.equal(await p.locator("#sr-sheet .rh-t tbody tr").count(), 1); await p.locator("[data-rhprint]").click(); await p.clock.runFor(200); await p.waitForFunction(() => window.__printed); assert.equal(await p.evaluate(() => __printed), 79);
    await printed("#sr-sheet .rh-t tbody tr", 79);
    if (width === 1440) { await p.evaluate(() => document.body.classList.add("print-sheet")); await p.pdf({ path:`${OUT}/banks.pdf`, preferCSSPageSize:true, printBackground:true }); await p.evaluate(() => document.body.classList.remove("print-sheet")); }
    /* التقرير الشهري: 316 تسجيلًا في ديسمبر لا 300، وتغيير الشهر يغيّر الأعداد فوقه */
    await p.evaluate(() => go("report")); const n = p.locator(".ms .wq-tile b").first(); await n.waitFor(); assert.equal(await n.innerText(), "316"); await shot("report"); await wide("التقرير");
    await p.locator("#rp-m").selectOption("2027-01"); await p.waitForFunction(() => document.querySelector(".ms .wq-tile b")?.textContent === "61");
    /* من لم يسجّل: العدد، ثم خطأ القراءة يُقال */
    await p.evaluate(() => go("sermrec")); await p.locator(".rcv").waitFor(); assert.match(await p.locator(".rcv summary").innerText(), /61 من 79/); assert.equal(await p.locator("#sr-month-filter").inputValue(), "2027-01"); await shot("recs");
    await p.evaluate(() => { window.__DB.inflateCount = 5; RCV.at = 0; void recLoad(); }); await p.clock.runFor(5000); await p.getByText("تعذّر تحديث «من لم يسجّل الخطبة»").waitFor(); await shot("recs-err"); await wide("التسجيلات");
    await p.evaluate(() => { window.__DB.inflateCount = 0; }); await p.locator("[data-rcvgo]").click(); await p.locator("[data-rcvgo]").waitFor({ state:"detached" });
    assert.deepEqual(errors, []); await ctx.close(); console.log("✓", width);
  } } finally { await b.close(); srv.close(); } console.log("OK");
})().catch(e => { console.error(e); process.exit(1); });

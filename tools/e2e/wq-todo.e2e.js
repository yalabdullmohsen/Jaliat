// «المطلوب منك الآن» في وثيقة (صورة يوسف 22/12/2026): التجديد الذي صدرت تصاريحه لا يُطلب إصداره، وما وصل حساب المنسق يخرج من القائمة،
// وما صدر تصريحه يخرج كله، وسطر «على كتابنا» يظهر في صف الرد نفسه لا في أول القائمة. بيانات اصطناعية.
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), assert = require("node:assert/strict");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright"), ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const seed = () => { const D = window.__DB, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), dmy = n => day(n).split("-").reverse().join("/");
  const W = (id, no, dir, o) => ({ id, no, dir, dept: "com_m", doc_date: dmy(-2), kind: dir === "out" ? "طلب" : "موافقة", approval: dir === "in", subj: "طلب الموافقة على درس ديني للجالية", body: dir === "in" ? "تمت الموافقة" : "نرجو الموافقة", refs: [], actions: "", synced_at: new Date().toISOString(), ...o });
  D.watheqa_docs = [W("900", "2612-9900", "out", { doc_date: dmy(-1), subj: "طلب حجز مسرح لحفل" }), ...[1, 2, 3].flatMap(i => [W("10" + i, "2612-100" + i, "out"), W("20" + i, `2612-100${i}-02`, "in", { parent: "10" + i, parent_by: "thread" })])];
  const refs = D.refs.find(r => r.id === "docs"); refs.data.list = [{ no: "2607-1000", comm: "جالية أ", start: day(-150), end: day(30), date: day(-150), subj: "موافقة" }, ...[1, 2, 3].map(i => ({ no: "2612-100" + i, comm: i === 3 ? "جالية ب" : "جالية أ", start: day(0), end: day(170), date: day(-2), subj: "موافقة" }))];
  const A = (id, n, doc, comm) => ({ id, dept: "com_m", data: { n, type: "درس ديني", comm, mosque: "m1", lect: "محاضر " + n, time: "بعد صلاة المغرب", days: [n], status: "مجدول", start: day(-10), end: day(100), doc } });
  D.acts = [A("a1", 1, "2607-1000", "جالية أ"), A("a2", 2, "2612-1002", "جالية أ"), A("a3", 3, "2612-1003", "جالية ب")];
  D.permits = [1, 2, 3].map(i => ({ id: "p" + i, no: "JL-" + i, act_id: "a" + i, until: day(170), revoked: false, issued_at: new Date().toISOString(), code: "AAAABBBB", data: { sheikh: "محاضر " + i, mosque: "مسجد", comm: i === 3 ? "جالية ب" : "جالية أ", book: { no: "2612-100" + i }, note: "موافقة 2612-100" + i + " سارية" } }));
  D.rpcFns = { ...(D.rpcFns || {}), portal_live_comms: () => ["جالية أ"] }; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), errs = []; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  for (const w of [390, 1440]) { const ctx = await b.newContext({ bypassCSP:true, viewport: { width: w, height: 900 }, locale: "ar-KW", serviceWorkers: "block" });
    await ctx.route(u => !u.href.startsWith(base) || /vendor\/supabase-js/.test(u.href), rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    for (const x of ["seed.js", null, "fake.js"]) await ctx.addInitScript(x ? { path: path.join(__dirname, x) } : seed); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && typeof wqTodo === "function", null, { timeout: 20000 }); await p.waitForTimeout(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("watheqa"); }); await p.waitForFunction(() => typeof PLV === "object" && PLV.M && S.wq?.length, null, { timeout: 8000 }); await p.waitForTimeout(500);
    if (process.env.DBG) console.log(await p.evaluate(() => JSON.stringify(wqTodo().map(x => [x.w.no, x.k, x.step]))));
    assert.deepEqual(await p.evaluate(() => wqTodo().map(x => [x.w.no, x.k])), [], "ما صدرت تصاريحه لا يبقى في القائمة، أُرسل أو لم يُرسل (يوسف 30/12/2026)");
    const rows = await p.evaluate(() => [...document.querySelectorAll('.wq-i[data-wq]')].map(r => [r.dataset.wq, /على كتابنا/.test(r.textContent)])); assert.ok(rows.length >= 4, "صفوف " + rows.length);
    assert.ok(rows.every(([id, on]) => on === /^20/.test(id)), "سطر الربط في غير صفه: " + JSON.stringify(rows));
    assert.deepEqual(await p.evaluate(() => ["201", "203"].map(id => { const r = document.querySelector(`.wq-i[data-wq="${id}"]`); return [/منجز/.test(r.textContent), /أبلغ المنسق/.test(r.textContent)]; })), [[true, false], [false, true]], "حالة الصف تطابق القائمة");
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/wqtodo-${w}.png` });
    /* v790: موافقة معلّقة على جهة أخرى: لا زر إصدار ولا بند في القائمة، والسبب ظاهر في الكتاب */
    const why = "الموافقة معلّقة على موافقة جهة أخرى، لا يصدر قبل وصولها";
    const H = await p.evaluate(why => { const w = wqById("203"), t = wqParent(w) || w; S.permits = []; const n0 = pWqItems(w).length; PAU.L = [{ id:1, letter_id:t.id, reply_id:"203", letter_no:t.no, act_id:"x", state:"review", reason:why, detail:{} }];
      render(); return { n0, n:pWqItems(w).length, todo:wqTodo().some(x => x.w.id === "203") }; }, why); assert.ok(H.n0 > 0, "بلا حجز يصدر"); assert.deepEqual([H.n, H.todo], [0, false]);
    await p.click('.wq-i[data-wq="203"]'); await p.locator("#drawer #wn.wqpath").waitFor();
    assert.match(await p.locator("#drawer #wn.wqpath").innerText(), new RegExp(why)); assert.equal(await p.locator("#drawer [data-pwball]").count(), 0, "لا زر إصدار");
    if (SHOTS) { await p.locator("#drawer #wn.wqpath").scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/wqheld-${w}.png` }); } await ctx.close(); }
  await b.close(); srv.close(); assert.deepEqual(errs, []); console.log("wq-todo PASS");
})().catch(e => { console.error(e); process.exit(1); });

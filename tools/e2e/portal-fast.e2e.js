// v808: من سبق دخوله تفتح بوابته من نسخة جهازه قبل رد الخادم، ثم يظهر الجديد وحده. والجلسة المنتهية تعود لشاشة الدخول، والانقطاع يُبقي المعروض
// التشغيل: node tools/e2e/portal-fast.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".woff2":"font/woff2" }, errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const T = "c".repeat(48), me = (name, extra = {}) => ({ ok:true, comm:"الهندية", dept:"com_m", me:{ name, role:"منسق", civil:"", phone:"" }, acts:[], team:[], permits:[], sermons:[], requests:[], news:[], approvals:[], ...extra });
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split("?")[0])), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(b); })).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const [mode, cached] of [["new", me("منسق سابق")], ["same", me("منسق سابق")], ["ended", me("منسق سابق")], ["blocked", me("منسق سابق")], ["net", me("منسق سابق")], ["rec", me("مسجل سابق", { rec_only:true, me:{ name:"مسجل سابق", role:"مسجّل" }, rec:{ kind:"any" } })], ["other", me("شخص آخر")]]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:390, height:844 }, serviceWorkers:"block", locale:"ar" }), p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${mode}: ${e.message}`)); let go; const gate = new Promise(r => { go = r; });
    await ctx.route(/supabase\.co/, async rt => { const fn = (/\/rpc\/(\w+)/.exec(rt.request().url()) || [])[1], R = (d, s = 200) => rt.fulfill({ status:s, contentType:"application/json", body:JSON.stringify(d) }).catch(() => {}); if (fn !== "portal_me") return R({ ok:true, list:[], permits:[], pending:[] });
      await gate; if (mode === "ended") return R({ message:"انتهت الجلسة" }, 400); if (mode === "blocked") return R({ message:"الحساب موقوف" }, 400); if (mode === "net") return rt.abort(); return R(mode === "same" ? cached : me("منسق حديث")); });
    await ctx.addInitScript(([t, j, own]) => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.setItem("pc-tg1", "1"); localStorage.setItem("pc-s", t); localStorage.setItem("pc-I", JSON.stringify({ t:own ? t : "z", I:j })); }, [T, cached, mode !== "other"]);
    await p.goto(`${base}/portal.html`); await p.waitForTimeout(1200); const early = await p.evaluate(() => ({ cm:document.querySelector("#cm").textContent, spin:!!document.querySelector("#app>.spin"), tabs:document.querySelectorAll("#tabs button").length }));
    if (["new", "same", "ended", "blocked", "net"].includes(mode)) ok(/منسق سابق/.test(early.cm) && !early.spin && early.tabs > 2, `${mode}: لم تفتح قبل رد الخادم ${JSON.stringify(early)}`); else ok(!/سابق|شخص آخر/.test(early.cm), `${mode}: عرضت بيانات لا تخص صاحب الجلسة ${JSON.stringify(early)}`);
    await p.evaluate(() => { window.__n = 0; const d = drawPage; drawPage = x => { window.__n++; return d(x); }; }).catch(() => {}); go(); await p.waitForTimeout(900);
    const late = await p.evaluate(() => ({ cm:document.querySelector("#cm").textContent, login:!!document.querySelector("#lc"), n:window.__n, t:document.querySelector("#app").innerText, s:localStorage.getItem("pc-s") }));
    if (mode === "new") ok(/منسق حديث/.test(late.cm) && late.n === 1, `new: لم يصل الجديد ${late.cm} ${late.n}`); if (mode === "same") ok(late.n === 0, `same: إعادة رسم بلا جديد ${late.n}`); if (mode === "ended" || mode === "blocked") ok(late.login && !late.s && (mode === "ended" ? /الجلسة/ : /موقوف/).test(late.t), `${mode}: ${JSON.stringify(late).slice(0, 200)}`);
    if (mode === "net") ok(/منسق سابق/.test(late.cm) && !late.login && late.s === T, `net: أُخرج بسبب انقطاع`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL portal-fast\n" + errs.join("\n")); process.exit(1); } console.log("PASS portal-fast");
})().catch(e => { console.error(e); process.exit(1); });

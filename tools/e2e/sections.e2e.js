// v379: كل دور في كل قسم يفتح كل صفحة في قائمته بلا خطأ ولا شاشة فارغة ولا تمرير أفقي، ثم إسناد المهام من المراقبة وترتيب القائمة.
// التشغيل: node tools/e2e/sections.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/sections.e2e.js   |   ROLE=esraa WIDTHS=390
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", WIDTHS = (process.env.WIDTHS || "1440,390").split(",").map(Number);
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const ROLES = { owner_com_m:["u1", "com_m"], owner_daw_w:["u1", "daw_w"], director:["s1", "com_m"], observer_daw_w:["s2", "daw_w"], observer_com_w:["s2", "com_w"], emp_com_w:["s3", "com_w"], emp_daw_w:["s4", "daw_w"], emp_com_m:["u5", "com_m"] };
const addStaff = () => { const D = window.__DB, P = (id, username, name, role, dept) => ({ id, username, name, role, dept, active:true, title:"", can_permit:false, created_at:"2026-01-01T00:00:00Z" });
  D.depts.push({ code:"com_w", name:"قسم الجاليات (نساء)", parent:"ctl_com", ord:22, kinds:["أنشطة ودروس"] }, { code:"daw_w", name:"قسم التعريف بالإسلام - نساء", parent:"ctl_com", ord:24, kinds:["برامج تعريف"] });
  D.profiles.push(P("s1", "dir", "مدير الإدارة", "viewer", "all"), P("s2", "obs", "المراقبة", "viewer", "all"), P("s3", "w1", "موظفة جاليات", "editor", "com_w"), P("s4", "w2", "موظفة تعريف", "editor", "daw_w"));
  for (const d of ["com_w", "daw_w"]) for (const r of ["mosques", "docs", "comms", "coords"]) D.refs.push({ id:d + ":" + r, dept:d, data:{ list:r === "mosques" ? [{ id:"m1" + d, name:"مسجد الاختبار", area:"اليرموك", gov:"العاصمة" }] : [] } });
  D.refs.forEach(r => { r.dept ||= "com_m"; });
  D.settings = (D.settings || []).filter(s => s.key !== "perms").concat({ key:"perms", value:{ task_add:["s2"], task_edit:["s2"] } });
  D.tasks.push({ id:"tw1", no:91, title:"تجهيز معرض التعريف", details:"", assignee:"s4", assigner:"s2", due:"2026-12-20", prio:"متوسطة", status:"جديدة", dept:"daw_w", created_at:"2026-12-14T08:00:00Z" });
  D.rpcFns = Object.assign(D.rpcFns || {}, { my_perms:() => localStorage.getItem("uid") === "s2" ? ["task_add", "task_edit"] : [] });
  const me = D.profiles.find(p => p.id === localStorage.getItem("uid")); if (me) me.view_dept = localStorage.getItem("vd"); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), errs = [], nav = {};
  const open = async (role, w) => { const [uid, vd] = ROLES[role], ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 844 }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(([u, v]) => { localStorage.setItem("uid", u); localStorage.setItem("vd", v); localStorage.setItem("jl-last-seen:" + u, "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); }, [uid, vd]);
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(addStaff); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.cur = "boot"; p.on("pageerror", e => errs.push(`${role}/${w}/${p.cur}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|RangeError/.test(m.text())) errs.push(`${role}/${w}/${p.cur}: ${m.text().slice(0, 200)}`); });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await p.waitForTimeout(900);
    await p.evaluate(() => document.getElementById("tg")?.remove()); return { ctx, p }; };
  const SL = (process.env.SLICE || "0/1").split("/").map(Number);
  for (const role of Object.keys(ROLES).filter((r, i) => (!process.env.ROLE || r.includes(process.env.ROLE)) && i % SL[1] === SL[0] % SL[1])) for (const w of WIDTHS) {
    const { ctx, p } = await open(role, w);
    const keys = await p.evaluate(() => [...document.querySelectorAll("#nav button[data-nav]")].filter(b => no351Shown(b)).map(b => b.dataset.nav)); nav[role] = keys;
    for (const v of new Set(keys)) { if (v === "copilot") continue;   /* يفتح لوحة المساعد لا صفحة */ p.cur = v; const er = await p.evaluate(v => { try { closeDrawer?.(); } catch (_) { /* لا درج */ } try { go(v); return null; } catch (e) { return String(e.message || e); } }, v); if (er) errs.push(`${role}/${w}/${v}: ${er}`);
      await p.waitForTimeout(220); const st = await p.evaluate(() => ({ v:S.view, txt:(document.getElementById("view")?.innerText || "").trim().length, over:document.documentElement.scrollWidth - innerWidth }));
      if (v === "mosques" && role.includes("com_w") && !await p.evaluate(() => document.getElementById("view").innerText.includes("مسجد الاختبار"))) errs.push(`${role}/${w}: صفحة المساجد لا تعرض مساجد القسم`);
      /* v742: ترويسة الورقة وخيارات الجمعة تتبع القسم المفتوح */
      if (["weekly", "halls"].includes(v)) { const t = await p.evaluate(() => document.querySelector("#view .sr-h")?.textContent || ""), daw = role.includes("daw_w"); if (t && t.includes("التعريف بالإسلام") !== daw) errs.push(`${role}/${w}/${v}: ترويسة قسم آخر: ${t.slice(0, 90)}`); }
      if (!role.includes("com_m") && role !== "director" && ["rbuild", "sla", "mosques"].includes(v) && await p.evaluate(() => /خطب الجمعة|خطبة جمعة|تصحيح خطبة/.test(document.getElementById("view").textContent))) errs.push(`${role}/${w}/${v}: خيار الجمعة في قسم لا يخصه`);
      if (!st.txt) errs.push(`${role}/${w}/${v}: الشاشة فارغة`); if (st.v !== v) errs.push(`${role}/${w}/${v}: زر ظاهر يفتح صفحة أخرى (${st.v})`); if (st.over > 2) errs.push(`${role}/${w}/${v}: تمرير أفقي ${st.over} ${await p.evaluate(() => [...document.querySelectorAll("body *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -2 || r.right > innerWidth + 2) && getComputedStyle(e).position !== "fixed"; }).slice(0, 3).map(e => e.tagName + "." + e.className + "#" + e.id).join(" | "))}`);
      if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `${role}-${v}-${w}.png`) }); }
    await ctx.close(); }
  /* المراقبة تسند مهمة لموظفة القسم المفتوح فقط، ولا تكتب في غيرها */
  if (!process.env.ROLE && SL[0] < 2) {
    const { ctx, p } = await open("observer_daw_w", 390); p.cur = "assign"; await p.evaluate(() => go("tasks")); await p.waitForTimeout(400);
    await p.click(".toolbar [data-tknew]"); const who = await p.$$eval("#tk-who option", o => o.map(x => x.value)); if (!who.includes("s4") || who.includes("s3") || who.includes("u5") || who.includes("s1")) errs.push("assign: قائمة المكلّفين غير محصورة في القسم: " + who);
    await p.fill("#tk-title", "مهمة من المراقبة"); await p.selectOption("#tk-who", "s4"); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, "x-assign.png") }); await p.click("[data-tksave]"); await p.waitForTimeout(400);
    if (!await p.evaluate(() => __DB.tasks.some(t => t.title === "مهمة من المراقبة" && t.assignee === "s4"))) errs.push("assign: لم تُحفظ المهمة"); if (await p.evaluate(() => S.canWrite || !!S.admin)) errs.push("assign: المراقبة صارت تكتب"); await ctx.close();
    const d = await open("director", 1440); d.p.cur = "director"; await d.p.evaluate(() => go("tasks")); await d.p.waitForTimeout(300); if (await d.p.$("[data-tknew]")) errs.push("director: زر إسناد ظاهر لصفة الاطلاع"); await d.ctx.close();
    /* ترتيب القائمة: تقديم، نجمة، سحب، حفظ، إعادة تحميل، رجوع للأصل */
    const n = await open("emp_com_m", 1440), q = n.p; q.cur = "navord"; const order = () => q.evaluate(() => [...document.querySelectorAll("#nav .ng339-b > button")].filter(x => no351Shown(x)).map(x => x.dataset.nav));
    const before = await order(); await q.click("[data-navord]"); await q.waitForTimeout(250); if (SHOTS) await q.screenshot({ path:path.join(SHOTS, "x-navord.png") });
    await q.click(`[data-nok="${before[2]}"] [data-nomv="-1"]`); await q.click(`[data-nosec="acts"] [data-nok="cal"] [data-nostar]`);
    await q.locator(`[data-nok="${before[0]}"]`).scrollIntoViewIfNeeded(); const h = await q.locator(`[data-nok="${before[0]}"] [data-nodrag]`).boundingBox(), t = await q.locator(`[data-nok="${before[3]}"]`).boundingBox(); await q.mouse.move(h.x + 10, h.y + 10); await q.mouse.down(); await q.mouse.move(h.x + 10, t.y + t.height + 4, { steps:6 }); await q.mouse.up();
    await q.click("[data-nosave]"); await q.waitForTimeout(400); const after = await order(), want = [before[2], before[1], before[3], before[0], ...before.slice(4), "cal"];
    if (JSON.stringify(after) !== JSON.stringify(want)) errs.push(`navord: ${after} بدل ${want}`); if (SHOTS) await q.screenshot({ path:path.join(SHOTS, "x-navord-after.png") });
    await q.evaluate(() => go("acts")); await q.waitForTimeout(300); if (JSON.stringify(await order()) !== JSON.stringify(want)) errs.push("navord: تغيّر بعد التنقل");
    await q.reload(); await q.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng339-b > button")); await q.evaluate(() => document.getElementById("tg")?.remove());
    await q.click("[data-navord]"); await q.click("[data-noreset]"); await q.waitForTimeout(400); if (JSON.stringify(await order()) !== JSON.stringify(before)) errs.push("navord: لم يعد الأصلي: " + await order()); await n.ctx.close(); }
  await b.close(); srv.close(); if (process.env.LIST) console.log(JSON.stringify(nav, null, 1));
  if (errs.length) { console.error("FAIL sections\n" + [...new Set(errs)].slice(0, 60).join("\n")); process.exit(1); }
  console.log(`PASS sections: ${Object.keys(nav).length} أدوار على ${WIDTHS.join(" و")}، وإسناد المهام وترتيب القائمة`);
})().catch(e => { console.error(e); process.exit(1); });

// v753 (طلب يوسف 27/12/2026): من لم يفعّل الإشعارات يرى عند دخوله نافذة «تمت الموافقة وصدر التصريح» بما صدر له ولم يره بعد.
// لا تعود بعد إغلاقها ولو من جهاز آخر (السجل في الخادم)، ولا تظهر للخطيب، ولا لتصريح قديم، ولا فوق نافذة أخرى. أسماء وهمية.
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" }, D = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const P = (n, issued) => ({ id:`10000000-0000-0000-0000-00000000000${n}`, no:`JL-TEST-00${n}`, code:"c" + n, act:"a" + n, kind:"درس ديني", place:`مسجد تجريبي ${n}`, sheikh:`محاضر تجريبي ${n}`, issued:D(issued), until:D(120), status:"ساري", days:[1], time:"بعد صلاة العشاء" });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "portal.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(process.env.CHROMIUM_EXEC ? { executablePath:process.env.CHROMIUM_EXEC } : {});
  const open = async (o) => { const ctx = await b.newContext({ viewport:{ width:o.w || 390, height:844 }, deviceScaleFactor:o.w ? 1 : 2, serviceWorkers:"block" });
    await ctx.addInitScript(l => { localStorage.setItem("pc-tg1", "1"); localStorage.setItem("pc-tg2", "1"); if (l) localStorage.setItem("pc-lang", l); }, o.lang || "");
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/, async rt => { const fn = (/\/rpc\/([\w]+)/.exec(rt.request().url()) || [])[1]; let body = {};
      if (fn === "portal_me") body = { ok:true, comm:"جالية تجريبية", dept:"com_m", me:{ name:"حساب تجريبي", role:o.role || "منسق" }, mosques:[], acts:[], approvals:[], permits:[], requests:[], team:[], news:[], circulars:[], accounts:[] };
      else if (fn === "portal_me_permits") body = { ok:true, permits:o.permits };
      else if (fn === "portal_me_permit_seen") { const a = rt.request().postDataJSON(); (o.calls ||= []).push(a.p_ids); for (const i of a.p_ids) o.seen.add(i); body = { ok:true, seen:[...o.seen] }; }
      else if (fn && /comms|sermons|reclinks|awards|recreqs|_inbox|calendar|alerts/.test(fn)) body = []; else if (fn) body = { ok:true };
      await rt.fulfill({ status:200, contentType:"application/json", body:JSON.stringify(body) }); });
    const p = await ctx.newPage(); p.on("pageerror", x => errs.push(x.message)); await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await p.waitForSelector(".ph-todo, .card", { timeout:15000 }); await p.waitForTimeout(900); return { p, ctx }; };
  const L = [P(1, 0), P(2, -10), P(3, -45)], seen = new Set();
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
  let o = { permits:L, seen }, s = await open(o), t = await s.p.locator("#sh").innerText().catch(() => "");
  ok(/تمت الموافقة وصدر التصريح/.test(t) && /JL-TEST-001/.test(t) && /JL-TEST-002/.test(t), "النافذة لا تظهر عند الدخول: " + t); ok(!/JL-TEST-003/.test(t), "تصريح قديم في النافذة"); ok(!seen.size, "سُجلت الرؤية قبل الإغلاق");
  if (SHOTS) await s.p.screenshot({ path:SHOTS + "/news-390.png" });
  await s.p.click("#sh .sh-x"); await s.p.waitForTimeout(300); ok(seen.size === 2 && !await s.p.locator("#sh").count(), "الإغلاق لم يسجل الرؤية"); await s.p.evaluate(() => draw()); await s.p.waitForTimeout(200); ok(!await s.p.locator("#sh").count(), "عادت بعد الإغلاق"); await s.ctx.close();
  s = await open({ permits:L, seen }); ok(!await s.p.locator("#ph-nw").count(), "عادت على جهاز آخر"); await s.ctx.close();
  /* النائب بحسابه، والزر يفتح صفحة التصاريح */
  const dep = new Set(); s = await open({ permits:[...L, P(4, -1), P(5, -1), P(6, -1), P(7, -1)], seen:dep, role:"نائب", w:1280 }); ok(/وتصاريح أخرى: 3/.test(await s.p.locator("#sh").innerText()), "النائب: العدد الباقي"); if (SHOTS) await s.p.screenshot({ path:SHOTS + "/news-1280.png" });
  await s.p.click('#sh [data-rt="permits"]'); await s.p.waitForTimeout(500); ok(await s.p.evaluate(() => tab) === "permits" && !await s.p.locator("#sh").count() && dep.size === 6, "زر عرض التصاريح"); await s.ctx.close();
  /* v755: تصريحان لنشاط واحد بموعدين: بطاقتان، لكل موعده */
  s = await open({ permits:[P(1, -9), { ...P(2, -9), act:"a1", own:true, time:"بعد صلاة العصر" }], seen:new Set(["10000000-0000-0000-0000-000000000001", "10000000-0000-0000-0000-000000000002"]) }); await s.p.evaluate(() => { tab = "permits"; draw(); }); await s.p.waitForTimeout(400);
  t = await s.p.locator("#app").innerText(); ok(/بعد صلاة العشاء/.test(t) && /بعد صلاة العصر/.test(t), "موعد التصريح الثاني لا يظهر"); await s.ctx.close();
  s = await open({ permits:L, seen:new Set(), role:"شيخ" }); ok(!await s.p.locator("#ph-nw").count(), "ظهرت للخطيب"); await s.ctx.close();
  o = { permits:[], seen:new Set() }; s = await open(o); ok(!await s.p.locator("#sh").count(), "نافذة فارغة");
  /* يصدر تصريح والبوابة مفتوحة: يظهر بوصول الإشعار بلا إعادة تحميل */
  o.permits = [P(8, 0)]; await s.p.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data:{ type:"fresh" } }))); await s.p.waitForSelector("#ph-nw", { timeout:4000 }).catch(() => errs.push("لا يظهر فور صدوره")); ok(/JL-TEST-008/.test(await s.p.locator("#sh").innerText().catch(() => "")) && /كيف تتابع/.test(await s.p.locator("#sh").innerText().catch(() => "")), "خطوات المتابعة");
  /* يصل ثانٍ والنافذة مفتوحة: لا يُسجَّل مرئيًا بإغلاقها، ويظهر بعدها */
  o.permits = [P(8, 0), P(9, 0)]; await s.p.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data:{ type:"fresh" } }))); await s.p.waitForTimeout(400); await s.p.click("#sh .sh-x"); await s.p.waitForTimeout(300);
  ok(o.seen.size === 1, "سُجل مرئيًا ما لم يُعرض: " + o.seen.size); await s.p.waitForSelector("#ph-nw", { timeout:6000 }).catch(() => errs.push("الثاني لم يظهر بعد الإغلاق")); ok(/JL-TEST-009/.test(await s.p.locator("#sh").innerText().catch(() => "")), "الثاني ناقص"); await s.ctx.close();
  s = await open({ permits:L, seen:new Set(), lang:"en" }); ok(/Approved, permit issued/.test(await s.p.locator("#sh").innerText()) && /View permits/.test(await s.p.locator("#sh").innerText()), "الترجمة"); await s.ctx.close();
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL portal-permit-news\n" + errs.join("\n")); process.exit(1); } console.log("PASS portal-permit-news");
})().catch(e => { console.error(e); process.exit(1); });

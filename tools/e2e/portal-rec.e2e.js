// v380: تسجيل الخطبة من البوابة بميكروفون وهمي: دون اتصال ثم إرسال تلقائي، وإعادة إرسال ما رُفض سابقًا لقصر مدته، وتنبيه انقطاع الميكروفون.
// التشغيل: node tools/e2e/portal-rec.e2e.js   |   SHOTS=/tmp/rec node tools/e2e/portal-rec.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || ""; if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png" };
const ME = { ok:true, comm:"الهندية", dept:"com_m", me:{ id:"a1", name:"خطيب تجريبي", role:"شيخ", civil:"", phone:"" }, mosques:[{ name:"مسجد الاختبار" }], acts:[], team:[], permits:[], sermons:[], requests:[], news:[] };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "portal.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, fail = [], sent = [], ups = []; let full = false, ended = false;
  const b = await chromium.launch({ ...(process.env.CHROMIUM_EXEC ? {executablePath:process.env.CHROMIUM_EXEC} : {}), args:["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const ctx = await b.newContext({ viewport:{ width:390, height:844 }, permissions:["microphone"], locale:"ar", serviceWorkers:"block" }), p = await ctx.newPage();
  p.on("pageerror", e => fail.push("JS: " + e.message)); const says = []; p.on("dialog", d => { fail.push("نافذة متصفح: " + d.message()); d.accept(); }); await p.exposeFunction("__say", t => { says.push(t); }); await p.addInitScript(() => addEventListener("DOMContentLoaded", () => new MutationObserver(() => { const t = document.getElementById("say-l")?.textContent; if (t && t !== window.__last) { window.__last = t; window.__say(t); } }).observe(document.body, { childList:true, subtree:true, characterData:true })));
  await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/, async rt => { const q = rt.request(), u = q.url(), fn = (/\/rpc\/(\w+)/.exec(u) || [])[1]; let body = {};
    if (q.method() === "PUT") { if (full) return rt.fulfill({ status:413, headers:{ "access-control-allow-origin":"*" }, body:"{}" }); ups.push((q.postDataBuffer() || []).length); } else if (/portal-upload/.test(u) && ended) body = { ok:false, msg:"انتهت الجلسة، سجّل الدخول من جديد" }; else if (/portal-upload/.test(u)) body = { ok:true, path:"portal/a1/x.webm", url:"https://nybuospfwbbtejvjivhd.supabase.co/put" };
    else if (fn === "portal_me") body = ME; else if (fn === "portal_me_sermon") { sent.push(JSON.parse(q.postData()).p); body = { ok:true }; }
    else if (fn === "portal_sermon_window") body = { ok:true, open:true, now:new Date().toISOString(), opens:new Date(Date.now() - 6e4).toISOString(), closes:new Date(Date.now() + 36e5).toISOString(), fri:"2026-12-15", done:[] };
    else if (fn === "portal_sermon_start") body = { ok:true, ticket:"t1", now:new Date().toISOString(), closes:new Date(Date.now() + 36e5).toISOString() }; else if (fn) body = [];
    await rt.fulfill({ status:200, contentType:"application/json", headers:{ "access-control-allow-origin":"*" }, body:JSON.stringify(body) }); });
  await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await p.waitForTimeout(2000);
  const show = async () => { await p.evaluate(() => { document.getElementById("tg")?.remove(); tab = "msg"; sub.msg = "serm"; SMODE = "sermon"; draw(); }); await p.waitForTimeout(300); };
  await show();
  /* 1) مرفوض سابقًا لقصر المدة: يُعاد إرساله تلقائيًا ويختفي */
  await p.evaluate(async () => { await QD.put({ id:"old1", who:qWho(), buf:new Uint8Array(9000).buffer, size:9000, type:"audio/mp4", secs:70, started:new Date(Date.now() - 36e5).toISOString(), kind:"sermon", mosque:"مسجد الاختبار", khatib:"خطيب", lang:"", net:false, bad:"التسجيل لا يطابق مدته، سجّل مباشرة من البوابة" });
    await QD.put({ id:"old2", who:qWho(), buf:new Uint8Array(10).buffer, size:10, type:"audio/mp4", secs:9, started:new Date().toISOString(), kind:"sermon", mosque:"مسجد الاختبار", khatib:"خطيب", bad:"تعذّر الإرسال" }); await syncQ(); }); await p.waitForTimeout(500);
  if (sent.length !== 1 || sent[0].secs !== 70) fail.push("المرفوض سابقًا لم يُعَد إرساله مرة واحدة: " + JSON.stringify(sent)); await show();
  if (!await p.locator(".rep-a [data-qsync]").count()) fail.push("لا زر إعادة محاولة لما تعذّر إرساله"); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, "queue.png") });
  await p.evaluate(async () => { await QD.del("old2"); await qLoad(); }); await show();
  /* 2) تسجيل دون اتصال لثوانٍ ثم عودة الإنترنت */
  const fill = async () => { for (const [id, v] of [["sm", "مسجد الاختبار"], ["sk", "خطيب تجريبي"]]) if (await p.locator("#" + id).count() && await p.locator("#" + id).isEditable()) await p.fill("#" + id, v); };
  /* 2أ) الميكروفون ممنوع: السبب والخطوات في مكانها، ولا يُحجز وقت، ثم السماح يزيلها */
  await fill(); await p.evaluate(() => { const md = navigator.mediaDevices; window.__gum = md.getUserMedia.bind(md); md.getUserMedia = async () => { throw new DOMException("x", "NotAllowedError"); }; recToggle(); }); await p.waitForTimeout(700);
  if (await p.locator("#mic-h li").count() < 2 || !await p.locator("[data-mictry]").isVisible() || await p.evaluate(() => !!REC || RECBUSY)) fail.push("رفض الميكروفون بلا خطوات حل"); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, "mic.png") });
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = window.__gum; }); await p.click("[data-mictry]"); await p.waitForTimeout(700); if (await p.locator("#mic-h li").count()) fail.push("بقيت خطوات الميكروفون بعد السماح"); await show();
  await fill(); await ctx.setOffline(true); await p.evaluate(() => recToggle()); await p.waitForTimeout(6500);
  if (!await p.locator("#rec-ov").isVisible().catch(() => false)) fail.push("شاشة التسجيل لم تُفتح: " + says.join(" | "));
  if (await p.locator("#ov-w").isVisible()) fail.push("تنبيه الميكروفون ظهر والصوت سليم"); await p.evaluate(() => recWarn(true)); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, "warn.png") }); await p.evaluate(() => recWarn(false));
  await p.evaluate(() => recToggle()); await p.waitForTimeout(1200); const n0 = sent.length; await ctx.setOffline(false); await p.evaluate(() => syncQ()); await p.waitForTimeout(1500);
  const last = sent[sent.length - 1] || {}; if (sent.length !== n0 + 1 || last.offline !== "1" || !(last.secs >= 5 && last.secs <= 8) || !(ups[ups.length - 1] > 3000)) fail.push("تسجيل دون اتصال لم يصل سليمًا: " + JSON.stringify([last, ups]));
  if (says.some(x => /توقف الميكروفون/.test(x))) fail.push("رسالة انقطاع خاطئة لتسجيل سليم");
  /* 3) انقطاع الصوت: ملف صغير مقابل عدّاد طويل ⇒ المدة الحقيقية تُرسل مع مدة العدّاد */
  await show(); await fill(); await p.evaluate(() => recToggle()); await p.waitForTimeout(2300); await p.evaluate(() => { REC.mr.pause(); clearInterval(REC.tm); REC.secs = 120; }); await p.evaluate(() => recToggle()); await p.waitForTimeout(5000);
  const rc = await p.evaluate(() => REC && ({ secs:REC.secs, wall:REC.wall, path:REC.path })); if (!rc || rc.wall !== 120 || !(rc.secs >= 1 && rc.secs <= 5) || !rc.path) fail.push("المدة الحقيقية لم تُحسب: " + JSON.stringify(rc)); if (!says.some(x => /توقف الميكروفون/.test(x))) fail.push("لم يُنبَّه الخطيب لانقطاع الميكروفون");
  /* 4) التخزين رفض الملف والخطيب متصل: يبقى التسجيل على الجوال مع زر الإعادة، ويصل بعد زوال السبب */
  { full = true; const k0 = sent.length; await p.evaluate(() => { REC = null; }); await show(); await fill(); await p.evaluate(() => recToggle()); await p.waitForTimeout(5600); await p.evaluate(() => recToggle());
    await p.waitForFunction(() => QL.some(x => x.bad), null, { timeout:8000 }).catch(() => fail.push("ضاع التسجيل حين رفضه التخزين"));
    await p.waitForSelector(".rep-a [data-qsync]", { timeout:4000 }).catch(() => { /* يُبلَّغ في السطر التالي */ });
    if (!await p.locator(".rep-a [data-qsync]").count()) fail.push("لا زر إعادة لتسجيل رفضه التخزين"); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, "full.png") });
    full = false; await p.locator(".rep-a [data-qsync]").first().click({ timeout:3000 }).catch(() => {}); await p.waitForFunction(() => !QL.length, null, { timeout:8000 }).catch(() => {}); if (sent.length !== k0 + 1) fail.push("لم يصل التسجيل بعد زوال رفض التخزين"); await show();
    await fill(); await p.evaluate(() => recToggle()); await p.waitForTimeout(2300); await p.evaluate(() => recToggle()); await p.waitForTimeout(1500); }
  /* النسخة المحلية لا تضيف رفعًا أو إرسالًا، وبعد تبديل الجلسة لا يظهر زرها. */
  const [orig, d0, u0] = [await p.evaluate(()=>REC_COPY?.blob?.size||0),sent.length,ups.length];
  if (orig > 0) {
    const [d] = await Promise.all([p.waitForEvent("download"),p.locator('[data-rec-copy="file"]').click()]);
    if (fs.statSync(await d.path()).size !== orig || !d.suggestedFilename().startsWith("injaz-")) fail.push("نسخة الصوت ليست التسجيل الأصلي");
  } else fail.push("لا نسخة شخصية بعد التسجيل");
  const fixture = fs.readFileSync(path.join(__dirname,"synthetic-voice.m4a")).toString("base64");
  await p.evaluate(data => {
    REC_COPY.blob=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:"audio/mp4"});
    Object.defineProperty(navigator,"canShare",{configurable:true,value:()=>true});
    Object.defineProperty(navigator,"share",{configurable:true,value:async (d)=>{window.__shared=d.files.map(f=>[f.name,f.type,f.size]);}});
    recRefreshPanel();
  }, fixture);
  if(SHOTS) await p.locator(".rec-copy").screenshot({path:path.join(SHOTS,"save.png")});
  await p.locator('[data-rec-copy="prepare"]').click();
  await p.locator('[data-rec-copy="album"]').click();
  if(!await p.evaluate(()=>window.__shared?.[0]?.[1]==="video/mp4"&&window.__shared[0][2]>0))fail.push("لم تُشارك نسخة الفيديو المحلية");
  if(sent.length!==d0||ups.length!==u0)fail.push("حفظ النسخة أرسل بيانات إلى الخادم");
  if(await p.locator('[data-form="serm"] input[type="file"]').count())fail.push("النموذج يقبل ملفات من الجهاز");
  await p.evaluate(()=>{REC=null; logout(true);});
  if(await p.locator("[data-rec-copy]").count())fail.push("بقيت النسخة بعد الخروج");
  /* 5) انتهت الجلسة عند الرفع: يُحفظ التسجيل ولا يُحذف */
  { ended = true; await p.goto(`${base}/portal.html?z#s=22222222-2222-2222-2222-222222222222`); await p.waitForTimeout(2000); await show(); await fill(); await p.evaluate(() => recToggle()); await p.waitForTimeout(5600); await p.evaluate(() => recToggle()); await p.waitForFunction(() => !S_, null, { timeout:8000 }).catch(() => fail.push("الجلسة المنتهية لم تُخرج صاحبها"));
    if (!await p.evaluate(async () => (await QD.all()).some(x => x.kind === "sermon" && x.size > 1000))) fail.push("ضاع التسجيل بانتهاء الجلسة عند الرفع"); }
  await b.close(); srv.close(); if (fail.length) { console.error("FAIL portal-rec\n" + fail.join("\n")); process.exit(1); } console.log("PASS portal-rec: إعادة الإرسال، والتسجيل دون اتصال، وتنبيه انقطاع الميكروفون");
})().catch(e => { console.error(e); process.exit(1); });

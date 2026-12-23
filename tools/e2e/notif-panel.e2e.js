// v653: لوحة الإشعارات: بطاقة الطلب المسند كاملة العرض، والأعداد متطابقة، والمتشابه مجمّع، والمقروء مطوي
// التشغيل: SHOTS=/tmp/x node tools/e2e/notif-panel.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const setup = () => { const at = h => new Date(Date.now() - h * 36e5).toISOString(), U = "aaaaaaab-aaaa-4aaa-aaaa-aaaaaaaaaaa"; let i = 100;
  S.reqs = [1, 2].map(k => ({ id:U + k, no:k + 50, status:"قيد المراجعة", dept:"com_m", created_at:at(40), data:{ kind:"استفسار", comm:"الاختبارية - منسق أول", owner:{ id:S.me.id, at:at(k) } } })); S.reqLoadedScope = reqAccountScope(); S.reqLoadedAt = Date.now();
  localStorage.setItem("jl-req-assignment-seen:" + reqAccountScope(), JSON.stringify([rq340NoticeKey(S.reqs[0])]));
  const N = (kind, tier, title, body, link, h, read) => ({ id:++i, kind, tier, title, body, link, created_at:at(h), read_at:read ? at(1) : null }), why = "على النشاط ملاحظة تحذير تحتاج قرارًا: تأكد من حالة الجالية";
  S.ntfCount = 0; S.ntf = [ N("permit_missing", "action", "موافقة تحتاج مراجعتك قبل التصريح: 2612-9001", ["محاضر أول", "محاضر ثان", "محاضر ثالث"].map(x => `${x} · مسجد التجربة، السالمية، محافظة حولي · ${why}`).join("\n"), "#wq:1", 0.1),
    N("request_waiting", "urgent", "2 طلب وارد", "أكثر من يومين بدون إجراء", "#inbox", 26, true), N("request_waiting", "urgent", "1 طلب وارد", "أكثر من يومين بدون إجراء", "#inbox", 50, true),
    ...[1, 2, 3, 4, 5].map(k => N("wq_new", "action", `كتاب جديد في وثيقة (2612-900${k})`, "طلب تجديد درس ديني", "#wq:9" + k, k)), N("doc_expiring", "action", "الموافقة 2606-9002 تنتهي بعد 14 يوم", "الاختبارية، منسق أول، 3 نشاط مرتبط بها، جدّد قبل الانتهاء", "#doc:2606-9002", 8),
    N("act_changed", "info", "إنجاز", "الاختبارية، محاضر أول", "#act:R1", 3), N("health", "action", "تنبيه صحة النظام: المهام المجدولة", "فشل المهمة (1 مرة)", "#health", 50, true) ]; bellRefresh(); $("#bell-pop")?.remove(); S.ncF = "all"; bellOpen(); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const [w, dark] of [[395, 0], [395, 1], [1280, 0]]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", colorScheme:dark ? "dark" : "light" });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof bellOpen === "function" && typeof S === "object" && S.me && typeof ntMerge === "function", null, { timeout:20000 }); await p.waitForTimeout(1500);
    await p.evaluate(d => { document.getElementById("tg")?.remove(); if (d) document.documentElement.dataset.theme = "dark"; }, dark); await p.evaluate(setup); await p.waitForTimeout(400);
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `np-${n}-${w}${dark ? "-dark" : ""}.png`) }); await shot("all");
    const r = await p.evaluate(() => { const q = s => [...document.querySelectorAll("#bell-pop " + s)], t = e => e.innerText.replace(/\s+/g, " ").trim(), as = q("[data-jl-assigned-notice] .nt-b"), pw = document.querySelector("#bell-pop").clientWidth;
      return { asw:Math.min(...as.map(e => e.clientWidth)) / pw, badge:t(q(".nt-n")[0]), chips:q(".nt-f button").map(t), secs:q(".nt-body>.nt-h").map(t), titles:q(".nt-body>.nt-l>*>.nt-b .nt-t, .nt-body>.nt-l>.nt-grp>summary .nt-t").map(t), d:q(".nt-body>.nt-l .nt-d").map(t), read:t(q(".nt-read>summary")[0]), open:q(".nt-read")[0].open, over:q(".nt-body")[0].scrollWidth - q(".nt-body")[0].clientWidth }; });
    ok(r.asw > .6, `${w}: بطاقة الطلب المسند مضغوطة ${r.asw}`); ok(r.badge === "8" && r.chips[1] === "عاجل" && r.chips[2] === "يحتاج إجراء 8", `${w}: الأعداد ${r.badge} ${r.chips}`);
    ok(r.secs.includes("يحتاج إجراء 7") && !r.secs.some(x => /^عاجل/.test(x)), `${w}: الأقسام ${r.secs}`); ok(r.titles.includes("كتب جديدة في وثيقة 5"), `${w}: التجميع ${r.titles.join(" | ")}`);
    ok(r.titles.includes("الموافقة 2606-9002 تنتهي بعد 14 يومًا") && r.d.some(x => /3 أنشطة مرتبطة بها/.test(x)) && r.d.some(x => /^3 دروس: تأكد من حالة الجالية\. محاضر أول، محاضر ثان/.test(x)), `${w}: الصياغة ${r.titles.join(" | ")} || ${r.d.join(" | ")}`);
    ok(/^اطّلعت عليها 3$/.test(r.read) && !r.open && r.over <= 0, `${w}: المقروء ${r.read} ${r.open} ${r.over}`);
    await p.click("#bell-pop .nt-grp>summary"); await p.evaluate(() => { document.querySelector("#bell-pop .nt-read").open = true; }); await p.waitForTimeout(200); await shot("open"); await p.evaluate(() => { const e = document.querySelector("#bell-pop .nt-body"); e.scrollTop = e.scrollHeight; }); await shot("end");
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL notif-panel\n" + errs.join("\n")); process.exit(1); } console.log("PASS notif-panel");
})().catch(e => { console.error(e.message, errs); process.exit(1); });

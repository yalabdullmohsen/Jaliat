// البحث العام والقائمة والرئيسية بلوحة المفاتيح وقارئ الشاشة. SHOTS=<مجلد> للصور. التشغيل: node tools/e2e/search-ui.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1440]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 844 }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    for (const f of ["seed.js", "fake.js", "rich.js"]) await ctx.addInitScript({ path:path.join(__dirname, f) });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); p.on("console", m => { if (/before initialization/.test(m.text())) errs.push(`${w}: خطأ صامت عند الفتح: ${m.text()}`); });
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `${n}-${w}.png`) }), at = f => p.evaluate(f), until = (f, m) => p.waitForFunction(f, null, { timeout:6000 }).catch(() => errs.push(`${w}: ${m}`));
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector(".hf-t") && document.querySelector("#nav .ng339-b [data-nav]") && S.reqs?.length, null, { timeout:25000 }); await p.waitForTimeout(900);
    /* البحث: الإبراز مع اختلاف الهمزة، والاسم بمسافاته */
    await at(() => { document.querySelector("#finder").focus(); openPal(); }); await p.fill("#pal-q", "احمد"); await until(() => document.querySelectorAll("#pal-l .t mark").length, "الإبراز غائب عن العناوين");
    ok(await at(() => [...document.querySelectorAll("#pal-l .t")].filter(t => /أحمد|احمد/.test(t.textContent)).every(t => t.querySelector("mark"))), `${w}: عنوان فيه الكلمة بلا إبراز`);
    ok(await at(() => { const t = [...document.querySelectorAll("#pal-l .pal-i")].filter(x => /^محاضر/.test(x.querySelector(".s")?.textContent || "")).map(x => x.querySelector(".t").textContent); return t.includes("أحمد عبدالله التجريبي") && !t.some(x => /احمدعبدالله/.test(x)); }), `${w}: اسم المحاضر ملتصق`);
    ok(await at(() => /^#\d+$/.test(document.querySelector("#pal-l .pid")?.textContent || "")), `${w}: رقم النشاط غير منفصل`); await shot("search");
    /* لوحة المفاتيح: الخيار المختار معلن، والتركيز يعود إلى مكانه بعد البحث والنافذة والتبويب */
    await p.keyboard.press("ArrowDown"); ok(await at(() => { const q = document.querySelector("#pal-q"), o = document.getElementById(q.getAttribute("aria-activedescendant")); return q.getAttribute("role") === "combobox" && !!q.getAttribute("aria-label") && o?.getAttribute("aria-selected") === "true" && o.dataset.pi === "1"; }), `${w}: النتيجة المختارة غير معلنة لقارئ الشاشة`);
    await p.keyboard.press("Escape"); ok(await at(() => document.activeElement?.id) === "finder", `${w}: التركيز ضاع بعد إغلاق البحث`);
    await at(() => { const f = document.querySelector("#finder"); f.focus(); openDrawer("تجربة", "<p>نص</p>", '<button type="button" class="btn" data-close>إغلاق</button>'); document.querySelector("#drawer .drawer-f .btn").focus(); closeDrawer(); }); ok(await at(() => document.activeElement?.id) === "finder", `${w}: التركيز ضاع بعد إغلاق النافذة`);
    await at(() => { const f = document.querySelector("#finder"); f.focus(); openDrawer("تجربة", '<input id="tst">', ""); document.querySelector("#bell").focus(); closeDrawer(); }); ok(await at(() => document.activeElement?.id) === "bell", `${w}: التركيز سُحب من مكان انتقل إليه الموظف`);
    await at(() => { go("tasks"); document.querySelector("#view .vg-bar [aria-selected=true]").focus(); }); await p.keyboard.press("ArrowLeft"); await until(() => S.view === "questions" && document.activeElement?.dataset.vgtab === "questions", "السهم لا ينقل بين التبويبات");
    await at(() => render()); await until(() => document.activeElement?.dataset.vgtab === "questions", "التركيز ضاع من التبويب بعد إعادة الرسم");
    await p.keyboard.press("ArrowRight"); await until(() => S.view === "tasks" && document.activeElement?.dataset.vgtab === "tasks", "السهم لا يعود إلى التبويب السابق");
    ok(await at(() => document.querySelectorAll("main").length === 1 && document.querySelector("#title").getAttribute("aria-level") === "1" && !document.querySelector("#nav div[aria-expanded]")), `${w}: معالم الصفحة ناقصة`);
    /* القائمة: ترتيب Tab كما تراه العين، ولا نقل للأزرار عند إعادة الرسم */
    const nv = await at(async () => { const L = [...document.querySelectorAll("#nav > .ng")].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect().top); let n = 0; const o = new MutationObserver(m => { n += m.filter(x => [...x.addedNodes].some(y => y.matches?.("button,.ng"))).length; }); o.observe(document.querySelector("#nav"), { childList:true, subtree:true }); render(); await new Promise(r => setTimeout(r, 300)); o.disconnect(); return { sorted:L.every((y, i) => !i || y >= L[i - 1]), n }; });
    ok(nv.sorted, `${w}: ترتيب القائمة للوحة المفاتيح يخالف المعروض`); ok(!nv.n, `${w}: أزرار القائمة نُقلت ${nv.n} مرة بلا تغيير`);
    /* الرئيسية: «معاملات تنتظرني» هو عدد الصندوق نفسه وشارته، والإشعار الواصل يظهر في الاختصار فورًا */
    await at(() => go("home")); await until(() => document.querySelector(".hf-t"), "الرئيسية لم تُرسم"); const num = k => p.evaluate(k => document.querySelector(`.hf-t[data-hfopen="${k}"] b`).textContent, k);
    const inbox = await num("myinbox"), badge = await at(() => document.querySelector('#nav [data-nav="myinbox"] .nb')?.textContent || "0"); await at(() => go("myinbox")); await until(() => document.querySelector(".ib-private-head"), "الصندوق لم يُرسم");
    const head = await at(() => (document.querySelector(".ib-private-head b").textContent.match(/\d+/) || ["0"])[0]); ok(inbox === head && badge === head && +head > 0, `${w}: الرئيسية تقول ${inbox} والشارة ${badge} والصندوق ${head}`);
    await at(() => go("home")); await until(() => document.querySelector(".hf-t"), "الرئيسية لم تُرسم"); const n0 = await num("#bell"); await at(() => { S.ntf = [1, 2, 3].map(i => ({ id:"n" + i, user_id:S.me.id, kind:"task_due", title:"تجربة " + i, created_at:new Date().toISOString(), read_at:null })); bellRefresh(); });
    ok(n0 === "0" && await num("#bell") === "3" && await at(() => document.querySelector("#bell .bn").textContent) === "3", `${w}: اختصار الإشعارات لا يتبع الجرس`); await shot("home");
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL search-ui\n" + errs.join("\n")); process.exit(1); } console.log("PASS search-ui");
})().catch(e => { console.error(e); process.exit(1); });

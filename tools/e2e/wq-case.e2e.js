// «المطلوب منك الآن» (v676): بطاقة إضافة محاضر وبطاقة تجديد فيه درس يخالف الرد، ثم تسجيل الموافقة يحدّث الدرس نفسه بلا نشاط جديد. بيانات اصطناعية.
// التشغيل: node tools/e2e/wq-case.e2e.js   |   SHOTS=/tmp/shots node …
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), assert = require("node:assert/strict");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright"), ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".woff2":"font/woff2" };
const seed = () => { const D = window.__DB, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), dmy = n => day(n).split("-").reverse().join("/"), wq = (n, h) => day(n).replace(/-/g, "/") + " " + h;
  const head = "ماسم الشيخالبرنامجالمسجدالمنطقةالمحافظةاليومالوقت", end = "وتفضلوا بقبول فائق الاحترام والتقدير،،،", R = [["ناصر عبد الكريم", "المثال الأول", "الجمعة", "المغرب"], ["أبو سعد عبد الرحيم", "المثال الثاني", "الجمعة", "العشاء"]];
  const tbl = head + R.map((r, i) => `${i + 1}${r[0]}درس ديني${r[1]}السالميةحولي${r[2]}بعد صلاة ${r[3]}`).join("") + end, acts = `جديد أ ب لعمل اللازم ${wq(-6, "09:25")} | قيد المعالجة ب ج ${wq(-1, "08:05")}`;
  const W = (id, no, dir, o) => ({ id, no, dir, dept:"com_m", doc_date:dmy(dir === "in" ? -1 : -6), kind:dir === "out" ? "طلب" : "موافقة", approval:dir === "in", refs:[], actions:acts, last_action:wq(-1, "08:05"), synced_at:new Date().toISOString(), parent:null, ...o });
  const s1 = "طلب إضافة محاضر إلى درس ديني للجالية التجريبية", s2 = "طلب تجديد دروس دينية للجالية التجريبية";
  D.watheqa_docs = [W("11", "2612-1101", "out", { subj:s1, body:"يرجى الموافقة على إضافة الشيخ فهد عمر الجديد:" + head + "1فهد عمر الجديد (إضافة) / سالم ناصر التجريبيدرس دينيالمثال الثالثالفحيحيل (ق8)الأحمديالخميسبعد صلاة المغرب" + end }),
    W("12", "2612-1101-02", "in", { subj:s1, parent:"11", parent_by:"thread", body:"نفيدكم بأنه لا مانع لدينا من إضافة الشيخ المذكور شريطة التنسيق مع أئمة المساجد والالتزام بتعاميم الوزارة." }),
    W("21", "2612-1102", "out", { subj:s2, body:`وإلى كتابنا رقم 2605-1000، يرجى تجديد الدروس لمدة 6 أشهر من ${dmy(-8)} م إلى ${dmy(170)} م:` + tbl }),
    W("22", "2612-1102-02", "in", { subj:s2, parent:"21", parent_by:"thread", body:"لا مانع من تجديد الدروس الدينية على أن ينتهي الدرس مع أذان صلاة العشاء إعتبارا من تاريخ الموافقة ولمدة ستة أشهر." + tbl })];
  const ref = k => D.refs.find(r => r.id === k); ref("docs").data.list = [{ no:"2605-1000", comm:"جالية أ", start:day(-220), end:day(-36), date:day(-220), subj:"موافقة" }, { no:"2611-1000", comm:"جالية ب", start:day(-30), end:day(150), date:day(-30), subj:"موافقة" }];
  ref("mosques").data.list = [["m1", "المثال الأول", "السالمية", "حولي"], ["m2", "المثال الثاني", "السالمية", "حولي"], ["m3", "المثال الثالث", "الفحيحيل", "الأحمدي"]].map(([id, name, area, gov]) => ({ id, name, area, gov })); ref("comms").data.list = [{ name:"جالية أ" }, { name:"جالية ب" }];
  const A = (id, n, doc, comm, mosque, lect, d, time) => ({ id, dept:"com_m", data:{ n, type:"درس ديني", comm, mosque, lect, time:"بعد صلاة " + time, days:[d], status:"مجدول", start:day(-30), end:"", doc } });
  D.acts = [A("a1", 1, "2605-1000", "جالية أ", "m1", "ناصر عبد الكريم", 2, "المغرب"), A("a2", 2, "2605-1000", "جالية أ", "m2", "أبو سعد عبد الرحيم", 5, "العشاء"), A("a3", 3, "2611-1000", "جالية ب", "m3", "سالم ناصر التجريبي", 4, "المغرب")];
  D.permits = [{ id:"p3", no:"JL-3", act_id:"a3", until:day(140), revoked:false, issued_at:new Date().toISOString(), code:"AAAABBBB", data:{ sheikh:"سالم ناصر التجريبي", mosque:"مسجد المثال الثالث", comm:"جالية ب", book:{ no:"2611-1000" } } }]; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), errs = []; if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
  for (const [w, theme] of [[390, "light"], [1440, "light"], [1440, "dark"]]) { const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, locale:"ar-KW", timezoneId:"Asia/Kuwait", serviceWorkers:"block" });
    await ctx.route(u => !u.href.startsWith(base) || /vendor\/supabase-js/.test(u.href), rt => rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.addInitScript(t => { localStorage.setItem("uid", "u1"); localStorage.setItem("jal9:theme", JSON.stringify(t)); localStorage.setItem("start91:u1", "1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); }, theme);
    for (const x of ["seed.js", null, "fake.js"]) await ctx.addInitScript(x ? { path:path.join(__dirname, x) } : seed); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && S.wq?.length && S.E?.length, null, { timeout:20000 }); await p.waitForTimeout(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("watheqa"); }); await p.waitForSelector(".wc", { timeout:8000 }); await p.waitForTimeout(700);
    const T = await p.$$eval(".wc", L => L.map(x => (x.querySelector("details").open = true, x.innerText).replace(/\s+/g, " "))), add = T.find(x => /إضافة محاضر/.test(x)), ren = T.find(x => /تجديد دروس/.test(x)); assert.equal(T.length, 2);
    for (const x of ["أضف الشيخ فهد عمر الجديد إلى الدرس رقم 3", "9:25 ص", "8:05 ص", "الدرس مسجّل برقم 3", "لا تنشئ درسًا جديدًا"]) assert.ok(add.includes(x), x + " غير موجود: " + add);
    for (const x of ["قبل حسم الوقت", "يخالف الرد", "كان الثلاثاء وصار الجمعة", "ينتهي مع أذان العشاء", "المدة تُحسب من تاريخ الموافقة", "الموافقة السابقة انتهت"]) assert.ok(ren.includes(x), x + " غير موجود: " + ren);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "تمرير أفقي " + w);
    if (SHOTS) await p.locator(".wqtodo").screenshot({ path:`${SHOTS}/wc-${w}-${theme}.png` });
    if (theme === "light") { const n0 = await p.evaluate(() => S.acts.size);
      for (const [id, chk] of [["12", { id:"a3", f:a => /فهد عمر الجديد/.test(a.lect) }], ["22", { id:"a1", f:a => a.days.join() === "5" }]]) { await p.evaluate(i => wqApprove(i), id); await p.waitForTimeout(300); if (SHOTS) await p.screenshot({ path:`${SHOTS}/wc-ap-${id}-${w}.png` });
        await p.evaluate(() => { const c = document.querySelector("#ap-comm"); if (!c.value) c.selectedIndex = 1; }); await p.click(".drawer-f [data-apgo]"); await p.waitForTimeout(900); assert.ok(chk.f(await p.evaluate(i => S.acts.get(i), chk.id)), "لم يُحدَّث " + chk.id); await p.evaluate(() => closeDrawer()); }
      await p.evaluate(async () => { await loadAll(); derive(); render(); }); assert.equal(await p.evaluate(() => S.acts.size), n0, "أُنشئ نشاط جديد"); const s2 = await p.evaluate(() => wqTodo().map(t => [t.w.id, t.k, t.ask, pWqItems(t.w).map(x => x.e?.id).join("+")])); console.log(w, JSON.stringify(s2)); assert.ok(s2.some(x => x[0] === "12" && x[1] === 1 && /إلى التصريح JL-3/.test(x[2])), "الخطوة التالية: تحديث التصريح نفسه"); assert.ok(s2.some(x => x[0] === "22" && /السليم وحده/.test(x[2]) && x[3] === "a1+a2"), "المخالف لا يدخل في الإصدار"); }
    await ctx.close(); }
  await b.close(); srv.close(); assert.deepEqual(errs, []); console.log("wq-case PASS");
})().catch(e => { console.error(e); process.exit(1); });

// v383: «نسخ نص الكتاب» ظاهر دائمًا (القائمة، وثابت أعلى الطلب)، واستبدال الخطيب من البوابة يُعتمد ببطاقة واحدة، والتعبئة لا تحسب الأساسي في جمعة لها بديل.
// التشغيل: node tools/e2e/subst-letter.e2e.js   |   SHOTS=/tmp/shots node tools/e2e/subst-letter.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const seed = () => { const D = window.__DB, at = new Date().toISOString(), b = { src:"portal", comm:"جالية الاختبار", coord:"منسق الاختبار", phone:"-", date:at.slice(0, 10), ack:{ at, by:"u1" } };
  const R = (id, no, d) => ({ id, no, dept:"com_m", status:"قيد المراجعة", files:[], created_at:at, updated_at:at, data:{ ...b, ...d } });
  D.requests = [R("n1", 40, { kind:"جديد", subj:"طلب درس ديني", acts:[{ gov:"الفروانية", days:[5], lect:"محاضر الاختبار", time:"بعد صلاة الفجر", type:"درس ديني", title:"تعليم القرآن", mosRaw:"مسجد الاختبار", mosque:"", people:"من 20 إلى 50" }] }),
    R("m1", 43, { kind:"جديد", comm:"مركز التجربة - منسق", subj:"طلب محاضرة دينية", notes:"المحاضرة شهرية، وتقام في الخميس الثاني من كل شهر ميلادي بعد صلاة العشاء، ابتداءً من 14/01/2027.\n\nالمحاضر الأساسي: محاضر أول تجريبي\nالمحاضر البديل: محاضر ثان تجريبي\nالمحاضرون الاحتياطيون: محاضر ثالث تجريبي، محاضر رابع تجريبي", acts:[{ gov:"مبارك الكبير", area:"صباح السالم", days:[4], lect:"محاضر أول تجريبي", time:"بعد صلاة العشاء", type:"محاضرة دينية", title:"سلسلة محاضرات", mosRaw:"مسجد التجربة (قطعة 1، طريق 4)، صباح السالم، محافظة مبارك الكبير", mosque:"", people:"من 50 إلى 100" }] }),
    R("s1", 41, { kind:"استبدال خطيب", subj:"استبدال خطيب مؤقت", acts:[{ type:"استبدال خطيب", mosque:"مسجد الجمعة", sub:"بديل الاختبار", subPhone:"50000000", reason:"سفر", fridays:["2026-12-18", "2026-12-25"] }] }), R("s2", 42, { kind:"استبدال خطيب", subj:"استبدال ناقص", acts:[{ type:"استبدال خطيب", mosque:"مسجد مجهول", sub:"مجهول", fridays:["2026-12-18"] }] })];
  D.khatibs = [{ id:"k1", dept:"com_m", data:{ mosque:"مسجد الجمعة", area:"السالمية", gov:"حولي", pri:"الأساسي", pid:"111111111111", comm:"جالية الاختبار" } }];
  D.rpcFns = Object.assign(D.rpcFns || {}, { subst_preview:a => a.p_req === "s1" ? { kh_id:"k1", mosque:"مسجد الجمعة", area:"السالمية", pri:"الأساسي", cid4:"4321", known:true, bank:true, fridays:["2026-12-18", "2026-12-25"], issues:[], need_kh:false, need_cid:false } : { mosque:null, known:false, bank:false, fridays:["2026-12-18"], need_kh:true, need_cid:true, issues:["المسجد غير مطابق لكشف الخطباء، اختر المسجد", "البديل غير موجود في قاعدة الخطباء، اكتب رقمه المدني"] },
    subst_approve:a => { const r = D.requests.find(x => x.id === a.p_req); r.status = "معتمد"; return { ...r }; } });
  window.__copied = []; const keep = t => { window.__copied.push(t); return Promise.resolve(); };
  Object.defineProperty(navigator, "clipboard", { value:{ writeText:keep, write:async L => keep(await (await L[0].getType("text/plain")).text()) } }); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `subst-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 350);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await T(900);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); go("inbox", { rqt:"open" }); }); await T(600); await shot("list");
    /* v701: الكتاب يقرأ ملاحظات المنسق، والنشاط يُسجل شهريًا */
    { await p.click('[data-lt353="m1"]'); await T(); const m = await p.evaluate(() => ({ c:__copied.pop() || "", t:document.querySelector("#toast,.toast")?.textContent || "" }));
      ok(/بواقع محاضرة واحدة في ثاني خميس من كل شهر، وذلك من 14\/01\/2027/.test(m.c) && /محاضر ثان تجريبي \(بديل\)/.test(m.c) && /لمركز التجربة/.test(m.c), `${w}: ملاحظات المنسق ليست في الكتاب: ${m.c.slice(0, 260)}`);
      ok(/إقامة محاضرة دينية بعنوان «سلسلة محاضرات» لمركز التجربة/.test(m.c), `${w}: عنوان المحاضرة ليس في الكتاب: ${m.c.slice(0, 200)}`);
      await p.click('[data-lt353t="m1"]'); await T(); ok(await p.evaluate(() => { const r = S.reqs.find(x => x.id === "m1"), c = __copied.pop(); return c === lt339For(r, lt339Data(r))[0].subj && /^طلب الموافقة على إقامة محاضرة دينية/.test(c); }) && await p.$eval("#drawer", d => d.hidden), `${w}: نسخ العنوان من القائمة`);
      ok(await p.evaluate(() => { const A = (title, type = "محاضرة دينية") => ({ title, type }); return JSON.stringify([ltTitles([A("محاضرة دينية")]), ltTitles([A("المحاضرات الدينية")]), ltTitles(["محاضرة عامة", "محاضرة دينية أسبوعية", "دروس دينية", "طلب تجديد محاضرات", "تجديد إقامة محاضرات دينية", "طلب محاضرة"].map(x => A(x))), ltTitles([A("تجديد الإيمان")]), ltTitles([A("طلب العلم")]), ltTitles([A("")]), ltTitles([A("تعليم القرآن", "درس ديني")]), ltTitles([A("«سيرة»  النبي")]), ltTitles([A("أ"), A("أ")]), ltTitles([A("أ"), A("ب")]), ltTitles([A("أ"), A("درس", "درس ديني")])]) === JSON.stringify(["", "", "", " بعنوان «تجديد الإيمان»", " بعنوان «طلب العلم»", "", "", " بعنوان «سيرة النبي»", " بعنوان «أ»", "، ومنها محاضرات بعنوان «أ» و«ب»،", "، ومنها محاضرة بعنوان «أ»،"]); }), `${w}: صياغة العنوان: ${await p.evaluate(() => JSON.stringify([ltTitles([{ title:"المحاضرات الدينية", type:"محاضرة دينية" }]), ltTitles([{ title:"محاضرة دينية", type:"محاضرة دينية" }])]))}`);
      if (SHOTS) { await p.evaluate(() => { const r = S.reqs.find(x => x.id === "m1"); document.body.insertAdjacentHTML("beforeend", `<div id="ltm" class="lt-b" style="position:fixed;inset:0;z-index:99999;background:#fff;padding:24px;overflow:auto;font-size:18px">${lt339For(r, lt339Data(r))[0].html}</div>`); }); await shot("monthly"); await p.evaluate(() => document.getElementById("ltm").remove()); }
      await p.evaluate(() => reqForm("m1")); await T(900); await shot("monthly-req"); await p.evaluate(() => document.querySelector(".rd5-e").open = true); await p.click("[data-rqedit]"); await T(900);
      ok(await p.evaluate(() => S.form?.kind === "act" && readAct().rep === "n2" && /البديل: محاضر ثان/.test(readAct().notes)), `${w}: نموذج النشاط لم يأخذ التكرار من الملاحظات`); await p.evaluate(() => $("#f-rep").scrollIntoView({ block:"center" })); await shot("monthly-act"); await p.evaluate(() => closeDrawer()); await T(); }
    /* القائمة: نسخ بلا فتح الطلب */
    ok(await p.$$eval("[data-lt353]", L => L.map(x => x.dataset.lt353).sort().join()) === "m1,n1", `${w}: زر النسخ ليس على الطلب الجديد وحده`);
    await p.click('[data-lt353="n1"]'); await T(); let c = await p.evaluate(() => __copied.pop() || ""); ok(/بالإشارة إلى الموضوع أعلاه/.test(c) && /محاضر الاختبار/.test(c) && /الاختبار/.test(c), `${w}: نص الكتاب من القائمة: ${c.slice(0, 120)}`); ok(await p.$eval("#drawer", d => d.hidden), `${w}: فُتح الطلب مع النسخ`);
    /* الطلب: الزر ظاهر بعد التمرير للأسفل */
    await p.evaluate(() => reqForm("n1")); await T(500); await p.evaluate(() => { const b = document.querySelector(".drawer-b"); b.scrollTop = b.scrollHeight; }); await T(); await shot("sticky");
    ok(await p.evaluate(() => { const t = document.querySelector('.rq339 [data-lt339="copy"]'), r = t.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!e && t.contains(e); }), `${w}: زر النسخ يغيب عند التمرير`);
    await p.click('.rq339 [data-lt339="copy"]'); await T(); c = await p.evaluate(() => __copied.pop() || ""); ok(/محاضر الاختبار/.test(c), `${w}: النسخ من داخل الطلب لا يعمل`);
    /* v386: الصيغة الموحدة: السلام أولًا، والخاتمة، والتجديد برقمه ونهايته، وكل الأزرار تنسخ الصيغة نفسها */
    const okL = (t, m) => { ok(/^\s*السلام عليكم ورحمة الله وبركاته/.test(t), `${w}: ${m}: لا يبدأ بالسلام`); ok(/وتفضلوا بقبول فائق الاحترام والتقدير،،،\s*$/.test(t), `${w}: ${m}: الخاتمة`); ok(/وفقاً للجدول الآتي/.test(t) && /تحت إشراف مراقبة الجاليات والتعريف بالإسلام/.test(t), `${w}: ${m}: المتن`); };
    okL(c, "طلب جديد");
    const rn = await p.evaluate(() => { const d = { no:"2600-0001", comm:"جالية الاختبار", end:addDays(TODAY, 40) }; S.docs.push(d); const e = { id:"zz1", doc:d.no, comm:d.comm, gov:"الفروانية", type:"درس ديني", lect:"شيخ أ", mosName:"مسجد الاختبار", days:[6], time:"بعد صلاة المغرب", status:"قائم" }; S.E.push(e, { ...e, id:"zz2", lect:"شيخ ب", days:[5], time:"بعد صلاة الفجر" });
      const L = rnLetters(d.no); document.body.insertAdjacentHTML("beforeend", `<div id="ltshot" class="lt-b" style="position:fixed;inset:0;z-index:99999;background:#f7f3ea;padding:24px;overflow:auto;font-size:18px">${L[0].html}</div>`); return { t:lt339Plain(L[0].html), s:L[0].subj, n:L.length }; });
    await shot("letter"); await p.evaluate(() => document.getElementById("ltshot").remove()); okL(rn.t, "تجديد"); ok(/تجديداً للموافقة رقم 2600-0001 المنتهية في/.test(rn.t) && /\(تجديد 2600-0001\)$/.test(rn.s), `${w}: كتاب التجديد بلا رقم الموافقة: ${rn.s}`);
    ok(await p.$$eval(".rq-at", L => L.length && L.every(x => /أُرسل .*\d+:\d\d[ \u00A0](ص|م)/.test(x.textContent))), `${w}: وقت الإرسال لا يظهر على الطلب`);
    /* استبدال الخطيب */
    await p.evaluate(() => reqForm("s2")); await T(500); await shot("fix"); ok(await p.$("#sb353-kh") && await p.$("#sb353-cid"), `${w}: لا حقول لإكمال الناقص`); await p.click('[data-sb353="ok"]'); await T(); ok(await p.evaluate(() => __DB.requests.find(r => r.id === "s2").status) !== "معتمد", `${w}: اعتُمد طلب ناقص`);
    await p.evaluate(() => reqForm("s1")); await T(500); await shot("card"); ok(await p.evaluate(() => document.querySelector(".rd5>.rd5-go").firstElementChild.matches(".sb353")), `${w}: البطاقة ليست أولًا`);
    await p.click('[data-sb353="ok"]'); await T(500); ok(await p.evaluate(() => S.reqs.find(r => r.id === "s1").status) === "معتمد", `${w}: لم يُعتمد`);
    /* لا تعبئة تلقائية لكشف الخطب (610dfb6e): اعتماد الاستبدال لا يسجّل إلقاءً لأي خطيب، والكشف لتأكيد الموظف */
    const a = await p.evaluate(() => ({ auto:typeof srAuto, rows:SR.rows.size, db:(__DB.sermons || []).length })); ok(a.auto === "undefined" && !a.rows && !a.db, `${w}: سُجّل إلقاء بلا تأكيد موظف: ${JSON.stringify(a)}`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL subst-letter\n" + errs.join("\n")); process.exit(1); } console.log("PASS subst-letter: نسخ الكتاب واستبدال الخطيب");
})().catch(e => { console.error(e); process.exit(1); });

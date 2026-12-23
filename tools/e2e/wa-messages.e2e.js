// رسائل النسخ وواتساب كلها من مصدر واحد (waMsg): عنوان، تحية، بيانات بلا فراغات أو null، وختام بالدعاء وتوقيع القسم. لا «جزاكم الله خيرًا» ولا شكر.
// التشغيل: node tools/e2e/wa-messages.e2e.js   |   PRINT=1 لعرض النصوص
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), T = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" }, bad = [];
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":T[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), ctx = await b.newContext({ bypassCSP:true, viewport:{ width:393, height:852 }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait" });
  await ctx.route(u => !u.href.startsWith(base), r => r.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(r.request().url()) ? "text/css" : "text/javascript", body:"" }));
  await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("start91:u1", "1"); sessionStorage.setItem("sri-retry", "1"); });
  for (const f of ["seed.js", "fake.js"]) await ctx.addInitScript({ path:path.join(__dirname, f) });
  const p = await ctx.newPage(); p.on("pageerror", e => bad.push(e.message)); await p.goto(base + "/index.html"); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 }); await p.waitForTimeout(900);
  const M = await p.evaluate(async () => { const O = {}, wa = []; waOpen = (n, t) => { wa.push(t); }; window.open = u => { wa.push(decodeURIComponent((String(u).split("text=")[1] || ""))); };
    const C = "الأوردية - منسق تجريبي", co = { name:"منسق تجريبي", role:"منسق", comm:C }, e = { type:"درس ديني", comm:C, mosName:"التجربة", area:"السالمية", days:[1], time:"بعد صلاة المغرب", lect:"محاضر تجريبي", start:"2027-01-01", end:"2027-06-30", doc:"2600-0001" };
    const g = { name:"اسم تجريبي", comm:C, dep_name:null }, st = (k, o) => sgMsg({ ...g, kind:k, status:"approved", ...o }), rn = left => ({ left, comm:C, acts:[e], d:{ no:"2600-0001", end:"2027-01-10" }, coords:[co] });
    S.portal = [{ comm:C, active:true, token:"t" }];
    for (const k of ["recorder", "sheikh", "coord", "new", "staff"]) { O["اعتماد " + k] = st(k); O["رفض " + k] = st(k, { status:"rejected", reason:"سبب تجريبي" }); }
    O["اعتماد بنائب"] = st("new", { dep_name:"نائب تجريبي" });
    O["رقم سري"] = pfMsg({ name:"اسم", role:"منسق" }, "123456"); O["رقم سري لمسجل"] = pfMsg({ name:"اسم", role:"مسجّل" }, "123456"); O["متابعة"] = pfText({ who:"اسم", role:"شيخ", dec:"approved", of:"x" });
    O["بيانات"] = puMsg({ name:"شيخ تجريبي" }, true); O["بيانات مرفوضة"] = puMsg({ name:"شيخ تجريبي" }, false, "سبب"); O["البوابة"] = portalMsg(C, co); O["النشاط"] = waAct(e, co);
    O["الحجز"] = bkWaText({ hall:HALLS[0].id, day:"2027-02-05", t_from:"17:00", t_to:"21:30", data:{ coord:"منسق", title:"ندوة" } });
    for (const oc of ["موافقة", "اعتذار", "ملاحظات"]) O["وثيقة " + oc] = wqMsg({ id:"zz", no:"2600-0002", subj:"بشأن: طلب درس" }, oc, co, oc === "موافقة" ? "" : "سبب تجريبي");
    O["تجديد"] = renewMsg(rn(10), co); O["تجديد منتهٍ"] = renewMsg(rn(-3), co); for (const k of ["update", "soon", "expired"]) O["تذكير " + k] = rtMsg(k, rn(k === "expired" ? -3 : 10), co);
    O["تكليف"] = khMsg({ mosque:"مسجد التجربة", area:"السالمية", comm:C }, "2027-01-01", "خطيب تجريبي"); O["تعارض"] = cfWaText(e, { ...e, comm:"المليبارية" });
    S.rqActs = [{ type:"درس ديني", mosRaw:"التجربة", days:[1], time:"بعد صلاة المغرب", lect:"محاضر" }]; const _q = rqRead; rqRead = () => ({ coord:"منسق", comm:C, subj:"طلب درس", status:"معتمد", doc:"2600-0003", start:"2027-01-01", end:"2027-06-30" }); O["استلام"] = receiptText({ no:7 }); O["طلب معتمد"] = waReq(); rqRead = _q;
    O["العام"] = (() => { document.body.insertAdjacentHTML("beforeend", `<button data-recpub="wa" id="tw"></button>`); document.getElementById("tw").click(); return wa.pop(); })();
    S.khatibs.set("tk", { pri:"خطيب أول", pph:"1", bak:"خطيب ثان", bph:"1", mosque:"التجربة", area:"السالمية", comm:C }); for (const k of ["fspri", "fsbak"]) { document.body.insertAdjacentHTML("beforeend", `<button data-${k}="tk" data-fri="2027-01-01" id="t${k}"></button>`); document.getElementById("t" + k).click(); O[k] = wa.pop(); }
    ksAfter("2027-01-01", "tk", "بديل تجريبي", "1", "سفر"); O["البديل"] = S.form.msgs?.sub?.[1]; O["منسق البديل"] = S.form.msgs?.co?.[1] || O["البديل"];
    return O; });
  for (const [k, t] of Object.entries(M)) { if (process.env.PRINT) console.log(`\n===== ${k} (${String(t).length})\n${t}`);
    if (!t || !/^\*[^*\n]+\*\n\n/.test(t) || !/السلام عليكم/.test(t)) bad.push(k + ": بلا عنوان أو تحية"); if (/null|undefined|NaN|—|\bInvalid/.test(t)) bad.push(k + ": قيمة فارغة"); if (/جزا|شاكرين|شكر|تعاونكم/.test(t)) bad.push(k + ": عبارة مستبعدة");
    if (!/(وفقكم الله|بارك الله فيكم)\nقسم [^\n]+$/.test(t || "")) bad.push(k + ": الختام"); if (/:\*\s*(\n|$)/.test(String(t).replace(/:\*\n(https?|\d|•|-)/g, "")) ) bad.push(k + ": بيان بلا قيمة"); if (String(t).length > 620) bad.push(k + ": طويلة " + t.length); }
  if (!/رقم الهاتف/.test(M["اعتماد recorder"]) || !/#rec/.test(M["اعتماد recorder"]) || /المدني/.test(M["اعتماد recorder"]) || !/المدني/.test(M["اعتماد sheikh"]) || !/نائب تجريبي/.test(M["اعتماد بنائب"])) bad.push("طريقة الدخول حسب نوع الحساب");
  await b.close(); srv.close(); if (bad.length) { console.error("FAIL wa-messages\n" + bad.join("\n")); process.exit(1); } console.log(`PASS wa-messages: ${Object.keys(M).length} رسالة`); })().catch(e => { console.error("FAIL", e.message); process.exit(1); });

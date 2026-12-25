// 21/12/2026: صفحة طلب المنسق (استبدال خطيب أُعيد بعد رفض): بلا صناديق ولا أزرار مكررة، والحفظ لا يظهر إلا مع التعديل
// التشغيل: SHOTS=/tmp/x node tools/e2e/req-tidy.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const DAY = n => new Date(Date.now() + n * 864e5 + 108e5).toISOString().slice(0, 10);
const seed = () => { const D = window.__DB, at = new Date().toISOString(); D.signed = "https://nybuospfwbbtejvjivhd.supabase.co/storage/v1/object/sign/requests/"; window.__att = [];
  D.rpcFns = Object.assign(D.rpcFns || {}, { permit_attach:a => { window.__att.push(a); return { id:"px", no:a.p_no || "EXT-1", act_id:a.p_act, until:a.p_until, revoked:false, dept:"com_m", issued_at:at, issued_by:"u1", code:"AAAABBBB", data:{ ext_path:a.p_path, ext_url:a.p_url, sheikh:"محاضر أول", mosque:"مسجد التجربة، السالمية", kind:"درس ديني" } }; } }); };
const setup = () => { S.me = S.me || { id:"u1", role:"admin", name:"موظف الاختبار" }; S.admin = true; S.canWrite = true; $("#login").hidden = true; $("#app").hidden = false;
  const c = "الأوردية - محمد مصطفى", base = { src:"portal", kind:"استبدال خطيب", comm:c, coord:"محمد مصطفى محمد علي", by:{ name:"محمد مصطفى محمد علي", role:"منسق" }, acts:[{ mosque:"محمد معيتش العضيلة", mosRaw:"محمد معيتش العضيلة", sub:"فواز حبيب", subPhone:"90000000", reason:"سفر" }] };
  S.reqs = [{ id:"q67", no:67, status:"جديد", created_at:"2026-12-21T10:26:00Z", updated_at:"2026-12-21T10:26:00Z", files:[], data:{ ...base, notes:"مطلوب الموافقة لخطبة الجمعة بتاريخ 25 ديسمبر 2026م" } },
    { id:"q65", no:65, status:"جديد", created_at:"2026-12-21T09:25:00Z", updated_at:"2026-12-21T09:25:00Z", files:[], data:{ ...base, comm:"الباكستانية", acts:[{ mosque:"مزيد هلال العتيبي", sub:"بديل ثانٍ", reason:"سفر" }] } },
    { id:"q58", no:58, status:"مرفوض", created_at:"2026-12-20T07:15:00Z", updated_at:"2026-12-20T08:00:00Z", files:[], data:{ ...base, notes:"فقط الجمعة القادمة 25 ديسمبر 2026م", reply:"نعتذر عن اعتماد استبدال الخطيب المطلوب، ويمكنكم تقديم طلب ببديل آخر." } }];

  /* بيئة الاختبار هنا بلا عميل وهمي فعّال: يُستبدل استدعاء المعاينة وحده */
  window.__DB.requests = S.reqs.map(r => ({ ...r, dept:"com_m", data:{ ...r.data } }));
  const _rpc = sb.rpc.bind(sb); sb.rpc = (n, a) => n === "subst_preview" && window.RULE ? Promise.resolve({ error:null, data:{ kh_id:"k1", mosque:"مسجد التجربة", area:"السالمية", pri:"أساسي تجريبي", cid4:"1234", known:true, bank:true, fridays:["2026-12-25"], issues:["البديل هو الخطيب الأساسي في مسجد آخر، ولو خطب هنا بقي مسجده بلا خطيب. الاحتياط المسجل لهذا المسجد: احتياط تجريبي"] } }) : n === "subst_preview" ? Promise.resolve({ error:null, data:a?.p_req === "q65" ? { mosque:"مزيد هلال العتيبي", pri:"", cid4:"1234", known:false, bank:true, fridays:["2026-12-25", "2027-01-01"], issues:["المسجد غير مطابق لكشف الخطباء، اختر المسجد", "الرقم المدني المكتوب مسجل لخطيب باسم آخر"], need_kh:true, need_cid:true } : ({ kh_id:"k1", mosque:"محمد معيتش العضيلة", area:"الجهراء الصناعية", pri:"حافظ عبد الحفيظ محمد إسماعيل", cid4:"3678", known:true, bank:false, fridays:["2026-12-25"], issues:[] }) }) : _rpc(n, a); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1280]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); p.on("console", m => m.type() === "error" && errs.push("console: " + m.text().slice(0, 200)));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `rt-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 400);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof TITLES === "object" && typeof go === "function", null, { timeout:20000 }); await T(1500);
    await p.evaluate(setup); await p.evaluate(() => { document.getElementById("tg")?.remove(); reqForm("q67"); }); await T(1800); await shot("top");
    const R = await p.evaluate(() => { const b = $(".drawer-b"), txt = s => [...b.querySelectorAll(s)].map(x => x.textContent.trim()); return {
      prev:!!b.querySelector(".rd5 .rq445-prev"), prevTop:!!b.querySelector(":scope > .rqa"), done:txt(".rq-done").length, rows:txt(".rn2-dl dt"), boxes:b.querySelectorAll(".rn2 .check").length,
      save:$(".drawer-f [data-rqsave]")?.hidden, ack:b.querySelector('[data-rf340="ack"]')?.textContent.trim() || "", acts:b.querySelectorAll('[data-rd5="what"] .rd5-acts').length, note:/مطلوب الموافقة لخطبة/.test(b.textContent) }; });
    ok(R.prev && !R.prevTop, `${w}: الطلب السابق مطوي تحت الملخص: ${JSON.stringify(R)}`); ok(R.acts === 0 && R.note, `${w}: تفاصيل الاستبدال مكررة أو ضاعت الملاحظات`); ok(R.done === 0, `${w}: «تم عمل اللازم» مكرر مع بطاقة القرار`);
    ok(!R.rows.includes("المنسق") && !R.rows.includes("الحالة") && R.rows.includes("البديل"), `${w}: صفوف البطاقة: ${R.rows}`); ok(R.boxes === 0, `${w}: صناديق داخل البطاقة: ${R.boxes}`);
    const ok1 = await p.evaluate(() => ({ btn:$('[data-sb353="ok"]')?.textContent.trim(), ack:!!document.querySelector('[data-rf340="ack"]'), need:!!document.querySelector(".rd5 .rq445-n.warn"), logFold:document.querySelector('[data-rd5="log"]')?.tagName, reply:document.querySelector('[data-rd5="reply"]')?.tagName }));
    ok(ok1.btn === "استلام واعتماد الاستبدال" && !ok1.ack && ok1.logFold === "DETAILS" && ok1.reply === "DETAILS", `${w}: الاستبدال المطابق زر واحد: ${JSON.stringify(ok1)}`);
    ok(R.save === true, `${w}: «حفظ» ظاهر بلا تعديل`); ok(!R.ack || R.ack === "إبلاغ المنسق بالاستلام", `${w}: زر الاستلام: ${R.ack}`);
    await p.evaluate(() => { const b = $(".drawer-b"); b.scrollTop = b.querySelector(".rn2")?.offsetTop - 20 || 0; }); await T(300); await shot("card"); await p.evaluate(() => { const b = $(".drawer-b"); b.scrollTop = b.querySelector('[data-rd5="who"]')?.offsetTop - 20 || 0; }); await T(300); await shot("who");
    await p.evaluate(() => { const e = $(".rd5-e"); if (e) e.open = true; }); await T(300); ok(await p.evaluate(() => $(".drawer-f [data-rqsave]")?.hidden === false), `${w}: «حفظ التعديلات» لا يظهر عند فتح التعديل`);
    await p.evaluate(() => { closeDrawer(); reqForm("q65"); }); await T(1800); await p.evaluate(() => { const b = $(".drawer-b"); b.scrollTop = b.querySelector(".rn2")?.offsetTop - 20 || 0; }); await T(300); await shot("need");
    const nd = await p.evaluate(() => ({ btn:$('[data-sb353="ok"]')?.textContent.trim(), t:document.querySelector(".rq445-t")?.textContent, ack:document.querySelector('.rn2-act [data-rf340="ack"]')?.textContent.trim(), kh:!!$("#sb353-kh"), cid:!!$("#sb353-cid") }));
    ok(nd.btn === "اعتماد الاستبدال" && nd.t === "أكمل هذه الخانات ثم اعتمد" && nd.kh && nd.cid && nd.ack === "إبلاغ المنسق داخل إنجاز", `${w}: الاستبدال غير المطابق: ${JSON.stringify(nd)}`);
    /* v662: مانع القاعدة يُقال بوضوح، ولا يظهر زر اعتماد يرفضه الخادم */
    await p.evaluate(() => { window.RULE = 1; closeDrawer(); reqForm("q65"); }); await T(1800); await p.evaluate(() => { const b = $(".drawer-b"); b.scrollTop = b.querySelector(".rn2")?.offsetTop - 20 || 0; }); await T(200); await shot("rule");
    const ru = await p.evaluate(() => ({ ok:!!$('[data-sb353="ok"]'), no:!!$('[data-sb353="no"]'), t:$(".drawer-b .sb353")?.textContent || "" })); ok(!ru.ok && ru.no && /لا يمكن الاعتماد بهذا البديل: البديل هو/.test(ru.t) && /ارفض الطلب ليرسل/.test(ru.t), `${w}: مانع القاعدة ${JSON.stringify(ru)}`);
    await p.evaluate(() => { window.RULE = 0; closeDrawer(); reqForm("q65"); }); await T(1800);
    /* الرفض: أول ضغطة تُظهر خانة السبب معبأة بالملاحظة، والثانية ترسل السبب في الرد */
    await p.evaluate(() => $('[data-sb353="no"]')?.click()); await T(300); await p.evaluate(() => $("#sb353-why")?.scrollIntoView({ block:"center" })); await T(200); await shot("reject");
    const rj = await p.evaluate(async () => { const b = $('[data-sb353="no"]'); if (!b) return { none:1 }; const pre = $("#sb353-why")?.value || "";
      let sent = null; const _f = sb.from; sb.from = () => ({ update:d => { sent = d; return { eq:async () => ({ error:null }) }; } }); $("#sb353-why").value = "البديل خطيب أساسي في مسجد آخر"; b.click(); await new Promise(r => setTimeout(r, 300)); sb.from = _f; return { pre, reply:sent?.data?.reply || "", st:sent?.status }; });
    ok(rj.pre && rj.st === "مرفوض" && /والسبب: البديل خطيب أساسي في مسجد آخر\./.test(rj.reply), `${w}: رفض الاستبدال بلا سبب: ${JSON.stringify(rj)}`);
    const pin = await p.evaluate(() => { closeDrawer(); S.pfu = []; S.pin = [{ k:"request", id:"q67", no:67, comm:"الأوردية", who:"محمد مصطفى محمد علي", at:"2026-12-21T10:26:00Z", age:0, score:50 }, { k:"request", id:"q58", no:58, comm:"الأوردية", who:"محمد مصطفى محمد علي", at:"2026-12-20T07:15:00Z", age:1, score:40 }];
      S.reqs[2].status = "جديد"; S.reqs.splice(1, 1); S.f.pft = ""; S.f.pvt = "inbox"; S.pinAt = Date.now(); ["a","b","c","d","e","f","g","h"].forEach(k => S.got.add("t" + k)); const _l = window.pinLoad; go("portal"); return new Promise(res => setTimeout(() => { const r = [...document.querySelectorAll(".pin-r")]; res(JSON.stringify(r.map(x => [x.dataset.pin, x.querySelector(".chip")?.textContent]))); }, 900)); });
    await T(300); await shot("inbox"); ok(/request\|q67","استبدال خطيب/.test(pin), `${w}: صف «تحتاج إجراء»: ${pin}`);
    /* البحث: الخانة نفسها تبقى مع كل حرف (لا تُغلق لوحة المفاتيح)، والنتائج تتحدث، وEnter يبحث */
    await p.evaluate(() => { S.khatibs = S.khatibs || new Map(); S.khatibs.set("kx1", { mosque:"مسجد التجربة", pri:"جافيد اقبال", comm:"الباكستانية" }); S.khatibs.set("kx2", { mosque:"مسجد آخر", pri:"خطيب آخر", comm:"الأفغانية" }); S.f.kq = ""; go("khatibs"); }); await T(700);
    const hasKq = await p.$("#kq"); if (hasKq) { await p.click("#kq"); await p.evaluate(() => { window.__kq = $("#kq"); }); await p.keyboard.type("جاف", { delay:260 }); await T(500);
      const k = await p.evaluate(() => ({ same:$("#kq") === window.__kq, foc:document.activeElement === window.__kq, v:$("#kq").value, f:S.f.kq }));
      ok(k.same && k.foc && k.v === "جاف" && k.f === "جاف", `${w}: خانة البحث تُستبدل أثناء الكتابة: ${JSON.stringify(k)}`); await shot("search"); }
    /* قاعدة الخطباء: الصف يفتح التعديل مباشرة، وبطاقة صغيرة على الجوال */
    const kd = await p.evaluate(async () => { RH.loaded = true; KS.loaded = true; KS.reserve = [{ id:"rv1", name:"فواز حبيب", cid:"", phone:"", comm:"الأوردية" }]; RH.kb = RH.kb || new Map(); KDB.q = "فواز"; go("khdb"); await new Promise(r => setTimeout(r, 600));
      const r = document.querySelector(".kdb-t tr.kdb-r"); return { n:document.querySelectorAll(".kdb-t tr.kdb-r").length, act:r ? (r.dataset.open || r.dataset.kdbadd || "") : "", h:r ? Math.round(r.getBoundingClientRect().height) : 0 }; });
    await shot("khdb"); ok(kd.n >= 1 && kd.act, `${w}: صف قاعدة الخطباء لا يفتح: ${JSON.stringify(kd)}`); if (w < 600) ok(kd.h < 260, `${w}: بطاقة الخطيب كبيرة: ${kd.h}`);
    if (kd.n) { await p.click(".kdb-t tr.kdb-r td.nm"); await T(500); ok(await p.evaluate(() => !$("#drawer").hidden), `${w}: الضغط على الخطيب لا يفتح التعديل`); await p.evaluate(() => closeDrawer()); }
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`);
    await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL req-tidy\n" + errs.join("\n")); process.exit(1); } console.log("PASS req-tidy");
})().catch(e => { console.error(e.message, errs); process.exit(1); });

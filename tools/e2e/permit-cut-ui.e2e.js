// ما استثنته الجهة لا يُعبَّأ في نموذج التصريح ولا يُكتب اسمه مع زملاء الدورة، ويظهر سببه. بيانات وهمية
// التشغيل: SHOTS=/tmp/x node tools/e2e/permit-cut-ui.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
const DAY = n => new Date(Date.now() + n * 864e5 + 108e5).toISOString().slice(0, 10);
const seed = () => { const D = window.__DB, at = new Date().toISOString(); D.signed = "https://nybuospfwbbtejvjivhd.supabase.co/storage/v1/object/sign/requests/"; window.__att = [];
  D.rpcFns = Object.assign(D.rpcFns || {}, { permit_attach:a => { window.__att.push(a); return { id:"px", no:a.p_no || "EXT-1", act_id:a.p_act, until:a.p_until, revoked:false, dept:"com_m", issued_at:at, issued_by:"u1", code:"AAAABBBB", data:{ ext_path:a.p_path, ext_url:a.p_url, sheikh:"محاضر أول", mosque:"مسجد التجربة، السالمية", kind:"درس ديني" } }; } }); };
const setup = () => { S.admin = true; const C = "الاختبارية - منسق أول", at = TODAY.split("-").reverse().join("/");
  const E = (id, n, lect, time) => { const e = { id, n, comm:C, doc:{ C4:"2612-0802", C5:"2605-0100" }[id] || "2612-0801", type:"درس ديني", title:"", lect, names:lectNames(lect), mosque:"mx", mosName:"مسجد التجربة", area:"السالمية", gov:"حولي", days:[1], time, sl:slot(time), start:TODAY, end:addDays(TODAY, 150), status:"قائم", live:true, cf:[], issues:[] }; S.E.push(e); S.byId.set(id, e); };
  E("C1", 81, "محاضر مستثنى", "بعد صلاة المغرب"); E("C2", 82, "محاضر ثانٍ", "بعد صلاة المغرب"); E("C3", 83, "محاضر ثالث", "بعد صلاة المغرب"); E("C4", 84, "محاضر رابع", "بعد صلاة المغرب"); E("C5", 85, "محاضر خامس", "بعد صلاة المغرب"); S.docs.push({ no:"2605-0100", date:addDays(TODAY, -220), start:addDays(TODAY, -220), end:addDays(TODAY, -30), comm:C }); docBy["2605-0100"] = S.docs.at(-1);
  S.docs.push({ no:"2612-0801", date:TODAY, start:TODAY, end:addDays(TODAY, 150), comm:C }); docBy["2612-0801"] = S.docs.at(-1);
  S.wq.push({ id:"801", no:"2612-0801", dir:"out", kind:"طلب", doc_date:at, subj:"طلب إقامة دروس دينية", body:"نرجو الموافقة", refs:[] }, { id:"802", no:"2612-0801-02", dir:"in", kind:"موافقة", approval:true, parent:"801", parent_by:"thread", doc_date:at, subj:"الرد", body:"لا مانع عدا الدرس الأول", refs:[] });
  S.wq.push({ id:"803", no:"2612-0802", dir:"out", kind:"طلب", doc_date:at, subj:"طلب إقامة دروس دينية", body:"نرجو الموافقة", refs:[] }); S.permits = []; S.pdone = new Map(); S.grants = []; PAU.at = Date.now() + 9e8;
  PAU.L = [{ id:1, letter_id:"801", letter_no:"2612-0801", reply_id:"802", reply_no:"2612-0801-02", act_id:"C1", state:"excluded", reason:"استثنته الجهة لوجود درس آخر", detail:{ dec:"no", row:1, lect:"محاضر مستثنى", mosque:"مسجد التجربة" } }, { id:2, letter_id:"801", letter_no:"2612-0801", reply_id:"802", reply_no:"2612-0801-02", act_id:"C2", state:"review", reason:"جالية المحاضر غير محددة", detail:{ dec:"ok", row:2, lect:"محاضر ثانٍ" } }]; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch();
  for (const w of [395, 1440]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:w > 600 ? 900 : 858 }, deviceScaleFactor:w > 600 ? 1 : 2, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", hasTouch:w < 600 });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript(seed); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${w}: ${e.message}`)); p.on("console", m => m.type() === "error" && errs.push("console: " + m.text().slice(0, 200)));
    const shot = n => SHOTS && p.screenshot({ path:path.join(SHOTS, `pc-${n}-${w}.png`) }), T = s => p.waitForTimeout(s || 400);
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof TITLES === "object" && typeof go === "function", null, { timeout:20000 }); await T(1500);
    await p.evaluate(setup); await p.evaluate(() => { document.getElementById("tg")?.remove(); go("permits"); }); await T(600);
    const F = () => p.evaluate(() => ({ act:S.form?.act, sh:$("#p-sheikh")?.value || "", cut:$("#p-act-cut")?.innerText || "", pick:$("#p-act-pick")?.innerText || "", stop:document.querySelector(".pi-no")?.innerText || "", off:!!document.querySelector("#drawer [data-pissue]")?.disabled }));
    await p.evaluate(() => { permitForm({}); $("#p-act").value = "2612-0801"; pFind("2612-0801"); }); await T(600); await p.evaluate(() => { const m = $("#pi-more"); if (m) m.open = true; }); await shot("letter"); let f = await F();
    ok(f.act === "C2" && !/مستثنى/.test(f.sh + f.pick) && /محاضر ثالث/.test(f.pick) && /محاضر مستثنى: استثنته الجهة لوجود درس آخر/.test(f.cut), `${w}: الكتاب يعبّئ المستثنى: ${JSON.stringify(f)}`);
    await p.evaluate(() => { closeDrawer(); permitForm({ act_id:"C2" }); }); await T(600); await shot("course"); f = await F(); ok(/محاضر ثانٍ/.test(f.sh) && /محاضر ثالث/.test(f.sh) && !/مستثنى/.test(f.sh), `${w}: اسم المستثنى في تصريح الدورة: ${f.sh}`);
    const crs = await p.evaluate(() => document.querySelector("#pi-prev")?.textContent || ""); ok(!/رابع|خامس/.test(f.sh) && /لم يُكتب معهمحاضر مستثنى \(استثنته الجهة\)، محاضر رابع \(لم تصل موافقته\)، محاضر خامس \(انتهت موافقته\)/.test(crs), `${w}: من لم تصل موافقته في تصريح الدورة: ${f.sh} | ${crs}`);
    await p.evaluate(() => { closeDrawer(); permitForm({ act_id:"C1" }); }); await T(600); await shot("direct"); f = await F(); ok(f.off && /الجهة استثنت هذا الدرس/.test(f.stop) && f.sh === "محاضر مستثنى", `${w}: زر الإصدار مفتوح للمستثنى: ${JSON.stringify(f)}`);
    const cell = await p.evaluate(() => { closeDrawer(); const L = PAU.L, w = S.wq.find(x => x.no === "2612-0801"), r = { id:"q", status:"بانتظار الموافقة", data:{ kind:"جديد", acts:[{}], letters:[{ id:w.id, no:w.no, date:"2026-12-20", acts:[1], cut:[{ act:1, why:"س" }] }] } }, a = [rq5Let(r)?.[0], rq5Issue(r)]; r.data.letters[0].cut = []; const b = [rq5Let(r)?.[0], rq5Issue(r)]; PAU.L = L; return [a, b]; });
    ok(cell[0][0] === "استثنته الجهة" && !cell[0][1] && /data-prvgo/.test(cell[1][1]), `${w}: «بانتظار الموافقة» تعرض إصدار المستثنى: ${JSON.stringify(cell)}`);
    /* الكتاب كله مستثنى: لا «أصدر التصريح» في أي موضع، والمطلوب إبلاغ المنسق مرة ثم يخرج */
    const all = await p.evaluate(async () => { const L = PAU.L; PAU.L = ["C1", "C2", "C3"].map((id, i) => ({ ...L[0], id:i + 1, act_id:id, detail:{ ...L[0].detail, row:i + 1, lect:S.byId.get(id).lect } })); const mine = () => wqTodo().filter(t => t.w.id === "802").map(t => t.step + t.btn).join(), a = mine(); go("watheqa"); await wqForm("802"); await new Promise(r => setTimeout(r, 500));
      const b = $("#drawer").textContent, c = !!document.querySelector("#drawer [data-pwball]"); PAU.L.forEach(x => { x.state = "dismissed"; }); return { a, b, c, d:mine() }; }); await shot("all");
    ok(/أبلغ المنسق/.test(all.a) && !/pwball/.test(all.a) && /استثنت الجهة كل/.test(all.b) && !all.c && all.d === "", `${w}: كتاب مستثنى كله: ${JSON.stringify({ ...all, b:all.b.length })}`); await p.evaluate(() => closeDrawer());
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: تمرير أفقي`); await ctx.close(); }
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL permit-cut-ui\n" + errs.join("\n")); process.exit(1); } console.log("PASS permit-cut-ui");
})().catch(e => { console.error(e.message, errs); process.exit(1); });

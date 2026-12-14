// v314/v315 (reply-intel ثم محرك فهم المراسلات): حكم «نتيجة الرد» لكل كتاب صادر في قائمة وثيقة ونافذة الكتاب، في Chromium حقيقي ببيانات اصطناعية (seed.js) وخادم وهمي (fake.js).
// صور 390×844 و1440×900 فاتح وداكن. التشغيل: node tools/e2e/reply-intel.e2e.js [مجلد الصور، الافتراضي /tmp/reply-intel-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/reply-intel-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
const B_OUT = "يهدي مدير إدارة العلاقات الخارجية أطيب التحيات، نرجو التكرم بالموافقة على إقامة دروس دينية للجالية";
const O = (id, no, d, actions, extra) => ({ id, no, doc_date:d, dir:"out", kind:"طلب", subj:"طلب تصريح دروس دينية للجالية الهندية", to_whom:"مدير إدارة مساجد محافظة حولي", body:B_OUT, dept:"com_m", synced_at:"2026-12-01T08:00:00Z", att_meta:[], actions, ...extra });
const I = (id, no, d, parent, pb, body, extra) => ({ id, no, doc_date:d, dir:"in", kind:"رد", approval:false, parent, parent_by:pb, refs:[], subj:"الرد على طلب دروس الجالية", sender:"مدير إدارة مساجد محافظة حولي", body, dept:"com_m", synced_at:"2026-12-01T08:00:00Z", att_meta:[], actions:"", ...extra });
const tr = n => `قيد المعالجة موظف أ موظف ب لعمل اللازم 2026/11/20 10:10 ${n} | مكتمل موظف ب موظف ج 2026/11/21 09:00 | إلغاء تأكيد`;
const DOCS = "window.__DB.watheqa_docs = " + JSON.stringify([
  O("990001", "2611-9001", "01/11/2026", ""),
  O("990002", "2611-9002", "15/11/2026", tr("لا مانع من إقامة الدروس لمدة ستة أشهر")),
  O("990003", "2611-9003", "16/11/2026", tr("لا مانع من إقامة الدروس، عدا الدرس المقام بعد صلاة العشاء")),
  O("990004", "2611-9004", "17/11/2026", tr("نعتذر عن الحجز لوجود مسابقة في نفس التاريخ")),
  O("990005", "2611-9005", "18/11/2026", tr("يرجى إرفاق موافقة السيد الوكيل على حجز المسرح")),
  O("990006", "2611-9006", "19/11/2026", ""), I("990106", "2611-9006-02", "24/11/2026", "990006", "ref", "ردًا على كتابكم رقم (9006 - 2611) نفيدكم بأنه لا مانع من تجديد الدروس بشرط التنسيق مع إمام المسجد والالتزام بتعاميم الوزارة.", { refs:["2611-9006"], approval:true, kind:"موافقة" }),
  O("990007", "2611-9007", "20/11/2026", "", { body:"نرجو التكرم بالموافقة على إقامة دروس دينية للجالية الفلبينية" }), I("990107", "2611-9907", "25/11/2026", "990007", "match", "نعتذر لعدم إمكانية حجز القاعة لعدم جاهزيتها."),
  O("990008", "2611-9008", "21/11/2026", tr("لا مانع من التجديد")), I("990108", "2611-9008-02", "28/11/2026", "990008", "thread", "ردًا على كتابكم رقم (9008 - 2611) نفيدكم بعدم موافقة الإدارة على طلبكم لعدم توفر المسجد.", { refs:["2611-9008"], kind:"رفض" }),
  O("990009", "2611-9009", "22/11/2026", tr("يرجى تعديل اسم المسجد حيث لا يوجد مسجد بهذا الاسم"))
]) + ";";

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const run = async (w, h, name, mode, dark, steps) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", colorScheme: dark ? "dark" : "light" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ content: DOCS });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    await p.goto(`${base}/index.html`); await p.waitForTimeout(1800);
    await p.evaluate(d => { document.getElementById("tg")?.remove(); if (d) document.documentElement.dataset.theme = "dark"; go("watheqa"); }, dark); await p.waitForTimeout(2500);
    /* v347: الأقسام في تبويبات «وثيقة»: افتح تبويب القسم المطلوب */
    await p.evaluate(sel => { const el = document.querySelector(sel), v = document.getElementById("view"); const top = el && v && [...v.children].find(c => c.contains(el)); const k = top && top.dataset.wqt; const b = k && document.querySelector('[data-wqtab="' + k + '"]'); if (b) b.click(); }, ".rx-filters"); await p.waitForTimeout(300);
    await steps(p);
    await ctx.close();
  };
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const WANT = { "990001":"لم يصل الرد", "990002":"موافقة", "990003":"موافقة جزئية", "990004":"اعتذار", "990005":"مطلوب استكمال", "990006":"موافقة مشروطة", "990007":"بحاجة لمراجعة", "990008":"قرارات متعارضة", "990009":"مطلوب تعديل" };
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const dark of [false, true]) await run(w, h, `ri-${w}`, "x", dark, async p => {
    const t = dark ? "dark" : "light";
    const got = await p.evaluate(ids => Object.fromEntries(ids.map(id => [id, wqStateView(wqById(id), wqIndex())[0]])), Object.keys(WANT));
    for (const [id, want] of Object.entries(WANT)) if (!String(got[id]).startsWith(want)) errs.push(`${w}: ${id} = «${got[id]}» والمتوقع «${want}…»`);
    /* مسار الموافقات: الجزئية والرفض لا تُعدّ موافقة تلقائية */
    const wf = await p.evaluate(() => ["990002", "990003", "990004", "990007", "990008"].map(id => wqState(wqById(id), wqIndex())[1]));
    if (wf.slice(1).includes("ok")) errs.push(`${w}: مسار الموافقات عدّ الجزئي أو الرفض أو الغامض موافقة ${wf}`);
    if (await p.locator("[data-wqtab=list]").count()) { await p.click("[data-wqtab=list]"); await p.waitForTimeout(300); }
    const list = p.locator(".wq-list"); if (await list.count()) { await list.first().scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await shot(p, `reply-list-${w}-${t}.png`);
      const txt = await list.first().innerText(); for (const k of ["لم يصل الرد", "موافقة جزئية", "اعتذار", "مطلوب استكمال", "موافقة مشروطة"]) if (!txt.includes(k)) errs.push(`${w}: القائمة بلا «${k}»`); }
    else errs.push(`${w}: لا قائمة كتب`);
    /* الفلاتر الذكية في مركز المراسلات */
    if (await p.locator("[data-wqtab=follow]").count()) { await p.click("[data-wqtab=follow]"); await p.waitForTimeout(300); }
    const fb = p.locator('.rx-filters [data-wqxbox="rx_part"]'); if (!(await fb.count())) errs.push(`${w}: لا فلاتر ذكية`);
    else { await fb.click(); await p.waitForTimeout(600); const lt = await p.locator(".wqx-list").first().innerText().catch(() => ""); if (!lt.includes("طلب تصريح")) errs.push(`${w}: فلتر «جزئيًا» فارغ`);
      await p.locator(".rx-filters").first().scrollIntoViewIfNeeded(); await shot(p, `reply-filters-${w}-${t}.png`); }
    for (const id of ["990003", "990006", "990007", "990008", "990001"]) { await p.evaluate(i => wqForm(i), id); await p.waitForTimeout(500);
      const bx = p.locator(".drawer-b .rx"); if (!(await bx.count())) { errs.push(`${w}: لا لوحة نتيجة الرد في ${id}`); continue; }
      if (await p.locator(".drawer-b .wri").count()) errs.push(`${w}: صندوق قديم مكرر في ${id}`);
      if (["990003", "990008"].includes(id)) { await p.locator(".drawer-b .rx-d summary").first().click().catch(() => {}); await p.waitForTimeout(200); }
      if (!dark || ["990003", "990008"].includes(id)) await shot(p, `reply-drawer-${id}-${w}-${t}.png`);
      const bt = await bx.innerText(); if (!bt.includes(WANT[id])) errs.push(`${w}: لوحة ${id}: ${bt.slice(0, 80)}`);
      if (id === "990007" && !(await p.locator('.drawer-b .rx [data-wq="990107"]').count())) errs.push("لا زر للرد المحتمل");
      await p.evaluate(() => closeDrawer()); await p.waitForTimeout(200); }
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 2) errs.push(`تمرير أفقي ${over}px (${w}, ${t})`);
  });
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); process.exit(1); }
  console.log("OK: نتيجة الرد لكل كتاب صادر بلا أخطاء، الصور:\n" + shots.join("\n"));
})().catch(e => { console.error("FAIL", e); process.exit(1); });

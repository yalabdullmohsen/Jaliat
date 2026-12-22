// v262 e2e: زر الاعتماد النهائي للمكافآت حسب الدور والشهر (تقليد ردود الخادم)، مع صور. التشغيل: node tools/e2e/approve-btn.e2e.js
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const fs = require("fs"), path = require("path"), http = require("http");
const ROOT = process.env.ROOT || path.join(__dirname, "../.."), OUT = process.env.OUT || "/tmp/approve-btn-shots"; fs.mkdirSync(OUT, { recursive: true });
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const seed = fs.readFileSync(ROOT + "/tools/e2e/seed.js", "utf8"), fake = fs.readFileSync(ROOT + "/tools/e2e/fake.js", "utf8");
const MISSING = `({message:"Could not find the function",code:"PGRST202"})`;
const PRE = `window.__DB.profiles.push({id:"u6",username:"mgr",name:"مدير القسم",role:"admin",dept:"com_m",active:true,title:""},{id:"u8",username:"view",name:"مطّلع",role:"viewer",dept:"com_m",active:true,title:""});
window.__DB.settings=(window.__DB.settings||[]).concat([{key:"sermon_rate",value:{kd:20}}]);window.__DB.khatib_bank=[];window.__DB.reward_history=[];`;
/* past = شهر منتهٍ، cur = الشهر الجاري */
/* بعد B2 الجديدة: reward_can_approve(p_month) تحسم الشهر؛ B2 الأقدم: النسخة بلا معامل فقط؛ قبل B2: الدالة غائبة والجدول غائب */
const B2 = (cap, mon) => `{reward_can_approve:a=>a&&a.p_month?${mon}:${cap},reward_month_review_set:a=>{const r=window.__DB.reward_month_review.find(x=>x.month===a.p_month);if(!r)return {message:"ليس في السجل",code:"22023"};r.status=a.p_status;r.note=a.p_note;r.reviewed_by="u6";r.reviewed_at=new Date().toISOString();return {month:r.month,status:r.status};}}`;
const OLD = cap => `{reward_can_approve:a=>a&&a.p_month?${MISSING}:${cap}}`, NONE = `{reward_can_approve:()=>${MISSING}}`;
const RMR = `window.__DB.reward_month_review=[{month:"2026-02",dept:"com_m",status:"under_review",note:"لا سجلات مكافآت لهذا الشهر؛ قيد المراجعة",reviewed_by:null,reviewed_at:null},...["08","09","10","11"].map(m=>({month:"2026-"+m,dept:"com_m",status:"missing",note:"غير مستورد",reviewed_by:null,reviewed_at:null}))];`;
const NOTBL = `window.__DB.missingTables=["reward_month_review"];`;
const scen = {
  admin_past:    { uid: "u6", month: "past", rpc: B2(true, true), pre: RMR, want: "approve", card: 5, edit: true },
  admin_locked:  { uid: "u6", month: "past", rpc: B2(true, false), pre: RMR, want: "closed", card: 5 },
  admin_current: { uid: "u6", month: "cur",  rpc: B2(true, false), pre: RMR, want: "wait", card: 5 },
  editor_plain:  { uid: "u5", month: "past", rpc: B2(false, false), pre: RMR, want: "review", card: 0 },
  editor_deleg:  { uid: "u5", month: "past", rpc: B2(true, true), pre: RMR, want: "approve", card: 0 },
  viewer:        { uid: "u8", month: "past", rpc: B2(false, false), pre: RMR, want: "none", card: 0 },
  /* خادم بلا سياسة الاعتماد (injaz_approval_policy): لا اعتماد لأحد، حتى مدير النظام (e7ae288c) */
  old_b2_admin:  { uid: "u6", month: "past", rpc: OLD(true), pre: NOTBL, want: "none", card: 0 },
  pre_b2_editor: { uid: "u5", month: "past", rpc: NONE, pre: NOTBL, want: "review", card: 0 },
  pre_b2_admin:  { uid: "u6", month: "past", rpc: NONE, pre: NOTBL, want: "review", card: 0 },
  pre_b2_all_noview: { uid: "u1", month: "past", rpc: NONE, pre: NOTBL, want: "review", card: 0 },
};
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": T[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`; const b = await chromium.launch(); const res = {}, fail = [];
  const ONLY = (process.env.ONLY || "").split(",").filter(Boolean), W = +(process.env.W || 1280);   /* ONLY=admin_past لتقليص الحالات، W=390 للجوال */
  for (const [k, sc] of Object.entries(scen)) { if (ONLY.length && !ONLY.includes(k)) continue;
    const extra = `localStorage.setItem("uid","${sc.uid}");${PRE}${sc.pre||""}window.__DB.rpcFns=Object.assign(window.__DB.rpcFns||{},${sc.rpc});`;
    const ctx = await b.newContext({ viewport: { width: W, height: 860 }, serviceWorkers: "block", locale: "ar" }); const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await ctx.route(/supabase-js/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: seed + "\n" + extra + "\n" + fake }));
    await ctx.route(/fonts\.g|gstatic|cdnjs/, rt => rt.fulfill({ status: 200, body: "" }));
    await p.goto(base + "/index.html"); await p.waitForTimeout(3000);
    await p.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "إنهاء"); if (b) b.click(); try { tourEnd(); } catch (e) {} }); await p.waitForTimeout(300);
    await p.evaluate(m => { const t = dOf(TODAY); let y = t.getFullYear(), mo = t.getMonth(); if (m === "past") { mo--; if (mo < 0) { mo = 11; y--; } } SR.y = y; SR.m = mo; SR.tab = "sheet"; go("rewards"); }, sc.month); await p.waitForTimeout(1800);
    const r = await p.evaluate(() => { const V = document.getElementById("view"), a = V.querySelector("[data-rhapprove]"), w = V.querySelector("[data-aprwait]"), rv = V.querySelector("[data-aprreview]"), cl = V.querySelector("[data-aprclosed]");
      return { tab: SR.tab, canWrite: S.canWrite, cap: String(APR.cap), state: a ? "approve" : w ? "wait" : cl ? "closed" : rv ? "review" : "none", card: V.querySelectorAll("[data-rmr] [data-rmredit]").length, monCalls: window.__DB.calls.filter(c => c[0] === "rpc" && c[1] === "reward_can_approve" && c[2] && c[2].p_month).length, waitDisabled: w ? w.disabled : null, waitText: w ? w.textContent.trim() : "", reviewText: rv ? rv.textContent.trim() : "", sheet: /كشف المكافآت/.test(V.innerText) }; });
    /* الحارس داخل rhApprove: نداء مباشر من غير المخوّل أو للشهر الجاري لا يصل للخادم */
    r.guard = await p.evaluate(async () => { window.__DB.calls.length = 0; await rhApprove(); await new Promise(r => setTimeout(r, 300)); return window.__DB.calls.filter(c => c[0] === "rpc" && c[1] === "reward_approve").length; });
    r.capCalls = await p.evaluate(() => window.__DB.calls.filter(c => c[0] === "rpc" && c[1] === "reward_approve_capacity").length);
    r.errs = errs; await p.evaluate(() => { const c = document.querySelector("[data-rmr]"); if (c) c.scrollIntoView({ block: "center" }); }); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/${k}${W !== 1280 ? "-" + W : ""}.png` });
    if (sc.edit) { /* تحديث حالة شهر: ملاحظة قصيرة تُرفض في الواجهة، ثم حفظ صحيح عبر الدالة فقط، وبلا أي كتابة على جداول مالية */
      r.edit = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)); window.__DB.calls.length = 0;
        document.querySelector('[data-rmredit="2026-08"]').click(); await W(300);
        const note = document.getElementById("rmr-note"), st = document.getElementById("rmr-st"), save = document.querySelector("[data-rmrsave]");
        note.value = "abc"; save.click(); await W(300); const shortBlocked = !window.__DB.calls.some(c => c[1] === "reward_month_review_set") && !document.getElementById("drawer").hidden;
        st.value = "reviewed"; note.value = "تمت مطابقة الشهر مع كشوف البنك"; save.click(); await W(900);
        const set = window.__DB.calls.filter(c => c[0] === "rpc" && c[1] === "reward_month_review_set"), row = window.__DB.reward_month_review.find(x => x.month === "2026-08");
        const fin = window.__DB.calls.filter(c => (c[0] === "from" && /reward_history|reward_approvals|reward_month_status/.test(c[1]) && c[2] !== "select") || (c[0] === "rpc" && c[1] === "reward_approve")).length;
        return { shortBlocked, setCalls: set.length, args: set[0] && set[0][2], status: row.status, closed: document.getElementById("drawer").hidden, chip: /تمت المراجعة/.test(document.querySelector("[data-rmr]")?.innerText || ""), fin }; });
      await p.evaluate(() => { const c = document.querySelector("[data-rmr]"); if (c) c.scrollIntoView({ block: "center" }); }); await p.screenshot({ path: `${OUT}/${k}-reviewed${W !== 1280 ? "-" + W : ""}.png` });
      const e = r.edit; if (!e.shortBlocked || e.setCalls !== 1 || e.status !== "reviewed" || !e.closed || !e.chip || e.fin || e.args.p_month !== "2026-08") fail.push(`${k}: تحديث مراجعة الشهر ${JSON.stringify(e)}`); }
    if (r.state !== sc.want) fail.push(`${k}: الحالة ${r.state} والمتوقع ${sc.want}`);
    if (errs.length) fail.push(`${k}: أخطاء JS ${errs[0]}`);
    if (sc.want !== "approve" && r.guard) fail.push(`${k}: وصل الاعتماد للخادم من غير الحالة المسموحة`);
    if (sc.want === "wait" && (!r.waitDisabled || r.waitText !== "الاعتماد بعد نهاية الشهر")) fail.push(`${k}: زر الانتظار غير معطّل أو نصه مختلف`);
    if (sc.want === "review" && r.reviewText !== "مراجعة الكشف") fail.push(`${k}: نص المراجعة مختلف`);
    if (r.capCalls) fail.push(`${k}: نداء reward_approve_capacity ما زال يُرسل`);
    if (r.card !== sc.card) fail.push(`${k}: بطاقة المراجعة ${r.card} صفًا والمتوقع ${sc.card}`);
    if ((sc.want === "wait" || sc.want === "review" || sc.want === "none") && r.monCalls && k !== "old_b2_admin") fail.push(`${k}: سُئل الخادم عن الشهر بلا حاجة`);
    if (!r.sheet) fail.push(`${k}: الكشف غير ظاهر`);
    res[k] = r; await ctx.close();
  }
  console.log(JSON.stringify(res, null, 1)); await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("OK");
})();

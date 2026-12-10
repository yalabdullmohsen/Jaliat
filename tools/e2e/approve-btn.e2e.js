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
const scen = {
  admin_past:    { uid: "u6", month: "past", rpc: `{reward_can_approve:()=>true}`, want: "approve" },
  admin_current: { uid: "u6", month: "cur",  rpc: `{reward_can_approve:()=>true}`, want: "wait" },
  editor_plain:  { uid: "u5", month: "past", rpc: `{reward_can_approve:()=>false}`, want: "review" },
  editor_deleg:  { uid: "u5", month: "past", rpc: `{reward_can_approve:()=>true}`, want: "approve" },
  viewer:        { uid: "u8", month: "past", rpc: `{reward_can_approve:()=>false}`, want: "none" },
  pre_b2_editor: { uid: "u5", month: "past", rpc: `{reward_can_approve:()=>${MISSING}}`, want: "review" },
  pre_b2_admin:  { uid: "u6", month: "past", rpc: `{reward_can_approve:()=>${MISSING}}`, want: "approve" },
  pre_b2_all_noview: { uid: "u1", month: "past", rpc: `{reward_can_approve:()=>${MISSING}}`, want: "review" },
};
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": T[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`; const b = await chromium.launch(); const res = {}, fail = [];
  for (const [k, sc] of Object.entries(scen)) {
    const extra = `localStorage.setItem("uid","${sc.uid}");${PRE}window.__DB.rpcFns=Object.assign(window.__DB.rpcFns||{},${sc.rpc});`;
    const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: "block", locale: "ar" }); const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await ctx.route(/supabase-js/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: seed + "\n" + extra + "\n" + fake }));
    await ctx.route(/fonts\.g|gstatic|cdnjs/, rt => rt.fulfill({ status: 200, body: "" }));
    await p.goto(base + "/index.html"); await p.waitForTimeout(3000);
    await p.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "إنهاء"); if (b) b.click(); try { tourEnd(); } catch (e) {} }); await p.waitForTimeout(300);
    await p.evaluate(m => { const t = dOf(TODAY); let y = t.getFullYear(), mo = t.getMonth(); if (m === "past") { mo--; if (mo < 0) { mo = 11; y--; } } SR.y = y; SR.m = mo; SR.tab = "sheet"; go("rewards"); }, sc.month); await p.waitForTimeout(1800);
    const r = await p.evaluate(() => { const V = document.getElementById("view"), a = V.querySelector("[data-rhapprove]"), w = V.querySelector("[data-aprwait]"), rv = V.querySelector("[data-aprreview]");
      return { tab: SR.tab, canWrite: S.canWrite, cap: String(APR.cap), state: a ? "approve" : w ? "wait" : rv ? "review" : "none", waitDisabled: w ? w.disabled : null, waitText: w ? w.textContent.trim() : "", reviewText: rv ? rv.textContent.trim() : "", sheet: /كشف المكافآت/.test(V.innerText) }; });
    /* الحارس داخل rhApprove: نداء مباشر من غير المخوّل أو للشهر الجاري لا يصل للخادم */
    r.guard = await p.evaluate(async () => { window.__DB.calls.length = 0; await rhApprove(); await new Promise(r => setTimeout(r, 300)); return window.__DB.calls.filter(c => c[0] === "rpc" && c[1] === "reward_approve").length; });
    r.capCalls = await p.evaluate(() => window.__DB.calls.filter(c => c[0] === "rpc" && c[1] === "reward_approve_capacity").length);
    r.errs = errs; await p.screenshot({ path: `${OUT}/${k}.png` });
    if (r.state !== sc.want) fail.push(`${k}: الحالة ${r.state} والمتوقع ${sc.want}`);
    if (errs.length) fail.push(`${k}: أخطاء JS ${errs[0]}`);
    if (sc.want !== "approve" && r.guard) fail.push(`${k}: وصل الاعتماد للخادم من غير الحالة المسموحة`);
    if (sc.want === "wait" && (!r.waitDisabled || r.waitText !== "الاعتماد بعد نهاية الشهر")) fail.push(`${k}: زر الانتظار غير معطّل أو نصه مختلف`);
    if (sc.want === "review" && r.reviewText !== "مراجعة الكشف") fail.push(`${k}: نص المراجعة مختلف`);
    if (r.capCalls) fail.push(`${k}: نداء reward_approve_capacity ما زال يُرسل`);
    if (!r.sheet) fail.push(`${k}: الكشف غير ظاهر`);
    res[k] = r; await ctx.close();
  }
  console.log(JSON.stringify(res, null, 1)); await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("OK");
})();

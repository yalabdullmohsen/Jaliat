// v735: الحفظ البطيء والرد الضائع. تُشغَّل الدوال الفعلية من src/base/index.html
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = path.join(__dirname, "../.."), B = fs.readFileSync(path.join(R, "src/base/index.html"), "utf8"), rd = f => fs.readFileSync(path.join(R, f), "utf8");
const SRC = B.slice(B.indexOf("const closeForm = "), B.indexOf("const dis = ()"));
const mk = (sb = {}) => { const S = { form:null }, log = [], document = { querySelectorAll:() => [] };
  return { S, log, ...new Function("S", "closeDrawer", "document", "toast", "sb", "crypto", SRC + "; return { closeForm, saveOnce, formId, insNew, latest };")(S, () => { S.form = null; log.push("close"); }, document, m => log.push(m), sb, globalThis.crypto) }; };
test("رد متأخر لا يغلق نموذجًا آخر", () => { const x = mk(), A = {}, C = {}; x.S.form = C; assert.equal(x.closeForm(A), false); assert.equal(x.S.form, C); assert.equal(x.closeForm(C), true); assert.deepEqual(x.log, ["close"]); });
test("ضغطتان أثناء الحفظ: كتابة واحدة، وبعد الفشل تُتاح الإعادة", async () => { const x = mk(), F = {}; let n = 0; x.S.form = F; const go = () => x.saveOnce(F, async () => { n++; await new Promise(r => setTimeout(r, 5)); });
  await Promise.all([go(), go(), go()]); assert.equal(n, 1); await go(); assert.equal(n, 2); });
test("الإعادة بعد ضياع الرد: المعرّف نفسه، والسجل المحفوظ يرجع بدل تكراره", async () => { const db = new Map(), sb = { from:() => ({ insert:row => ({ select:() => ({ single:async () => db.has(row.id) ? { data:null, error:{ code:"23505" } } : (db.set(row.id, row), { data:row, error:null }) }) }), select:() => ({ eq:(_, id) => ({ maybeSingle:async () => ({ data:db.get(id) || null }) }) }) }) };
  const x = mk(sb), F = {}, a = await x.insNew("tasks", { id:x.formId(F), t:1 }), b = await x.insNew("tasks", { id:x.formId(F), t:1 }); assert.equal(db.size, 1); assert.equal(b.error, null); assert.equal(b.data, a.data); assert.notEqual(x.formId({}), F.nid);
  const c = await x.insNew("tasks", { id:x.formId(F), t:2 }); assert.equal(c.data, null); assert.equal(c.error.code, "ENJ_FIRST", "نموذج عُدّل بعد المحاولة الأولى لا يقول تم"); assert.equal(db.get(F.nid).t, 1); });
test("قراءة أقدم وصلت متأخرة تُهمل", () => { const x = mk(), a = x.latest("t"), b = x.latest("t"), c = x.latest("u"); assert.equal(a(), false); assert.equal(b(), true); assert.equal(c(), true); });
test("الشاشات تستعمل هذه الدوال: لا إغلاق غير مشروط بعد إنشاء مهمة أو حجز أو سؤال أو تصريح أو تعميم", () => {
  for (const [f, a, b] of [["add14.js", "async function taskSave0", "function tkXlsx"], ["add12.js", "async function bkSave1", "function bkErr"], ["add15.js", "async function qSend0", "linkOn("], ["add63.js", "async function permitIssue0", "function grantForm83"], ["add367.js", "async function circSend", "function circNo"]]) {
    const s = rd("src/modules/" + f), c = s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a))); assert.ok(c.length > 200, f); assert.ok(!/closeDrawer\(\)/.test(c), f); assert.match(c, /closeForm\(F\)/); } });
test("البوابة: رد حساب سابق يُهمل، والتبديل يصفّر بيانات كل الصفحات، وانتهاء الجلسة يبقي المسودة", async () => {
  const h = rd("portal.html"), src = h.slice(h.indexOf("const arMsg="), h.indexOf("return j};", h.indexOf("const arMsg=")) + 10); let S_ = "a", rel;
  const w = { get S_(){ return S_; } }, f = new Function("w", "fetch", "U", "K", "rpcSig", "logout", `with(w){${src};return {rpc,rpcAs,arMsg}}`);
  const X = f(w, () => new Promise(r => { rel = () => r({ ok:true, json:async () => ({ v:1 }) }); }), "", "", () => null, () => {});
  let got = 0; X.rpc("x", { p_s:"a" }).then(() => got++); S_ = "b"; rel(); await new Promise(r => setTimeout(r, 5)); assert.equal(got, 0, "رد الحساب السابق"); X.rpc("x", { p_s:"b" }).then(() => got++); rel(); await new Promise(r => setTimeout(r, 5)); assert.equal(got, 1);
  S_ = "a"; X.rpcAs("x", { p_s:"a" }).then(() => got++); S_ = "b"; rel(); await new Promise(r => setTimeout(r, 5)); assert.equal(got, 2, "المزامنة تنتهي دائمًا");
  assert.equal(X.arMsg("canceling statement due to statement timeout"), "تعذّر الاتصال، أعد المحاولة"); assert.equal(X.arMsg("اكتب الاسم"), "اكتب الاسم");
  for (const p of ["portal-khat.js", "portal-reclink.js", "portal-home.js", "portal-profile.js", "portal-cal.js", "portal-nav.js"]) assert.match(rd(p), /addEventListener\("pc:who"/, p);
  assert.match(h, /if\(ended\)LS\.s\("I",""\);else LS\.out\(\)/); const uj = new Function(h.slice(h.indexOf("const upJson="), h.indexOf(",upOk=")) + ";return upJson")(); for (const st of [500, 401, 429]) await assert.rejects(uj({ status:st, json:async () => ({ ok:false, msg:"تعذّر تجهيز الرفع" }) }), TypeError, "يُحفظ التسجيل ولا يسقط"); assert.equal((await uj({ status:200, json:async () => ({ ok:false, msg:"رفض" }) })).msg, "رفض");
  assert.match(h, /if\(isNet\(x\)\|\|x\.keep\)return qKeep\(blob,REC\)/); });
test("كل حفظ ينتظر الخادم يغلق نافذته وحدها (drawerNow)، لا ما فتحه الموظف بعدها", () => {
  const S = { form:null }, d = { hidden:false }, i = B.indexOf("const drawerNow = "), mkD = new Function("$", "closeDrawer", "let DRWN = 0; const open = () => { DRWN++; };" + B.slice(i, B.indexOf("\n", i)) + "; return { open, drawerNow };"), x = mkD(() => d, () => { d.hidden = true; });
  x.open(); const a = x.drawerNow(); x.open(); assert.equal(a(), false, "نافذة أخرى مفتوحة"); assert.equal(d.hidden, false); assert.equal(x.drawerNow()(), true); assert.equal(d.hidden, true);
  /* دوال تفتح نوافذها بنفسها أثناء العمل، أو تحرس الإغلاق بمطابقة النموذج */
  const OK = /async function (prSend0|pBulk|piBulkRun0|ocrRun)\b|S\.form\s*===\s*(F|form)\)|S\.form\?\.id === r\.id\)|S\.form\.id===r\.id\)|S\.form\.id === id\)/, bad = [];
  for (const f of [...fs.readdirSync(path.join(R, "src/modules")).filter(f => f.endsWith(".js") && f !== "add85.js").map(f => "src/modules/" + f), "src/base/index.html"]) { const s = rd(f);
    const c = s.replace(/`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?\*\//g, x => " ".repeat(x.length));
    for (const m of c.matchAll(/closeDrawer\(\)/g)) { let d = 0, k = m.index, head = "";
      while (--k > 0) { if (c[k] === "}") d++; else if (c[k] === "{") { if (d) d--; else { head = c.slice(Math.max(0, k - 160), k); if (/(=>|\))\s*$/.test(head) && /(async\s+)?(function[^{};]*|\([^(){}]*\)\s*=>|\b\w+\s*=>)\s*$/.test(head) && !/\b(if|for|while|catch|switch)\s*\([^{}]*\)\s*$/.test(head)) break; } } }
      if (k > 0 && /async\s+(function[^{};]*|\([^(){}]*\)\s*=>|\w+\s*=>)\s*$/.test(head) && /\bawait /.test(c.slice(k, m.index)) && !OK.test(head.slice(-120) + s.slice(k, m.index).slice(-60))) bad.push(f + ": " + s.slice(m.index - 60, m.index + 13).replace(/\s+/g, " ")); } }
  assert.deepEqual(bad, [], "استعمل const shut = drawerNow() قبل الانتظار ثم shut()"); });

test("كل إضافة: ضياع الرد ثم الإعادة سجل واحد، والرفض الحقيقي يبقى رفضًا", async () => {
  const src = B.slice(B.indexOf("const INS_ID = "), B.indexOf("const insOnce = ")), db = new Map(); let lose = 0, refuse = false, posts = 0;
  const net = async (u, o) => { const U = new URL(u); if (o.method === "GET") { const ids = U.searchParams.get("id").slice(4, -1).split(","); return new Response(JSON.stringify(ids.map(i => db.get(i)).filter(Boolean)), { status:200 }); }
    posts++; const L = [].concat(JSON.parse(o.body)); if (refuse) return new Response(JSON.stringify({ code:"42501" }), { status:403 }); if (L.some(x => db.has(x.id))) return new Response(JSON.stringify({ code:"23505" }), { status:409 }); L.forEach(x => db.set(x.id, x)); if (lose-- > 0) throw new TypeError("Failed to fetch"); return new Response(JSON.stringify(L), { status:201 }); };
  const f = new Function("readFetch", "crypto", src + "; return insSafe;")(net, globalThis.crypto), go = (tb, b, h = {}) => f(tb, tb + JSON.stringify(b), "https://x.test/rest/v1/" + tb + "?select=*" + (Array.isArray(b) ? "&columns=%22t%22" : ""), { method:"POST", body:JSON.stringify(b), headers:h });
  lose = 1; await assert.rejects(go("tasks", { t:1 })); let r = await go("tasks", { t:1 }, { accept:"application/vnd.pgrst.object+json" }); assert.equal(r.status, 201); assert.equal((await r.json()).t, 1); assert.equal(db.size, 1);
  r = await go("tasks", { t:1 }); assert.equal(r.status, 201); assert.equal(db.size, 2, "إضافة ثانية مقصودة بعد النجاح");
  lose = 1; await assert.rejects(go("wq_notify", [{ t:2 }, { t:3 }])); r = await go("wq_notify", [{ t:2 }, { t:3 }]); assert.equal((await r.json()).length, 2); assert.equal(db.size, 4);
  refuse = true; r = await go("kb_items", { t:4 }); assert.equal(r.status, 403); r = await go("kb_items", { t:4 }); assert.equal(r.status, 403); refuse = false; assert.equal(db.size, 4);
  /* ضياع القراءة بعد 409، وجلسة منتهية ثم دخول، وإلغاء السجل ثم إعادته */
  const real = f, n0 = db.size; let cut = 1; const net2 = async (u, o) => { if (o.method === "GET" && cut-- > 0) throw new TypeError("Failed to fetch"); return net(u, o); }, f2 = new Function("readFetch", "crypto", src + "; return insSafe;")(net2, globalThis.crypto), g2 = b => f2("tasks", "tasks" + JSON.stringify(b), "https://x.test/rest/v1/tasks?select=*", { method:"POST", body:JSON.stringify(b), headers:{} });
  lose = 1; await assert.rejects(g2({ t:6 })); await assert.rejects(g2({ t:6 })); r = await g2({ t:6 }); assert.equal(r.status, 201); assert.equal(db.size, n0 + 1, "انقطاع القراءة لا يعيد التكرار");
  lose = 1; await assert.rejects(go("tasks", { t:7 })); refuse = true; await go("tasks", { t:7 }); refuse = false; await go("tasks", { t:7 }); assert.equal(db.size, n0 + 2, "رفض مؤقت بعد الحفظ لا يعيد التكرار");
  const srcAll = B.slice(B.indexOf("const INS = new Map()"), B.indexOf("const authFetch = ")), h = new Function("readFetch", "crypto", srcAll + "; return insOnce;")(async (u, o) => o.method === "PATCH" ? new Response("[]", { status:200 }) : net(u, o), globalThis.crypto), U1 = "https://x.test/rest/v1/bookings?select=*", o1 = { method:"POST", body:JSON.stringify({ t:8 }), headers:{} };
  lose = 1; await assert.rejects(h(U1, o1)); const id8 = [...db.values()].find(x => x.t === 8).id; await h("https://x.test/rest/v1/bookings?id=eq." + id8, { method:"PATCH", body:"{}", headers:{} }); await h(U1, o1); assert.equal([...db.values()].filter(x => x.t === 8).length, 2, "سجل أُلغي ثم أُعيد: سجل جديد لا الملغى");
  await go("comments", { t:5 }); assert.ok(db.has(undefined), "جدول معرّفه رقم من الخادم يمر كما هو"); });

/* v253: DATA-05 (فحص ما قبل تصدير كشف المكافآت)، UX-01 (نافذة تأكيد موحدة بدل confirm)، SEC-09 (SRI للمكتبات الخارجية) */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "../.."), MOD = path.join(ROOT, "src/modules"), read = f => fs.readFileSync(path.join(MOD, f), "utf8");

/* بيئة اصطناعية لوحدة add253 */
function env(o = {}){
  const ctx = { console, Promise, Map, Set, String, Number, Array, Object, Date, JSON, RegExp, Math,
    window:{ addEventListener(){} }, document:{ querySelector:() => null },
    S:{ admin:o.admin ?? true, perms:["fin_export"], me:{ name:"موظف" } }, TODAY:o.today || "2026-12-20",
    RH:{ loaded:true, complete:o.rhComplete ?? true, m:"2026-11", rows:o.rows || [], kb:new Map(o.kb || []) },
    SERM_SINCE:"2026-12-01", srPendingReward:r => r.src === "khatib", srIssues:() => o.issues || [],
    SR:{ loaded:true, ok:o.srOk ?? true, rows:new Map((o.sermons || []).map(r => [r.fri + "|" + r.kh_id, r])) },
    FG:{ list:[] }, logs:[], toast(){}, logErr(){}, rhLoad: async () => {},
    ibanOk: v => /^KW\d{2}[A-Z]{4}[A-Z0-9]{22}$/.test(String(v || "")) || String(v || "").startsWith("•••• "),
    canFinExport: () => true, monLabel: ym => ym, fmt: d => d, ymOf:(y, m) => `${y}-${String(m + 1).padStart(2, "0")}`, srMonth: () => [2026, 11],
    fridays(y, m){ const out = []; const d = new Date(Date.UTC(y, m, 1)); while (d.getUTCMonth() === m) { if (d.getUTCDay() === 5) out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); } return out; },
    srSheet: () => o.sheet || [], icon: () => "", esc: s => String(s),
    sbAll: async t => t === "sermon_corrections" ? { data:o.corr || [], complete:true } : { data:[], complete:true },
    rpcList: async () => ({ data:o.gaps || [] }), rhXls: async () => {}, srXls: async () => {}, sb:{ rpc: async (fn, a) => { ctx.logs.push([fn, a]); return {}; } } };
  vm.createContext(ctx); vm.runInContext(read("add241.js").split("\n").filter(l => !/^document\./.test(l)).join("\n"), ctx);
  vm.runInContext(read("add253.js"), ctx); return ctx;
}
const IB = "KW81CBKU0000000000001234560101";

test("DATA-05: كشف سليم لا يُمنع", async () => {
  const c = env({ rows:[{ month:"2026-11", cid:"1", name:"أ" }], kb:[["1", { iban:IB }]], sheet:[{ pid:"1", name:"أ" }], sermons:["2026-12-04", "2026-12-11", "2026-12-18"].map(f => ({ fri:f, kh_id:"k" })) });
  assert.deepEqual(await c.xpCheck("rh", "2026-11"), []);
  assert.deepEqual(await c.xpCheck("sr", "2026-12"), []);
});

test("DATA-05: آيبان غير صالح، جلب ناقص، تصحيح معلّق، فجوة شهر سابق، وجمعة بلا تسجيل", async () => {
  const c = env({ rhComplete:false, rows:[{ month:"2026-11", cid:"1", name:"أحمد" }, { month:"2026-11", cid:"2", name:"خالد" }], kb:[["1", { iban:IB }], ["2", { iban:"KW12" }]],
    corr:[{ snapshot:{ fri:"2026-11-07" } }, { snapshot:{ fri:"2026-10-31" } }], gaps:[{ ym:"2026-09", status:"غير محسوم: لا سجلات ولا مراجعة" }, { ym:"2026-08", status:"محسوم: لا خطب" }, { ym:"2026-12", status:"لم يُستورد بعد" }] });
  const I = await c.xpCheck("rh", "2026-11"), T = I.map(x => x.t).join(" | ");
  assert.equal(I.length, 4, T);
  assert.match(T, /جلب ناقص/); assert.match(T, /خطيب واحد بلا آيبان صالح/); assert.match(T, /طلب تصحيح خطب معلق لهذا الشهر/); assert.match(T, /فجوة في سجل المكافآت قبل هذا الشهر \(شهر واحد\)/);
  assert.match(I[1].d, /خالد/);
  const c2 = env({ sheet:[{ pid:"", name:"بلا رقم" }], sermons:[{ fri:"2026-12-04", kh_id:"k" }] });
  const T2 = (await c2.xpCheck("sr", "2026-12")).map(x => x.t).join(" | ");
  assert.match(T2, /جُمع مضت بلا أي تسجيل خطب \(جمعتان\)/); assert.match(T2, /بلا آيبان صالح/);
  const T3 = (await env({ srOk:false, issues:[{ t:"تكرار", d:"" }], gaps:[{ ym:"2026-09", status:"غير محسوم" }], sermons:["2026-12-04", "2026-12-11", "2026-12-18"].map(f => ({ fri:f, kh_id:"k" })) }).xpCheck("sr", "2026-12")).map(x => x.t).join(" | ");
  assert.equal(T3, "جلب ناقص لسجلات الخطب | تكرار", "الجلب الناقص يمنع، وفجوات ما قبل بدء النظام لا تمنع كشفًا بعده");
});

test("DATA-05: سبب المسودة يُسجَّل عبر fin_export_log (80 حرفًا) وعدد المشكلات", async () => {
  const c = env(); vm.runInContext('XP.why = "اعتماد عاجل بطلب المدير"; XP.issues = [1, 2, 3];', c);
  assert.equal(await c.xpLogDraft("rh"), true);
  assert.deepEqual(JSON.parse(JSON.stringify(c.logs)), [["fin_export_log", { p_scope:"draft:rh:اعتماد عاجل بطلب المدير", p_rows:3 }]]);
  assert.equal(vm.runInContext("xpCanDraft()", c), true);
  const c2 = env({ admin:false }); assert.equal(vm.runInContext("xpCanDraft()", c2), false, "المسودة للمدير المخوّل فقط");
  const s = read("add253.js"); assert.match(s, /maxlength="60"/); assert.match(s, /rhXls = function\(\)\{ return xpExport\("rh"/); assert.match(s, /function srXls\(\)\{[^\n]*const \[y, m\] = srMonth\(\); return xpExport\("sr"/);
});

test("UX-01: لا confirm() للمتصفح في الوحدات؛ uiConfirm بديلها (11 موضعًا)", () => {
  const files = fs.readdirSync(MOD).filter(f => f.endsWith(".js")); let n = 0;
  for (const f of files) { const s = read(f).replace(/\/\*[\s\S]*?\*\//g, ""); assert.ok(!/(^|[^\w.])(window\.)?confirm\(/.test(s.replace(/uiConfirm\(/g, "")), f + ": confirm() مباشر"); n += (s.match(/uiConfirm\(/g) || []).length; }
  assert.ok(n >= 11, "uiConfirm: " + n);
  const u = read("add253.js");
  assert.match(u, /showModal\(\)/); assert.match(u, /aria-labelledby/); assert.match(u, /btn-danger/); assert.match(u, /b\.value === "cancel"/, "الخطر: التركيز على إلغاء");
  assert.match(read("add253.css"), /dialog\.ucf \.ucf-a \.btn\.btn-danger\{background:var\(--color-danger\)/);
  assert.match(read("add240.js"), /guard\(ev, \(\) => el\.click\(\)\)/, "إعادة الإجراء بعد الموافقة");
});

test("SEC-09: بصمات SRI للمكتبات المرقّمة على jsdelivr/npm، وcrossorigin، ولا بصمات مخمّنة لـcdnjs", () => {
  const a11 = read("add11.js"), map = Object.fromEntries([...a11.matchAll(/"(https:\/\/cdn\.jsdelivr\.net\/npm\/[^"]+)": "(sha384-[A-Za-z0-9+/]{64})"/g)].map(m => [m[1], m[2]]));
  const all = fs.readdirSync(MOD).filter(f => f.endsWith(".js")).map(read).join("\n") + fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8");
  for (const u of new Set(all.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/[^"'`\s]+@\d[^"'`\s]*\.js/g))) assert.ok(map[u], "بلا SRI: " + u);
  assert.ok(!/cdnjs\.cloudflare\.com[^"]*": "sha/.test(a11), "لا بصمة لـcdnjs بلا تحقق من المصدر");
  assert.match(a11, /s\.integrity = h; s\.crossOrigin = "anonymous"/);
  assert.match(read("add3.js"), /tesseract\.min\.js"; sriApply\(s\)/); assert.match(read("add6.js"), /msal-browser\.min\.js"; sriApply\(s\)/);
  const base = fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8");
  assert.match(base, /supabase\.js" integrity="sha384-0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o" crossorigin="anonymous"/);
  assert.equal(map["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"], "sha384-0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o");
});

// v248: سياسة التخزين المحلي (add248.js للنظام، portal-ls.js للبوابة، sw.js): لا مسودة لحقل محظور، العزل بين المستخدمين والأقسام،
// المسح عند الخروج وتبديل الحساب، وعامل الخدمة لا يخزّن ردود البيانات.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "..", "..");
const LSP = require(path.join(ROOT, "src/modules/add248.js"));
const PLS = require(path.join(ROOT, "portal-ls.js"));

class Mem { constructor(o){ this.m = new Map(Object.entries(o || {})); } get length(){ return this.m.size; } key(i){ return [...this.m.keys()][i] ?? null; }
  getItem(k){ return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v){ this.m.set(k, String(v)); } removeItem(k){ this.m.delete(k); } keys(){ return [...this.m.keys()]; } }
/* قيم اختبار وهمية (tools/pii_allow.txt) */
const IBAN = "KW00TEST0000000000000000000000", CID = "299012345678";

test("لا مسودة لحقل محظور: الآيبان والمدني والهاتف والبريد والمبالغ وكلمة المرور", () => {
  const fields = [{ k: "f-comm" }, { k: "f-lect", label: "اسم المحاضر" }, { k: "f-date", type: "date" }, { k: "x0", label: "رقم الهاتف" }, { k: "x1", label: "الرقم المدني" },
    { k: "f-phone", type: "text" }, { k: "x2", type: "tel" }, { k: "x3", type: "email" }, { k: "x8", label: "رقم الجوال" }, { k: "x4", label: "المبلغ (د.ك)" }, { k: "x5" }, { k: "x6" }, { k: "x7", ac: "email" }, { k: "f-note" }];
  const vals = { "f-comm": "الإندونيسية", "f-lect": "الشيخ تجريبي", "f-date": "2026-12-10", x0: "1", x1: CID, "f-phone": "99991234", x2: "1", x3: "a@b.co",
    x8: "2", x4: "20", x5: IBAN.toLowerCase(), x6: "٢٩٩٠١٢٣٤٥٦٧٨", x7: "z", "f-note": "اتصل على 99991234 أو " + CID + " ثم راجع" };
  const out = LSP.scrubDraft({ title: "نشاط جديد", view: "acts", fields }, vals);
  assert.deepEqual(out, { "f-comm": "الإندونيسية", "f-lect": "الشيخ تجريبي", "f-date": "2026-12-10", "f-note": "اتصل على ••• أو ••• ثم راجع" });
  assert.equal(LSP.fieldBlocked({ k: "f-doc", value: "2611-7001" }), false, "رقم الكتاب والتاريخ ليسا حساسين");
  assert.equal(LSP.fieldBlocked({ k: "hotel" }), false);
});

test("النماذج الحساسة لا تُحفظ مسوداتها إطلاقًا", () => {
  for (const title of ["قيمة مكافأة الخطبة", "مراجعة البيانات البنكية", "تغيير كلمة المرور", "طلب إنشاء حساب", "تعديل بيانات المستفيد · س", "مفتاح سكربت سهل"])
    assert.equal(LSP.scrubDraft({ title, fields: [{ k: "f-note" }] }, { "f-note": "نص" }), null, title);
  for (const view of ["awards", "rewards", "khatib_bank", "users", "finance_gap"]) assert.equal(LSP.formBlocked({ view }), true, view);
  assert.equal(LSP.formBlocked({ title: "إضافة جالية", fields: [{ k: "u-pass", type: "password" }] }), true, "حقل كلمة مرور يحظر النموذج");
  assert.equal(LSP.formBlocked({ title: "إضافة جالية", fields: [{ k: "ib-iban" }] }), true, "حقل آيبان يحظر النموذج");
  assert.equal(LSP.formBlocked({ title: "إضافة جالية", view: "comms", fields: [{ k: "f-name" }] }), false);
  const o = LSP.scrubObj({ comm: "س", phone: "1", acts: [{ lect: "ش", civil: CID, mob: "99991234", files: ["a"] }], note: "a@b.co", start: "2026-12-10" });
  assert.deepEqual(o, { comm: "س", acts: [{ lect: "ش" }], start: "2026-12-10" });
});

test("المفتاح يتضمن المستخدم والقسم، ولا مفتاح بلا مستخدم", () => {
  const a = LSP.key("d", "u1", "com_m", "tx240:d:x"), b = LSP.key("d", "u2", "com_m", "tx240:d:x"), c = LSP.key("d", "u1", "com_w", "tx240:d:x");
  assert.ok(a !== b && a !== c && b !== c);
  assert.deepEqual(LSP.parse(a), { scope: "d", uid: "u1", dept: "com_m", name: "tx240:d:x" });
  assert.equal(LSP.key("d", "", "com_m", "x"), null); assert.equal(LSP.key("z", "u1", "com_m", "x"), null);
});

test("خطة الخروج: المسودات والكاش ورموز Microsoft تُمسح، وإعدادات العرض تبقى", () => {
  const now = Date.now(), ks = ["jl8:d:u1:com_m:tx240:d:a", "jl8:c:u1:com_m:x", "jl8:p:u1:com_m:tx240:t", "jl8:d:u2:com_m:jal9:draft", "jal9:draft", "tx240:d:old", "enjaz-c1-u1",
    "msal.token.keys.abc", "u-login.windows.net-idtoken", "jal9:ms-acct:u1", "jal9:theme", "jl8-owner", "pc-lang"];
  const rm = LSP.plan(ks, { mode: "logout", now });
  assert.deepEqual(rm.sort(), ["enjaz-c1-u1", "jal9:draft", "jal9:ms-acct:u1", "jl8:c:u1:com_m:x", "jl8:d:u1:com_m:tx240:d:a", "jl8:d:u2:com_m:jal9:draft", "msal.token.keys.abc", "tx240:d:old", "u-login.windows.net-idtoken"].sort());
});

test("خطة تبديل الحساب: كل مفاتيح المستخدم السابق تُمسح، ومفاتيح الحالي وإعدادات الجهاز تبقى", () => {
  const ks = ["jl8:p:u1:com_m:tx240:t", "jl8:p:u2:com_m:tx240:t", "jl8:d:u2:com_m:x", "jl-pins230:u1", "jl-pins230:u2", "jl-rb:u1", "jl-last-seen:u1", "jl-last-seen:u2",
    "start91:u1", "enjaz-c1-u1", "navf", "pal-recent", "wa-seen", "tx240:t", "jal9:sort", "jal9:theme", "tour-x", "pc-lang", "jl8-owner"];
  const rm = LSP.plan(ks, { mode: "switch", uid: "u2" }).sort();
  assert.deepEqual(rm, ["enjaz-c1-u1", "jal9:sort", "jl-last-seen:u1", "jl-pins230:u1", "jl-rb:u1", "jl8:d:u2:com_m:x", "jl8:p:u1:com_m:tx240:t", "navf", "pal-recent", "start91:u1", "tx240:t", "wa-seen"].sort());
});

test("مدة البقاء القصوى: مسودة أقدم من 3 أيام وكاش أقدم من 14 يومًا يُحذفان", () => {
  const now = Date.now(), st = { "jl8:d:u1:-:a": LSP.wrap("d", 1, now - 4 * 864e5), "jl8:d:u1:-:b": LSP.wrap("d", 1, now - 864e5), "jl8:c:u1:-:c": LSP.wrap("c", 1, now - 15 * 864e5), "jl8:p:u1:-:p": LSP.wrap("p", 1, 0) };
  assert.deepEqual(LSP.plan(Object.keys(st), { mode: "expire", now, get: k => st[k] }).sort(), ["jl8:c:u1:-:c", "jl8:d:u1:-:a"]);
  assert.equal(LSP.unwrap("d", st["jl8:d:u1:-:b"], now), 1);
});

/* تشغيل add248 في بيئة متصفح مصغّرة: مستخدم أ يكتب ويخرج، مستخدم ب يدخل فلا يرى شيئًا */
function boot(store){
  const code = fs.readFileSync(path.join(ROOT, "src/modules/add248.js"), "utf8");
  const listeners = []; const ss = new Mem();
  const ctx = { console, Date, JSON, Math, Map, Object, Array, String, Number, RegExp, Promise, setTimeout, clearTimeout,
    localStorage: store, sessionStorage: ss, indexedDB: { deleted: [], deleteDatabase(n){ this.deleted.push(n); } },
    document: { addEventListener: (t, f, c) => listeners.push([t, f]), querySelector: () => null, getElementById: () => null } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(`var S = { me: null, view: "home" }; var jlSec = () => S.me ? S.me.dept : "-";
    var LS = { get(k, d){ const v = localStorage.getItem("jal9:" + k); return v === null ? d : JSON.parse(v); }, set(k, v){ localStorage.setItem("jal9:" + k, JSON.stringify(v)); }, del(k){ localStorage.removeItem("jal9:" + k); } };
    var wsLS = { get(k, d){ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }, set(k, v){ localStorage.setItem(k, JSON.stringify(v)); } };
    var started = []; var start = async function(s){ S.me = { id: s.user.id, dept: s.dept || "com_m" }; started.push(s.user.id); };
    var showLogin = function(){ S.me = null; }; var hookOn = function(){};
    ${code}`, ctx);
  const login = async (id, dept) => { vm.runInContext("LSP", ctx).onLogin(id); await vm.runInContext("start", ctx)({ user: { id }, dept }); };
  const logout = () => { const ev = { target: { closest: s => s === "#logout" ? {} : null } }; listeners.filter(l => l[0] === "click").forEach(l => l[1](ev)); vm.runInContext("LSP.onLogout(); showLogin()", ctx); };
  return { ctx, ss, login, logout, run: s => vm.runInContext(s, ctx) };
}

test("المتصفح: مسودة المستخدم أ تُمسح بخروجه، وإعداداته لا يراها ب وتُمسح بدخوله", async () => {
  const st = new Mem({ "jal9:draft": JSON.stringify({ at: Date.now(), v: { comm: "قديم" } }), navf: JSON.stringify({ acts: 3 }) });
  const B = boot(st);
  await B.login("uA", "com_m");
  assert.equal(st.getItem("jal9:draft"), null, "مسودة قديمة بلا صاحب معروف تُحذف");
  B.run(`LS.set("draft", { at: Date.now(), v: { comm: "الإندونيسية", phone: "99991234", note: "${CID}" } }); LS.set("sort", { k: "d", asc: false }); wsLS.set("jl-pins230:uA", ["acts"]);`);
  const dk = st.keys().find(k => k.startsWith("jl8:d:uA:com_m:"));
  assert.ok(dk, "المسودة بمفتاح المستخدم والقسم");
  assert.doesNotMatch(st.getItem(dk), /99991234|299012345678/, "لا هاتف ولا رقم مدني في المسودة");
  assert.equal(JSON.stringify(B.run(`wsLS.get("navf", {})`)), '{"acts":3}', "تبنّي استعمال القائمة القديم لنفس المستخدم");
  assert.equal(st.getItem("navf"), null);
  /* القسم الآخر لنفس المستخدم لا يرى مسودة هذا القسم */
  B.run(`S.me.dept = "com_w"`); assert.equal(B.run(`LS.get("draft", null)`), null); B.run(`S.me.dept = "com_m"`);
  assert.equal(B.run(`LS.get("draft", null)`).v.comm, "الإندونيسية");
  B.ss.setItem("jal9:chat", "[1]"); st.setItem("enjaz-c1-uA", "{}"); st.setItem("msal.account.keys", "[]");
  B.logout();
  assert.equal(st.keys().filter(k => /^jl8:[dc]:/.test(k)).length, 0, "لا مسودات ولا كاش بعد الخروج");
  assert.equal(st.getItem("enjaz-c1-uA"), null); assert.equal(st.getItem("msal.account.keys"), null); assert.equal(B.ss.getItem("jal9:chat"), null);
  assert.ok(st.keys().some(k => k.startsWith("jl8:p:uA:")), "إعدادات العرض تبقى لصاحبها");
  /* ب يدخل على الجهاز نفسه */
  await B.login("uB", "com_m");
  assert.equal(st.keys().filter(k => /uA/.test(k)).length, 0, "لا يبقى أي مفتاح للمستخدم أ");
  assert.equal(B.run(`LS.get("draft", null)`), null); assert.equal(JSON.stringify(B.run(`LS.get("sort", { k: "n", asc: true })`)), '{"k":"n","asc":true}');
  assert.equal(B.run(`wsLS.get("jl-pins230:uB", null)`), null);
  assert.deepEqual([...B.ctx.indexedDB.deleted], ["enjaz-od"], "مجلد OneDrive المختار للمستخدم السابق يُنسى");
});

test("المتصفح: تبديل الحساب بلا خروج (انتهاء الجلسة ثم دخول آخر) يمسح مسودات الأول", async () => {
  const st = new Mem(); const B = boot(st);
  await B.login("uA"); B.run(`LS.set("draft", { at: Date.now(), v: { comm: "س" } })`);
  B.run(`S.me = null`); await B.login("uB");
  assert.equal(st.keys().filter(k => k.includes(":uA:")).length, 0); assert.equal(st.getItem("jl8-owner"), "uB");
  assert.equal(B.run(`LS.get("draft", null)`), null);
});

test("البوابة: لا رقم مدني ولا ملفات، مفتاح بهوية المنسق، والمسح عند الخروج والتبديل", () => {
  const st = new Mem({ "pc-civ": CID, "pc-la": "a1", "pc-draft-x": JSON.stringify({ v: 1, org: "قديم" }) });
  const L = PLS.make(st);
  assert.equal(st.getItem("pc-civ"), null, "الرقم المدني المحفوظ قديمًا يُحذف"); L.s("civ", CID); assert.equal(st.getItem("pc-civ"), null); assert.equal(L.g("civ"), "");
  const A = { ok: true, comm: "الإندونيسية", me: { name: "منسق أ", role: "منسق", phone: "99991234", email: "a@b.co" } };
  assert.equal(L.g("draft-x"), "", "لا شيء قبل معرفة المنسق");
  L.who(A);
  assert.match(L.g("draft-x"), /قديم/, "تبنّي مسودة الجهاز القديمة لأول منسق"); assert.equal(L.g("la"), "a1");
  L.s("sr:الإندونيسية", JSON.stringify({ key: "k1", attend: 20, files: [{ path: "p/1" }], media: [{ path: "m" }], issues: "اتصل " + CID, at: 1 }));
  const raw = st.getItem(st.keys().find(k => k.includes(":sr:")));
  assert.doesNotMatch(raw, /p\/1|media|299012345678/); assert.match(raw, /اتصل •••/); assert.match(L.g("sr:الإندونيسية"), /"attend":20/);
  L.s("I", JSON.stringify({ t: "tok", I: A })); assert.doesNotMatch(st.getItem("pc-I"), /99991234|a@b\.co/, "نسخة العمل دون اتصال بلا هاتف ولا بريد");
  L.s("tus:abc", JSON.stringify({ token: "t" })); L.s("s", "tok");
  L.out();
  assert.equal(st.getItem("pc-I"), null); assert.equal(st.getItem("pc-s"), null);
  assert.equal(st.keys().filter(k => /:(draft-|sr:|src:|tus:)/.test(k)).length, 0, "لا مسودات بعد الخروج");
  assert.ok(st.keys().some(k => /^pc-u:[^:]+:la$/.test(k)), "تفضيل الدرس يبقى لصاحبه");
  /* منسق آخر على نفس المتصفح */
  const L2 = PLS.make(st); L2.who({ ok: true, comm: "الهندية", me: { name: "منسق ب", role: "منسق" } });
  assert.equal(L2.g("la"), ""); assert.equal(L2.g("draft-x"), "");
  assert.equal(st.keys().filter(k => k.startsWith("pc-u:") && !k.startsWith("pc-u:" + L2.id() + ":")).length, 0, "لا مفاتيح للمنسق السابق");
});

test("البوابة: مسودة منتهية (أقدم من 3 أيام) لا تُستعاد", () => {
  const st = new Mem(); const L = PLS.make(st); L.who({ ok: true, comm: "س", me: { name: "م" } });
  st.setItem("pc-u:" + L.id() + ":draft-q", JSON.stringify({ _t: Date.now() - 4 * 864e5, v: "{}" }));
  assert.equal(L.g("draft-q"), ""); assert.equal(PLS.make(st) && st.getItem("pc-u:" + L.id() + ":draft-q"), null);
});

test("فحص القيم الحساسة متطابق في النظام والبوابة", () => {
  for (const v of [IBAN, CID, "٢٩٩٠١٢٣٤٥٦٧٨", "99991234", "+96599991234", "a@b.co", "2026-12-10", "2611-7001", "الشيخ", "12345", ""]) assert.equal(LSP.badValue(v), PLS.badValue(v), v);
  for (const v of ["اتصل 99991234", "الآيبان " + IBAN + " والمدني ٢٩٩٠١٢٣٤٥٦٧٨", "بلا شيء 2026-12-10"]) assert.equal(LSP.redact(v), PLS.redact(v), v);
});

test("البوابة تحمّل السياسة قبل سكربتها، وتستدعيها عند الدخول والخروج", () => {
  const h = fs.readFileSync(path.join(ROOT, "portal.html"), "utf8");
  assert.ok(h.indexOf('src="portal-ls.js') > 0 && h.indexOf('src="portal-ls.js') < h.indexOf("const LS=PLS.make(localStorage)"));
  assert.match(h, /LS\.who\(j\)/); assert.match(h, /function logout\(switching=false\)\{[^}]*LS\.out\(\)/);
  assert.doesNotMatch(h, /localStorage\.getItem\("pc-"\+k\)/, "لا وصول مباشر قديم");
});

/* عامل الخدمة: الأصول الثابتة فقط */
function swRun(){
  const code = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), H = {}, puts = [];
  const resp = (cc) => ({ ok: true, type: "basic", headers: { get: k => k === "cache-control" ? cc || "" : "" }, clone(){ return this; } });
  const ctx = { URL, Promise, console, location: { origin: "https://enjaz.example" },
    self: { addEventListener: (t, f) => { H[t] = f; }, registration: { scope: "https://enjaz.example/" }, skipWaiting(){}, clients: { claim(){} } },
    caches: { open: async () => ({ put: (k) => puts.push(typeof k === "string" ? k : k.url), match: async () => null }), match: async () => null, keys: async () => [] },
    fetch: async (q) => resp(q && q.cc) };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  const ev = (url, hdr, extra) => { let r = null; const q = { url, method: "GET", mode: "cors", headers: { has: k => !!(hdr || {})[k] }, ...(extra || {}) };
    H.fetch({ request: q, respondWith: p => { r = p; }, waitUntil(){} }); return r; };
  return { ev, puts };
}
test("sw.js: لا يعترض Supabase ولا ردود البيانات، ويخزّن الأصول الثابتة فقط", async () => {
  const { ev, puts } = swRun();
  assert.equal(ev("https://nybuospfwbbtejvjivhd.supabase.co/rest/v1/acts?select=*", { authorization: 1, apikey: 1 }), null);
  assert.equal(ev("https://enjaz.example/rest/v1/acts"), null);
  assert.equal(ev("https://enjaz.example/seed.gz"), null);
  assert.equal(ev("https://enjaz.example/brand/x.json", { authorization: 1 }), null);
  assert.equal(ev("https://enjaz.example/sw.js?t=1"), null);
  const r = ev("https://enjaz.example/brand/ui.css"); assert.ok(r, "الأصل الثابت يُخدم من الكاش/الشبكة"); await r; await new Promise(s => setTimeout(s, 5));
  assert.ok(puts.includes("https://enjaz.example/brand/ui.css"));
  const n = puts.length; const r2 = ev("https://enjaz.example/brand/y.css", null, { cc: "no-store" }); await r2; await new Promise(s => setTimeout(s, 5));
  assert.equal(puts.length, n, "رد no-store لا يُخزَّن");
  assert.match(fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), /const C='jaliyat-v\d+'/, "رقم الكاش موجود");
});

test("v293: محادثات المساعد وسجله تُحذف عند الخروج وتبديل المستخدم", () => {
  const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "../../src/modules/add248.js"), "utf8");
  assert.ok(/\(\^\|:\)ia-\(h\|log\):/.test(src), "نمط ia-h/ia-log في LEG_PRIV");
  const re = /(^|:)ia-(h|log):/;
  for (const k of ["ia-h:u1", "ia-log:u1", "jl:p:u1:ia-h:u1"]) assert.ok(re.test(k), k);
  assert.ok(!re.test("ia-w") && !re.test("ia-mic-ok"));
});

test("الدخول والخروج في النظام يمران بسياسة التخزين", () => {
  const m = f => fs.readFileSync(path.join(ROOT, "src/modules", f), "utf8");
  assert.match(m("add81.js"), /async function start\(session\)\{[\s\S]*?LSP\.onLogin\(id\)[\s\S]*?await startUser\(session\)/);
  assert.match(m("add22.js"), /function showLogin\(msg\)\{ try \{ LSP\.onLogout\(\); \}/);
});

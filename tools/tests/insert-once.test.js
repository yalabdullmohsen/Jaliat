// v720: إدراجان متطابقان متتاليان يُرسلان مرة، والحفظ والقراءة والحذف ثم الإدراج من جديد كما هي. و«حذف/تعديل بلا صف» لا يُقال عنه نجاح
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), M = path.join(__dirname, "../../src/modules");
const src = fs.readFileSync(path.join(__dirname, "../../src/base/index.html"), "utf8"), cut = src.slice(src.indexOf("const INS = new Map()"), src.indexOf("const authFetch = "));
const make = () => { const sent = []; const f = new Function("readFetch", cut + "; return insOnce;")((u, o) => { sent.push(o.method + " " + o.body); return new Promise(r => setTimeout(() => r(new Response('[{"id":' + sent.length + "}]", { status:201 })), 5)); }); return { f, sent }; };
const P = (body, m = "POST", h = {}) => ({ method:m, body, headers:h }), U = "https://x.supabase.co/rest/v1/";
test("ضغطتان: طلب واحد وردّ واحد للاثنين", async () => { const { f, sent } = make(), [a, b] = await Promise.all([f(U + "acts", P("{1}")), f(U + "acts", P("{1}"))]); assert.equal(sent.length, 1); assert.deepEqual(await a.json(), await b.json()); await f(U + "acts", P("{1}")); assert.equal(sent.length, 1); });
test("محتوى مختلف، ودوال الخادم، والحفظ فوق الموجود: كلها تُرسل", async () => { const { f, sent } = make(); await f(U + "acts", P("{1}")); await f(U + "acts", P("{2}")); for (let i = 0; i < 2; i++) { await f(U + "rpc/row_save", P("{}")); await f(U + "settings", P("{}", "POST", { Prefer:"resolution=merge-duplicates" })); await f(U + "notif_prefs?on_conflict=user_id", P("{}")); } assert.equal(sent.length, 8); });
test("حذف السجل ثم إدراجه من جديد يُرسل", async () => { const { f, sent } = make(); await f(U + "wq_notify", P("{1}")); await f(U + "wq_notify?wq_id=eq.1", P(undefined, "DELETE")); await f(U + "wq_notify", P("{1}")); assert.equal(sent.length, 3); });
test("كل حذف أو إلغاء بيد الموظف يتأكد أنه أصاب صفًا", () => {
  const free = /from\("(wq_notify|notifications|settings|push_subs)"\)/, bad = [];
  for (const f of fs.readdirSync(M).filter(x => x.endsWith(".js"))) for (const m of fs.readFileSync(path.join(M, f), "utf8").matchAll(/(.{12})sb\.from\("[a-z_]+"\)\.delete\([^;]*;/g)) if (!/dbHit\($/.test(m[1]) && !free.test(m[0]) && !/\? $/.test(m[1])) bad.push(f + ": " + m[0].slice(0, 90));
  assert.deepEqual(bad, []); });

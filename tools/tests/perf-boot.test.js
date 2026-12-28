// v236 (المسار I، الأداء): تحسينات add236 لا تغيّر النتائج. القياس الكامل: node tools/perf/boot.js 3 5000
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const MOD = path.join(__dirname, "..", "..", "src", "modules"), SRC = fs.readFileSync(path.join(MOD, "add236.js"), "utf8");

function sandbox(extra = {}){
  const listeners = [];
  const ctx = { S:{ E:undefined, view:"acts", f:{}, sort:{ k:"n", asc:true } }, Proxy, Map, JSON, Date, Promise, Error, Object, Array, Math, Infinity,
    document:{ addEventListener:(t, f) => listeners.push(f) }, window:{}, localStorage:{}, afterRender(){}, hookOn(){}, hookRun(){}, render(){ ctx.renders++; }, renders:0, listeners, ...extra };
  vm.createContext(ctx); vm.runInContext(SRC, ctx); return ctx;
}

test("طبقات clash المعروفة فقط (add76 وadd203)؛ أي طبقة جديدة تراجع شرط «المسجد نفسه» في add203", () => {
  const files = fs.readdirSync(MOD).filter(f => /^add\d+\.js$/.test(f) && /(^|[^.\w])(clash\s*=\s*function|function clash(Base)?\s*\()/m.test(fs.readFileSync(path.join(MOD, f), "utf8")));
  assert.deepEqual(files.sort(), ["add203.js", "add76.js"]);
  /* شرط «المسجد نفسه» صار في أول clash داخل add203 (دُمج غلاف add236 في D-02) */
  assert.match(fs.readFileSync(path.join(MOD, "add203.js"), "utf8"), /function clash\(a, b\)\{ if \(!a \|\| !b \|\| !mosKin\(a\.mosque, b\.mosque\)\) return null;/);
});

test("clash: مسجدان مختلفان أو بلا مسجد = لا تعارض دون استدعاء الطبقات الأدنى", () => {
  const a203 = fs.readFileSync(path.join(MOD, "add203.js"), "utf8"), i = a203.indexOf("function clash(a, b){");
  let calls = 0; const c = { mosKin:(a, b) => !!a && a === b, crsSame:() => false, crsOverlap:() => false, clashBase:() => { calls++; return "mos"; } };
  vm.createContext(c); vm.runInContext(a203.slice(i, a203.indexOf("\n", i)), c);
  assert.equal(c.clash({ mosque:"m1" }, { mosque:"m2" }), null); assert.equal(c.clash({ mosque:"" }, { mosque:"" }), null); assert.equal(calls, 0);
  assert.equal(c.clash({ mosque:"m1" }, { mosque:"m1" }), "mos"); assert.equal(calls, 1);
});

test("derive: issues يُحسب مرة واحدة لكل نشاط، وبعد تعيين S.E الجديدة", () => {
  const B = fs.readFileSync(path.join(MOD, "../base/index.html"), "utf8"), src = B.slice(B.indexOf("let docBy = {}"), B.indexOf("function effAct0(")), seen = [];
  const S = { E:["قديم"], docs:[], comms:[], mosques:[{ id:"m1", name:"أ" }, { id:"m2", name:"أ" }], acts:new Map([["a", { n:1, mos:{ name:"أ" }, area:"س", mosName:"مسجد أ" }], ["b", { n:2, mos:{ name:"أ" }, area:"ص", mosName:"مسجد أ" }]]) };
  new Function("S", "effAct", "clash", "issues", src + "; derive();")(S, (id, a) => ({ ...a, id, cf:[] }), () => null, e => { seen.push([e.id, S.E.length, e.mosName]); return []; });
  assert.deepEqual(seen, [["a", 2, "مسجد أ، س"], ["b", 2, "مسجد أ، ص"]]);
});

test("actsTable: القوائم القصيرة كما هي، والطويلة تُرسم منها الصفوف التي قد يُظهرها «عرض المزيد» (add171) فقط وبالترتيب نفسه", () => {
  const seen = [], more = new Map(); const c = sandbox({ clash(){}, derive(){}, issues(){ return []; }, afterRender(){}, C170_STEP:30, c170More:more,
    sortList:L => [...L].sort((a, b) => a.n - b.n), actsTableHTML:L => { seen.push(L.length); return `<table>${L.map(e => e.n).join(",")}</table>`; } });
  const short = Array.from({ length:90 }, (_, i) => ({ n:i })); assert.equal(c.actsTable(short), `<table>${short.map(e => e.n).join(",")}</table>`);
  const long = Array.from({ length:1200 }, (_, i) => ({ n:1199 - i }));
  const h = c.actsTable(long); assert.equal(seen.at(-1), 90, "30 ظاهرة + 60 احتياطًا"); assert.ok(h.startsWith("<table>0,1,2,"));
  more.set("acts#view tbody0", 690); c.actsTable(long); assert.equal(seen.at(-1), 750);
  more.set("acts#view tbody0", 1180); c.actsTable(long); assert.equal(seen.at(-1), 1200, "لا يتجاوز الكل");
  more.set("comm#view tbody0", 5000); more.set("acts#view tbody0", 30); c.actsTable(long); assert.equal(seen.at(-1), 90, "حد شاشة أخرى لا يؤثر");
});

test("odxGraph الصامت: بلا جلسة Microsoft محفوظة لا تُحمَّل msal، ومعها أو عند الطلب اليدوي كما كان", async () => {
  let n = 0; const ls = {}; const c = sandbox({ clash(){}, derive(){}, issues(){ return []; }, actsTable(){ return ""; }, MS:{ clientId:"cid-1", tenant:"t-1", app:null },
    localStorage:ls, odxGraph0:async () => { n++; return 3; } });
  await assert.rejects(c.odxGraph(false), /signin/); assert.equal(n, 0);
  assert.equal(await c.odxGraph(true), 3); assert.equal(n, 1);
  ls["msal.account.keys"] = "[]"; assert.equal(await c.odxGraph(false), 3); assert.equal(n, 2);
});

test("ملف المستخدم نفسه يُطلب مرة واحدة خلال 5 ثوانٍ، وكل مستدعٍ ينال نسخته، والكتابة تمسح الذاكرة", async () => {
  let hits = 0;
  const mk = () => { const q = { select(){ return q; }, eq(){ return q; }, order(){ return q; }, maybeSingle(){ return q; }, update(){ return q; },
    then(ok, no){ hits++; return Promise.resolve({ data:{ id:"u1", name:"س" }, error:null }).then(ok, no); } }; return q; };
  const sb = { from:() => mk() }; const c = sandbox({ clash(){}, derive(){}, issues(){ return []; }, actsTable(){ return ""; }, sb });
  const one = () => c.sb.from("profiles").select("*").eq("id", "u1").maybeSingle();
  const [a, b] = await Promise.all([one(), one()]); assert.equal(hits, 1); assert.notEqual(a.data, b.data); assert.deepEqual(a.data, b.data);
  await c.sb.from("profiles").select("*").order("created_at"); assert.equal(hits, 2, "الاستعلامات الأخرى بلا ذاكرة");
  await c.sb.from("profiles").update({ name:"x" }).eq("id", "u1"); await one(); assert.equal(hits, 4, "الكتابة تمسح الذاكرة");
  await c.sb.from("acts").select("*"); assert.equal(hits, 5);
});

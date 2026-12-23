// v232: الملف الشامل 360 ومستكشف العلاقات ومركز المعرفة — الربط بالمعرّفات فقط، إخفاء المدني والآيبان، احتمال التطابق بلا دمج، حالات مشابهة بسبب، وترحيل kb_items بـRLS القسم
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const AR = (s => s.slice(s.indexOf("/* AR-COUNT-START */"), s.indexOf("/* AR-COUNT-END */")))(rd("src/modules/add241.js")); /* v247: arCount المركزية */
const js = rd("src/modules/add232.js"), css = rd("src/modules/add232.css"), sql = rd("docs/migrations/2026-12-10_kb_items.sql");

function load(perms){
  const norm = s => String(s || "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ـ/g, "").replace(/\s+/g, " ").trim();
  const nkey = s => norm(s).replace(/^(الشيخ|مولانا|الدكتور|د\.)\s*/, "").replace(/\s/g, "");
  const S = { perms:perms || [], admin:false, canWrite:true, got:new Set(), meta:new Map(), me:{ id:"u" },
    mosques:[{ id:"m1", name:"الفلاح", area:"اليرموك", gov:"العاصمة" }, { id:"m2", name:"النور" }],
    comms:[{ name:"الهندية" }, { name:"الفلبينية" }],
    coords:[{ name:"محمد رفيق", role:"منسق", comm:"الهندية" }, { name:"محمد رفيق", role:"منسق", comm:"الفلبينية" }],
    docs:[{ no:"D1", comm:"الهندية", subj:"موافقة" }],
    khatibs:new Map([["k1", { mosque:"الفلاح", comm:"الهندية", pri:"عبدالله خان", pid:"280010112345", bak:"زيد", bid:"290020254321" }],
      ["k2", { mosque:"النور", comm:"الفلبينية", pri:"زيد", pid:"290020254321", bak:"عبد الله خان", bid:"" }]]),
    E:[{ id:"a1", comm:"الهندية", mosque:"m1", type:"درس", lect:"عبدالله خان", doc:"D1" }, { id:"a2", comm:"الهندية", mosque:"m1", type:"درس" }, { id:"a3", comm:"الفلبينية", mosque:"m2", type:"محاضرة" }],
    permits:[{ id:"p1", act_id:"a1", no:"T1", data:{ sheikh:"عبدالله خان", comm:"الهندية", coord:"محمد رفيق" } }],
    tasks:[{ id:"t1", link:"#act:a1", title:"متابعة" }, { id:"t2", link:"#act:zz" }], wq:[], reqs:[], srecs:[] };
  S.byId = new Map(S.E.map(e => [e.id, e]));
  const RH = { loaded:true, rows:[{ id:"r1", month:"2026-10", cid:"280010112345", count:4, amount:120 }], kb:new Map([["280010112345", { iban_last4:"4321", iban_ok:true, bank:"ب" }]]) };
  const SR = { loaded:true, rows:new Map([["2026-12-04|k1", { fri:"2026-12-04", kh_id:"k1", who:"pri" }], ["2026-12-04|k2", { fri:"2026-12-04", kh_id:"k2", who:"pri" }], ["2026-11-27|k2", { fri:"2026-11-27", kh_id:"k2", who:"bak" }]]) };
  const fn = function(){ return ""; };
  const ctx = { S, RH, SR, norm, nkey, TODAY:"2026-12-10", TITLES:{}, esc:s => String(s ?? ""), fmt:s => s, isoOf:d => d.toISOString().slice(0, 10), icon:() => "", opts:() => "",
    ibMask:r => r && r.iban_last4 ? "•••• " + r.iban_last4 : "", canIbanView:() => S.perms.includes("iban_view"), canFinExport:() => S.perms.includes("fin_export"), jlFri:() => true,
    render:fn, vComm:fn, khForm:fn, listForm:fn, actForm:fn, wqForm:fn, palAll:() => [], hookOn:fn, pageOn:fn, toast:fn, go:fn, sb:{}, sbAll:async () => ({ data:[] }),
    $:() => null, document:{ addEventListener(){} }, innerWidth:1440, console };
  vm.createContext(ctx); vm.runInContext(AR + "\n" + js + "\n;this.__x = { p3Ent, p3Items, p3Probable, p3Nb, p3KhCanon, cidMask, simActs, kbN, P3 };", ctx);
  return ctx.__x;
}

test("بطاقة الخطيب: الشخص بالرقم المدني عبر المساجد، والمدني والآيبان بآخر 4 فقط", () => {
  const x = load(), e = x.p3Ent("kh", "k1:bak");
  assert.equal(e.slots.map(s => s.row + ":" + s.role).sort().join(","), "k1:bak,k2:pri");
  const txt = JSON.stringify(e.ident);
  assert.doesNotMatch(txt, /290020254321|280010112345/);
  assert.match(txt, /•••• 4321/);
  assert.equal(x.cidMask("280010112345"), "•••• 2345");
  assert.equal(x.p3KhCanon("k2:pri"), "k1:bak");
});

test("الخط الزمني بالمعرّفات: الخطب بالمدني، المكافآت بلا مبلغ لغير المخول، والمهمة برابطها", () => {
  const x = load(), I = x.p3Items(x.p3Ent("kh", "k1:pri"));
  assert.equal(I.filter(i => i.k === "sermon").length, 1, "خطبة k1 الأساسية فقط، لا خطبة احتياط k2 (شخص آخر بلا مدني)");
  const rw = I.find(i => i.k === "reward"); assert.ok(rw); assert.doesNotMatch(rw.s, /120/);
  const y = load(["fin_export"]); assert.match(y.p3Items(y.p3Ent("kh", "k1:pri")).find(i => i.k === "reward").s, /120/);
  const C = x.p3Items(x.p3Ent("comm", "الهندية"));
  assert.ok(C.some(i => i.k === "task" && i.open === "task:t1")); assert.ok(!C.some(i => i.open === "task:t2"));
  assert.ok(C.some(i => i.k === "permit")); assert.ok(C.some(i => i.k === "doc"));
});

test("احتمال تطابق بالاسم يُعرض للمراجعة ولا يدخل الملف", () => {
  const x = load(), e = x.p3Ent("kh", "k1:pri"), P = x.p3Probable(e);
  assert.ok(P.some(p => p.p3 && p.p3[1] === "k2:bak"), "«عبد الله خان» بلا مدني = احتمال");
  assert.ok(P.some(p => p.open === "act:a1")); assert.ok(P.some(p => p.open === "permit:p1"));
  assert.ok(!e.slots.some(s => s.row === "k2" && s.role === "bak"), "لا دمج");
  assert.equal(x.p3Probable(x.p3Ent("co", 0)).length, 1);
});

test("مستكشف العلاقات والحالات المشابهة والبحث المطبّع", () => {
  const x = load(), nb = x.p3Nb("comm", "الهندية");
  assert.ok(nb.some(n => n.k === "co" && n.id === 0)); assert.ok(nb.some(n => n.k === "mos" && n.id === "m1")); assert.ok(nb.some(n => n.k === "kh"));
  const s = x.simActs("a1"); assert.equal(s[0].x.id, "a2"); assert.equal(s[0].why.join("+"), "نفس الجالية+نفس المسجد+نفس النوع");
  assert.ok(!s.some(r => r.x.id === "a3"));
  assert.equal(x.kbN("رمضآن الْكَرِيم ١٢"), x.kbN("رمضان الكريم 12"));
});

test("ترحيل kb_items: RLS بالقسم، إضافة وتعديل للمدير والمحرر، بلا حذف، مع التراجع؛ والوحدة بالأغلفة بلا <style>", () => {
  assert.match(sql, /enable row level security/); assert.match(sql, /cur_dept\(\)/); assert.match(sql, /dept_ok/);
  assert.match(sql, /'admin','editor'/); assert.doesNotMatch(sql, /for delete/i); assert.match(sql, /التراجع/); assert.match(sql, /drop table if exists public\.kb_items/);
  assert.match(sql, /revoke all on public\.kb_items from anon/);
  assert.match(js, /pageOn\("kb", \{ ready:true/); assert.match(js, /hookOn\("actForm"/); for (const f of ["listForm"]) assert.match(js, new RegExp(`const _${f}232 = ${f};\\s*\\n?${f} = function`), f);
  assert.doesNotMatch(js, /khForm = function/); assert.match(fs.readFileSync(path.join(__dirname, "../../src/modules/add204.js"), "utf8"), /p3-entry p3-dr/, "أزرار الملف الشامل في نموذج الخطيب دُمجت في add204 (D-02)");
  assert.match(js, /hookOn\("palAll", A0? => \{[\s\S]*?\}, "add232:_palAll232"/, "palAll عبر السجل (ARC-02)");
  assert.doesNotMatch(js, /<style/i); assert.match(css, /@media \(max-width:700px\)/);
  assert.doesNotMatch(js, /\.delete\(/, "لا حذف");
});

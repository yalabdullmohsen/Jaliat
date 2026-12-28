// v759: مسجد مسجل باسمين لا يخفي التعارض (واقعة 27/12/2026: تصريحان لجاليتين في وقت واحد لأن الاسم زاد كلمة). أسماء وهمية
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const M = f => fs.readFileSync(path.join(__dirname, "../../src/modules", f), "utf8"), B = fs.readFileSync(path.join(__dirname, "../../src/base/index.html"), "utf8");
const line = (s, a) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf("\n", i)); };
const a76 = M("add76.js"), a203 = M("add203.js"), kin = a76.slice(a76.indexOf("let MKIN"), a76.indexOf("const sameLectElsewhere"));
const S = { mosques:[["m1", "سالم الربيعي", "المنطقة الأولى"], ["m2", "سالم أحمد الربيعي", "المنطقة الأولى ق3"], ["m3", "سالم الربيعي", "المنطقة الثانية"], ["m4", "الربيعي", "المنطقة الأولى"], ["m5", "خالد السالم", "الجليب"], ["m6", "خالد بن فهد السالم", "جليب الشيوخ"], ["m7", "أحمد الربيعي", "المنطقة الأولى"], ["m8", "ناصر سالم الربيعي", "المنطقة الأولى"]].map(([id, name, area]) => ({ id, name, area })) };
const c = { S, docBy:{} }; vm.createContext(c); vm.runInContext([line(B, "const norm = s"), a76.slice(a76.indexOf("const AUD"), a76.indexOf("/* مسجد مسجّل باسمين")), kin, line(a203, "const crsSame"), a203.slice(a203.indexOf("const crsOverlap"), a203.indexOf("const crsLive")), line(a203, "const cfSide"), line(a203, "const cfDone"), line(a203, "function clash(a, b)")].join("\n"), c);
test("الاسمان لمسجد واحد: كلمة زائدة في الوسط أو صيغة أخرى للمنطقة، لا منطقة أخرى ولا كلمة واحدة", () => {
  const K = (a, b) => vm.runInContext(`mosKin("${a}","${b}")`, c);
  assert.ok(K("m1", "m2") && K("m2", "m1") && K("m5", "m6") && K("m1", "m1")); assert.ok(!K("m1", "m3") && !K("m4", "m2") && !K("m1", "m7") && !K("m1", "m8") && !K("", "") && !K("m1", ""));
});
test("التعارض يظهر بين الاسمين، ولا يظهر داخل الجالية نفسها أو بوقت آخر", () => {
  const E = (id, mosque, comm, o) => ({ id, mosque, comm, doc:"", live:true, days:[5], sl:[1080, 1140], start:"2026-01-01", end:"2026-12-31", ...o }), k = (a, b) => { c.a = a; c.b = b; return vm.runInContext("clash(a,b)", c); };
  assert.equal(k(E("1", "m1", "أ"), E("2", "m2", "ب")), "mos"); assert.equal(k(E("1", "m1", "أ"), E("2", "m2", "أ")), null); assert.equal(k(E("1", "m1", "أ"), E("2", "m2", "ب", { sl:[900, 960] })), null); assert.equal(k(E("1", "m1", "أ"), E("2", "m3", "ب")), null);
});
test("تعارض حُسم لا يعود، ويعود إن تغيّر الوقت أو المسجد", () => {
  const E = (id, mosque, o) => ({ id, mosque, comm:"ج" + id, time:"بعد صلاة المغرب", doc:"", live:true, days:[5], sl:[1080, 1140], start:"2026-01-01", end:"2026-12-31", ...o }), k = (a, b) => { c.a = a; c.b = b; return vm.runInContext("clash(a,b)", c); };
  const a = E("1", "m1"), b = E("2", "m2"); c.a = a; c.b = b; a.cfok = [{ o:"2", k:vm.runInContext("cfSig(a,b)", c) }];
  assert.equal(k(a, b), null); assert.equal(k(b, a), null); assert.equal(k(a, { ...b, time:"بين المغرب والعشاء" }), "mos"); assert.equal(k({ ...a, mosque:"m2" }, b), "mos"); assert.equal(k(a, E("3", "m2")), "mos");
});

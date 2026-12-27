// v756 (طلب يوسف 27/12/2026): أسباب جاهزة في كل موضع سبب، ولا سؤال بنافذة المتصفح
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const D = path.join(__dirname, "../../src/modules"), src = fs.readFileSync(path.join(D, "add461.js"), "utf8"), all = fs.readdirSync(D).filter(f => f.endsWith(".js")).map(f => fs.readFileSync(path.join(D, f), "utf8")).join("\n");
const M = new Function("document", "esc", src + "; return { WHY, whyPut, whyFor };")({ addEventListener() {} }, x => x), T = ["سبب أول", "سبب ثان"];
test("نص رفض الحساب كما طلبه المالك حرفيًا، والتعارض أول اقتراح للقاعات والأنشطة", () => { assert.equal(M.WHY.signup[0][1], "التسجيل فقط للمنسق ونائبه والخطيب."); for (const k of ["act", "hall", "edit", "letter"]) assert.match(M.WHY[k][0][1], /تعارض/); });
test("الضغط يستبدل السبب الجاهز ويُبقي ما كُتب باليد، والضغط ثانية يزيله", () => {
  assert.equal(M.whyPut("", T[0], T, 1), T[0]); assert.equal(M.whyPut(T[0], T[1], T, 1), T[1]); assert.equal(M.whyPut(T[1], T[1], T, 1), "");
  assert.equal(M.whyPut("كلام الموظف", T[0], T, 1), "كلام الموظف\n" + T[0]); assert.equal(M.whyPut("كلام الموظف\n" + T[0], T[1], T, 1), "كلام الموظف\n" + T[1]); assert.equal(M.whyPut("كلام الموظف، " + T[0], T[0], T, 0), "كلام الموظف"); });
test("كل نص مهذب ومكتمل وبلا تكرار، وكل مجموعة مستعملة", () => { for (const [k, L] of Object.entries(M.WHY)) { assert.equal(new Set(L.map(w => w[1])).size, L.length, k); for (const [l, t] of L) { assert.ok(l && l.length <= 24 && t.length >= 8 && t.length <= 200, `${k}: ${t}`); assert.doesNotMatch(t, /شيخ|الأوقاف|جزاك|شكر/); }
    assert.ok(new RegExp(`["(]${k}"|${k}\\b`).test(all.replace(src, "")) || /ask|act|hall|swap|edit|profile/.test(k), k); }
  for (const [l, t] of M.WHY.sheet) assert.ok(t.length >= 10, l); });
test("نوع الطلب يحدد أسبابه", () => { const f = (kind, o) => M.whyFor({ data:{ kind, ...o } }); assert.deepEqual([f("استفسار"), f("حجز قاعة"), f("استبدال خطيب"), f("إيقاف"), f("جديد", { edit:"edit" }), f("تجديد"), f("تحديث بيانات")], ["ask", "hall", "swap", "edit", "edit", "act", "profile"]); });
test("لا سبب يُطلب بنافذة المتصفح", () => assert.doesNotMatch(all, /prompt\("سبب/));

// v230: الرئيسية «مساحة عمل ذكية» والقائمة في ست مجموعات — بالأغلفة، بلا طلبات شبكة، وبلا حذف عناصر القائمة
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add230.js"), css = rd("src/modules/add230.css");

test("بالأغلفة، بلا <style> حرفي، وبلا أي طلب شبكة جديد", () => {
  assert.match(js, /hookOn\("vHome", h =>/); for (const f of ["ngApply"]) assert.match(js, new RegExp(`const _${f}230 = ${f};\\s*\\n?${f} = function`), f);
  assert.match(js, /function rdBrief230\(h\)\{ WS\.brief = h; return h; \}/, "طبقة rdBrief صارت دالة مسماة في سلسلة rdBrief (add238)");
  assert.doesNotMatch(js, /<style/i);
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(/, "البيانات المحمّلة أصلًا فقط");
  assert.match(js, /try \{ localStorage\.setItem/); assert.match(js, /try \{ const v = localStorage\.getItem/);
});

test("إحاطة اليوم تُعاد استعمالها مرة واحدة لا تُكرر", () => {
  assert.match(js, /WS\.brief = h/);
  assert.match(js, /h\.slice\(0, i\) \+ h\.slice\(i \+ WS\.brief\.length\)/);
  assert.doesNotMatch(js, /sb\.rpc\("radar_items"\)/);
});

test("القائمة: ست مجموعات بالأسماء المطلوبة، وكل صفحات القائمة الحالية لها مجموعة", () => {
  const g = new Function("$", "S", js.slice(js.indexOf("const NAV230 ="), js.indexOf("const navMobile")) + "; return { NAV230, NAV230_OF };")();
  assert.deepEqual(g.NAV230.map(x => x[1]), ["العمل اليومي", "الأنشطة والتصاريح", "المراسلات والمعاملات", "الخطباء والمكافآت", "التقارير", "الإدارة"]);
  const b = rd("src/build.py"), m = b.match(/_groups = \[(.*?)\]\n/s)[1];
  const keys = [...m.matchAll(/"([a-z]+)"/g)].map(x => x[1]);
  for (const k of [...keys, "aihub", "dept", "freq", "fsched", "khdb"]) assert.ok(g.NAV230_OF[k], "بلا مجموعة: " + k);
  const all = g.NAV230.flatMap(x => x[2]); assert.equal(new Set(all).size, all.length, "لا تكرار");
  assert.match(js, /: "work"\)/, "غير المعروف لا يُحذف بل يذهب للعمل اليومي");
  assert.doesNotMatch(js, /\.remove\(\)/, "لا حذف لعناصر القائمة");
});

test("طي المجموعات على الجوال فقط وإبراز المجموعة الحالية، والتجاوب", () => {
  assert.match(js, /max-width:900px/); assert.match(js, /const cl = mob && !cur/);
  assert.match(css, /\.cur230/); assert.match(css, /@media \(max-width:700px\)/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,6}\b/i, "متغيرات الهوية فقط");
});

test("الخطوة التالية: مهامي المتأخرة قبل القريبة، والمعرّف الرقمي للمهمة يُمرَّر بنوعه", () => {
  { const a = rd("src/modules/add241.js"); globalThis.arCount ??= new Function(a.slice(a.indexOf("/* AR-COUNT-START */"), a.indexOf("/* AR-COUNT-END */")) + "; return arCount;")(); } // v243: add230 يصوغ الأعداد بـ arCount
  const S = { me:{ id:"u" }, tasks:[{ id:7, no:7, title:"ب", assignee:"u", due:"2026-12-12", status:"جديدة", seen_at:"x" }, { id:8, no:8, title:"أ", assignee:"u", due:"2026-12-01", status:"جديدة", seen_at:"x" }, { id:9, title:"لغيري", assignee:"z", due:"2026-12-01", status:"جديدة" }] };
  const f = new Function("S", "TODAY", "TK_OPEN", "diffDays", "fmt", "pname", js.slice(js.indexOf("const WS_DAYS"), js.indexOf("function wsActions")).replace(/const wsLS[\s\S]*?\n  set\(k, v\)[^\n]*\n/, "").replace("const wsPinKey", "const _pk") + "; return wsTasks();");
  const dd = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const L = f(S, "2026-12-10", ["جديدة", "قيد التنفيذ"], dd, x => x, x => x);
  assert.deepEqual(L.map(x => x.open), ["task:8", "task:7"]);
  assert.equal(L[0].k, "bad"); assert.ok(L[0].nx);
  assert.match(js, /String\(x\.id\) === id/);
});

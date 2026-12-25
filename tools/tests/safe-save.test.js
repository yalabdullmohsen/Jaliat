// v712: الحفظ يرسل الفرق وحده. تعديل زميل على سجل آخر أو حقل آخر لا يضيع، ولا تعود كتابة السجل أو القائمة كلها.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), R = path.join(__dirname, "../..");
const base = fs.readFileSync(R + "/src/base/index.html", "utf8"), i = base.indexOf("const refKey ="), j = base.indexOf("return ops; }", i) + 13;
const { refOps, refKey } = new Function(base.slice(i, j) + "; return { refOps, refKey };")();
const m = (id, name, area = "") => ({ id, name, area });
test("القوائم: تعديل وإضافة وحذف كلٌّ على حدة", () => {
  const B = [m("m1", "أ"), m("m2", "ب"), m("m3", "ج")];
  assert.deepEqual(refOps("mosques", B, B), []);
  assert.deepEqual(refOps("mosques", B, [B[0], m("m2", "ب", "حولي"), B[2]]), [{ op:"set", base:B[1], next:m("m2", "ب", "حولي") }]);
  assert.deepEqual(refOps("mosques", B, [...B, m("m4", "د")]), [{ op:"add", item:m("m4", "د") }]);
  assert.deepEqual(refOps("mosques", B, [B[0], B[2]]), [{ op:"del", base:B[1] }]);
  assert.deepEqual(refOps("mosques", B, [B[2], B[1], B[0]]), [], "تغيّر الترتيب ليس تعديلًا"); });
test("المعرّف نفسه يتغيّر في موضعه: تعديل لا حذف وإضافة", () => {
  const c = { comm:"س", name:"منسق", phone:"50000001" }, n = { ...c, phone:"50000002" };
  assert.deepEqual(refOps("coords", [c], [n]), [{ op:"set", base:c, next:n }]);
  assert.deepEqual(refOps("docs", [{ no:"1" }], [{ no:"2" }]), [{ op:"set", base:{ no:"1" }, next:{ no:"2" } }]);
  assert.notEqual(refKey("coords", c), refKey("coords", n)); });
test("لا كتابة مباشرة للأنشطة والخطباء والملاحظات والقوائم من الواجهة", () => {
  const bad = []; for (const f of ["src/base/index.html", ...fs.readdirSync(R + "/src/modules").filter(f => f.endsWith(".js")).map(f => "src/modules/" + f)])
    for (const x of fs.readFileSync(path.join(R, f), "utf8").matchAll(/from\("(acts|khatibs|notes|refs)"\)\.(update|upsert)\(/g)) bad.push(f + ": " + x[0]);
  assert.deepEqual(bad, []); });
test("القاعدة: الدوال بصلاحيات المستدعي، والمنح لا يسلب", () => {
  const s = fs.readFileSync(R + "/docs/migrations/2026-12-25_v712_safe_save_perms.sql", "utf8");
  for (const f of ["row_save", "ref_save"]) assert.match(s, new RegExp("function public\\." + f + "[^$]*security invoker"), f);
  assert.match(s, /perm_limits l where l\.user_id = p\.id/); assert.doesNotMatch(s.slice(s.indexOf("function public.perm_area_can")), /not exists \(select 1 from public\.perm_keys k where k\.area = p_area and public\.has_perm/); });

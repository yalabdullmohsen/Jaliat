// v220: الرادار الإداري والإحاطة الصباحية — قواعد الخادم في الترحيل، والوحدة add217 مسجّلة بعد add215 بنمط الأغلفة وبلا <style> حرفي
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add217.js"), sql = rd("docs/migrations/2026-12-10_radar.sql");

test("radar_items بصلاحيات المستدعي، وكل القواعد التسع فروع مستقلة، ومعها التراجع", () => {
  assert.match(sql, /security invoker/);
  assert.doesNotMatch(sql, /security definer/i);
  assert.match(sql, /التراجع/);
  assert.match(sql, /drop function if exists public\.radar_items\(\)/);
  assert.match(sql, /revoke all on function public\.radar_items\(\) from public, anon/);
  const kinds = ["permit_expiring", "approval_no_permit", "coord_request", "task_overdue", "booking_stale", "sermon_correction", "friday_no_khatib", "finance_gap", "missing_data"];
  for (const k of kinds) { assert.ok(sql.includes(`'${k}'`), k); assert.ok(js.includes(k), "اسم النوع في الواجهة: " + k); }
  assert.ok((sql.match(/return query/g) || []).length >= kinds.length);
  assert.match(sql, /finance_gaps\(\)/); assert.match(sql, /sermon_corrections/);
  for (const p of ["حرج", "عالٍ", "متوسط"]) assert.ok(sql.includes(`'${p}'`), p);
  assert.doesNotMatch(sql, /civil|phone|iban/i, "لا بيانات شخصية في المخرجات");
});

test("الوحدة add217 بعد add215 في البناء، بالأغلفة، وبلا <style> حرفي", () => {
  const b = rd("src/build.py");
  assert.ok(b.indexOf("\"add217.js\"") > b.indexOf("\"add215.js\"") && b.indexOf("\"add215.js\"") > 0);
  assert.match(b, /add217\.css/);
  for (const f of ["render", "vHome", "palAll"]) assert.match(js, new RegExp(`const _${f}217 = ${f};\\s*\\n?${f} = function`), f);
  assert.doesNotMatch(js, /<style/i);
  assert.match(js, /sb\.rpc\("radar_items"\)/);
  assert.match(js, /localStorage/, "آخر دخول في localStorage فقط");
  assert.match(js, /TITLES\.radar/);
});

test("ترتيب الأولوية وفتح موضع المعالجة", () => {
  const g = new Function(js.slice(js.indexOf("const RD_P"), js.indexOf("const rdLastKey")) + "; return { rdSort, rdKey, RD_OPEN };")();
  const L = g.rdSort([{ kind:"a", prio:"متوسط" }, { kind:"b", prio:"حرج", due:"2026-12-20" }, { kind:"c", prio:"عالٍ" }, { kind:"d", prio:"حرج", due:"2026-12-12" }]);
  assert.deepEqual(L.map(r => r.kind), ["d", "b", "c", "a"]);
  assert.equal(g.rdKey({ kind:"task_overdue", ref:"x" }), "task_overdue:x");
  assert.equal(g.RD_OPEN.task_overdue, "task"); assert.equal(g.RD_OPEN.booking_stale, "bk"); assert.equal(g.RD_OPEN.permit_expiring, "act");
});

test("app.js مبني من المصدر ويحوي الإحاطة", () => {
  assert.ok(rd("app.js").includes("إحاطة اليوم"));
  assert.ok(JSON.parse(rd("src/modules/chlog_ar.json"))["v220: management radar and daily briefing on the home page"]);
});

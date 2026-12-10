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
  for (const f of ["render", "vHome"]) assert.match(js, new RegExp(`const _${f}217 = ${f};\\s*\\n?${f} = function`), f);
  assert.match(js, /hookOn\("palAll", A0? => \{[\s\S]*?\}, "add217:_palAll217"/, "palAll عبر السجل (ARC-02)");
  assert.doesNotMatch(js, /<style/i);
  assert.match(js, /rpcList\("radar_items", null, \["kind", "ref"\]\)/); /* v249 */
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

// v222: دورة حياة التنبيه (radar_state) ومراجعة الحجوزات (booking_reviews) — add218 بعد add217
const js2 = rd("src/modules/add218.js"), css2 = rd("src/modules/add218.css"), sql2 = rd("docs/migrations/2026-12-10_radar2.sql");

test("ترحيل الرادار 2: بصلاحيات المستدعي، جدولان بسياسات القسم، وقسم التراجع", () => {
  assert.doesNotMatch(sql2, /security definer/i);
  for (const f of ["radar_sync", "radar_snooze", "radar_close", "radar_reopen", "radar_stats", "booking_board", "booking_review_close", "booking_review_reopen"])
    assert.match(sql2, new RegExp(`function public\\.${f}\\([^)]*\\)[\\s\\S]*?security invoker`), f);
  for (const t of ["radar_state", "booking_reviews"]) {
    assert.match(sql2, new RegExp(`alter table public\\.${t} enable row level security`), t);
    assert.match(sql2, new RegExp(`drop table if exists public\\.${t}`), "تراجع " + t);
  }
  assert.match(sql2, /التراجع/);
  assert.match(sql2, /dept = \(select cur_dept\(\)\) and \(select dept_ok/);
  // المزامنة تكتب للمخوّل فقط، والإغلاق التلقائي «عولجت»، والعودة «متكررة»
  assert.match(sql2, /if r in \('admin', 'editor'\) then/);
  assert.match(sql2, /closed_how = 'resolved'/);
  assert.match(sql2, /returns\s+= s\.returns \+/);
  // الحجوزات: تنبيه واحد مجمّع لما انتهى موعده، وقرار المراجعة لا يمس bookings
  assert.match(sql2, /'booking_stale', 'حجوزات انتهى موعدها دون بت', count\(\*\)/);
  assert.match(sql2, /'booking_urgent'/);
  assert.doesNotMatch(sql2, /update (public\.)?bookings/i);
  assert.match(sql2, /length\(btrim\(reason\)\) >= 5/);
  assert.match(sql2, /p_date > t then raise exception/);
  assert.match(sql2, /لا يؤجَّل التنبيه الحرج/);
});

test("add218 مسجّلة بعد add217 بنمط الأغلفة وبلا <style> حرفي", () => {
  const b = rd("src/build.py");
  assert.match(b, /def _auto\(ext\)/); /* v227: add218+ تُضم تلقائيًا بترتيب رقمي بعد add217 */
  assert.doesNotMatch(js2, /<style/i);
  assert.match(js2, /rpcList\("radar_sync", null, \["kind", "ref"\]\)/); /* v249 */
  assert.match(js2, /rpcList\("radar_items", null, \["kind", "ref"\]\)/, "رجوع إلى v220 عند تعذّر المزامنة");
  for (const f of ["radar_snooze", "radar_close", "booking_review_close", "booking_board", "radar_stats"]) assert.ok(js2.includes(`"${f}"`), f);
  assert.match(js2, /_rdBrief218 = rdBrief/);
  assert.match(css2, /\.rd2-ms/);
});

test("الترتيب بالترجيح والإحاطة تعرض الأهم لا الأقدم", () => {
  const m = /RD2\.all = \(data \|\| \[\]\)\.map\(r => \(\{ st:"open", score:0, \.\.\.r \}\)\)\.sort\(([^\n]+?)\);\n/.exec(js2);
  assert.ok(m, "ترتيب الترجيح");
  const rdRank = r => ({ "حرج":3, "عالٍ":2, "متوسط":1 })[r.prio] || 0;
  const cmp = new Function("rdRank", `return ${m[1]};`)(rdRank);
  const L = [{ kind:"old", prio:"متوسط", score:101, at:"2026-01-01" }, { kind:"top", prio:"عالٍ", score:260 }, { kind:"mid", prio:"عالٍ", score:209 }].sort(cmp);
  assert.deepEqual(L.map(r => r.kind), ["top", "mid", "old"]);
  assert.match(js2, /RD\.list = RD2\.all\.filter\(r => r\.st === "open"\)/, "المؤجل والمغلق خارج الإحاطة");
});

test("سجل التغييرات v222", () => {
  assert.ok(Object.keys(JSON.parse(rd("src/modules/chlog_ar.json"))).some(k => k.startsWith("v222:")));
  assert.ok(rd("app.js").includes("عولجت فعليًا"));
});

// v231: صندوق عملي ومركز الالتزامات — الخادم obligations_list() بصلاحيات المستدعي وقواعد ثابتة، والواجهة add231 بالأغلفة وبلا <style> حرفي
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add231.js"), sql = rd("docs/migrations/2026-12-10_obligations.sql");

test("obligations_list بصلاحيات المستدعي، خمس قواعد، ومعها التراجع وبلا بيانات شخصية", () => {
  assert.match(sql, /security invoker/);
  assert.doesNotMatch(sql, /security definer/i);
  assert.match(sql, /التراجع/);
  assert.match(sql, /drop function if exists public\.obligations_list\(\)/);
  assert.match(sql, /revoke all on function public\.obligations_list\(\) from public, anon/);
  const kinds = ["permit_expiry", "approval_no_permit", "reward_month", "request_reply", "wq_no_follow"];
  for (const k of kinds) { assert.ok(sql.includes(`'${k}'`), k); assert.ok(js.includes(k), "اسم النوع في الواجهة: " + k); }
  assert.ok((sql.match(/return query/g) || []).length >= kinds.length);
  for (const t of ["permits", "acts", "reward_approvals", "reward_history", "requests", "portal_profile_requests", "portal_signups", "watheqa_docs", "wq_track", "wq_notify"]) assert.ok(sql.includes(t), t);
  assert.doesNotMatch(sql, /civil|phone|iban/i, "لا بيانات شخصية في المخرجات");
  assert.doesNotMatch(sql, /\bai\(|openai|anthropic/i, "قواعد ثابتة لا ذكاء اصطناعي");
});

test("الوحدة add231 بالأغلفة، وبلا <style> حرفي، ومدخلان في القائمة ولوحة الأوامر", () => {
  for (const f of ["render"]) assert.match(js, new RegExp(`const _${f}231 = ${f};\\s*\\n?${f} = function`), f);
  assert.match(js, /hookOn\("palAll", A0? => \{[\s\S]*?\}, "add231:_palAll231"/, "palAll عبر السجل (ARC-02)");
  assert.match(js, /hookOn\("afterRender:(chain|pre)", function\(v\)\{[\s\S]*?"add231:ar1(:pre)?"\)/, "afterRender عبر سجل hooks (ARC-02)");
  assert.doesNotMatch(js, /<style/i);
  assert.match(js, /rpcList\("obligations_list", null, \["kind", "ref"\]\)/); /* v249 */
  assert.match(js, /TITLES\.myinbox/); assert.match(js, /TITLES\.oblig/);
  assert.match(js, /data-nav="myinbox"/); assert.match(js, /data-nav="oblig"/);
  assert.match(js, /run:\(\) => go\("myinbox"\)/); assert.match(js, /run:\(\) => go\("oblig"\)/);
});

test("الإجراءات السريعة تستدعي دوال الإجراء الموجودة ولا تكتب في الجداول مباشرة", () => {
  for (const f of ["taskSave(", "rqAck(", "grantUse(", "scOpen(", "ntfRead(", "wqTodo(", "puLoad", "openLink("]) assert.ok(js.includes(f), f);
  assert.doesNotMatch(js, /sb\.from\(/, "لا كتابة مباشرة في الجداول");
});

test("ترتيب الأولوية والمهلة والتجميع الزمني", () => {
  const g = new Function(js.slice(js.indexOf("const ibDays"), js.indexOf("/* ---------- نهاية الدوال النقية")) + "; return { ibSort, ibUrg, obBucket };")();
  const T = "2026-12-10";
  assert.equal(g.ibUrg("2026-12-09", T), 3); assert.equal(g.ibUrg("2026-12-10", T), 2); assert.equal(g.ibUrg("2026-12-12", T), 1); assert.equal(g.ibUrg("2026-12-30", T), 0); assert.equal(g.ibUrg("", T), 0);
  const L = g.ibSort([{ k:"mention", id:1 }, { k:"task", id:2, due:"2026-12-20" }, { k:"bk", id:3, due:"2026-12-01" }, { k:"sc", id:4 }, { k:"task", id:5, due:"2026-12-10" }], T);
  assert.deepEqual(L.map(x => x.id), [3, 5, 4, 2, 1]);
  assert.equal(g.obBucket("2026-12-01", T), "late"); assert.equal(g.obBucket("2026-12-10", T), "week"); assert.equal(g.obBucket("2026-12-17", T), "week"); assert.equal(g.obBucket("2026-12-18", T), "month");
});

test("app.js مبني من المصدر ويحوي الصفحتين", () => {
  const a = (rd("app.js") + rd("app-more.js")); assert.ok(a.includes("صندوق عملي")); assert.ok(a.includes("الالتزامات والاستحقاقات"));
  assert.ok(JSON.parse(rd("src/modules/chlog_ar.json"))["v231: personal work inbox and obligations center"]);
});

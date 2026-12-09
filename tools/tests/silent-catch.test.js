/* ARC-03 (v253): لا catch صامت في مسارات الحفظ والجلب؛ الخطأ يُسجَّل عبر logErr (سجل أخطاء العميل) أو يظهر للمستخدم */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const X = require("./silent-catch.js");

test("الكاشف يلتقط الصامت في مسار البيانات فقط", () => {
  assert.equal(X.scan('try { await sb.from("t").insert(r); } catch (_) {}').length, 1);
  assert.equal(X.scan('try { await sb.rpc("x"); } catch {}').length, 1);
  assert.equal(X.scan("srLoad().then(render).catch(() => {});").length, 1);
  assert.equal(X.scan('sb.rpc("x").then(() => {}, () => {});').length, 1);
  assert.equal(X.scan("try { JSON.parse(s); } catch (_) {}").length, 0, "ليس مسار بيانات");
  assert.equal(X.scan('try { await sb.rpc("x"); } catch (e) { logErr("m", e); }').length, 0, "مسجّل");
  assert.equal(X.scan('document.fonts.load("x").catch(() => {});').length, 0, "الخطوط ليست بيانات");
});

test("لا catch صامت في مسارات الحفظ والجلب في كل الوحدات والبوابة", () => {
  const R = X.scanAll(), L = Object.entries(R).flatMap(([f, a]) => a.map(x => `${f}:${x.line} (${x.kind})`));
  assert.deepEqual(L, [], "سجّل الخطأ عبر logErr(ctx, e) أو أظهر toast");
});

test("logErr معرّف ولا يرمي، ويُستخدم في المواضع المصلحة", () => {
  const s = fs.readFileSync(path.join(X.ROOT, "src/modules/add212.js"), "utf8");
  assert.match(s, /function logErr\(ctx, e\)\{ try \{/);
  assert.match(fs.readFileSync(path.join(X.ROOT, "src/modules/add35.js"), "utf8"), /woSyncLoad\(\)\{ try \{[\s\S]*?catch \(e\) \{ logErr\("add35", e\); \}/);
});

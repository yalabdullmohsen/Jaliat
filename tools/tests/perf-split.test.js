// PERF31-1: السكربت الكبير خارج HTML في app.js مؤجَّلًا، ورقم الإصدار ?v= بصمة محتواه، وsupabase-js مؤجَّل قبله (الترتيب نفسه)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), crypto = require("node:crypto");
test("index.html بلا سكربت مضمَّن كبير، وapp.js بالبصمة نفسها، والترتيب supabase ← app ← brand كلها defer", () => {
  const h = fs.readFileSync(require.resolve("../../index.html"), "utf8");
  const js = fs.readFileSync(require.resolve("../../app.js"), "utf8");
  assert.ok(![...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].some(m => m[1].length > 100000), "لا سكربت مضمَّن كبير");
  const v = crypto.createHash("sha256").update(js).digest("hex").slice(0, 10);
  const tags = [...h.matchAll(/<script src="([^"]+)"[^>]*>/g)].map(m => m[0]);
  assert.equal(tags.length, 3);
  assert.match(tags[0], /src="\/vendor\/supabase-js@[\d.]+\/supabase\.js"[^>]* defer>/);
  assert.equal(tags[1], `<script src="app.js?v=${v}" defer onerror="showStartupAssetError()">`);
  assert.match(tags[2], /brand\/brand\.js" data-app="injaz" defer>/);
  assert.match(js, /SB_URL=/);
});

test("PERF31: loadWq بلا actions (تُجلب عند فتح الكتاب)، وكل عمود آخر في القائمة، ولا مستهلك لـactions خارج نافذة الكتاب", () => {
  const src = f => fs.readFileSync(require.resolve("../../src/modules/" + f), "utf8");
  const a17 = src("add17.js"), a79 = src("add79.js");
  const cols = a17.match(/const WQ_COLS = "([^"]+)"/)[1].split(",");
  assert.ok(!cols.includes("actions")); for (const c of ["id", "no", "subj", "body", "dir", "doc_date", "refs", "parent", "approval", "act_ok"]) assert.ok(cols.includes(c), c);
  assert.doesNotMatch(a17, /from\("watheqa_docs"\)\.select\("\*"\)/);
  assert.match(a79, /function wqFormBase\(id\)\{ const w = wqById\(id\); wqForm0\(id\); if \(w && w\.actions === undefined\) wqLoadActions\(w\)/);
  const users = fs.readdirSync(require.resolve("../../src/modules/add17.js").replace(/add17\.js$/, "")).filter(f => f.endsWith(".js") && /\bw\.actions\b|wqActSnip\(/.test(src(f)));
  assert.deepEqual(users.sort(), ["add17.js", "add62.js", "add79.js"], "add17: الجلب نفسه، add62/add79: نافذة الكتاب");
});

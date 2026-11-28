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
  assert.match(tags[0], /supabase-js@[\d.]+\/dist\/umd\/supabase\.js" defer>/);
  assert.equal(tags[1], `<script src="app.js?v=${v}" defer>`);
  assert.match(tags[2], /brand\/brand\.js" data-app="injaz" defer>/);
  assert.match(js, /SB_URL=/);
});

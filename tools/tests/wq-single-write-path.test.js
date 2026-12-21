// D-03 / قاعدة CLAUDE.md: الحفظ في watheqa_docs عبر wq_docs_merge فقط؛ لا upsert/insert/delete مباشر من الواجهة أو الدوال الطرفية.
// الاستثناء الوحيد الموثق: wq-att-text يكتب عمود att_text وحده وبشرط أنه فارغ.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const files = [];
const walk = (d, ok) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (f.name !== "node_modules") walk(p, ok); } else if (ok(f.name)) files.push(p); } };
walk(path.join(ROOT, "src/modules"), n => /\.js$/.test(n)); walk(path.join(ROOT, "supabase/functions"), n => /\.ts$/.test(n));
const RE = /from\(\s*["']watheqa_docs["']\s*\)\s*\.\s*(upsert|insert|delete)\s*\(/g;
test("لا كتابة مباشرة (upsert/insert/delete) على watheqa_docs", () => {
  const bad = []; for (const f of files) { const s = fs.readFileSync(f, "utf8"); if (RE.test(s)) bad.push(path.relative(ROOT, f)); RE.lastIndex = 0; }
  assert.deepEqual(bad, [], "استعمل wq_docs_merge");
});
test("التحديث المباشر الوحيد هو att_text في wq-att-text بشرط is(att_text, null)", () => {
  const U = /from\(\s*["']watheqa_docs["']\s*\)\s*\.\s*update\s*\(([^)]*)\)/g, hits = [];
  for (const f of files) { const s = fs.readFileSync(f, "utf8"); for (const m of s.matchAll(U)) hits.push([path.relative(ROOT, f).replace(/\\/g, "/"), m[1].trim()]); }
  assert.deepEqual(hits, [["supabase/functions/wq-att-text/index.ts", "{ att_text: text }"]]);
  assert.match(fs.readFileSync(path.join(ROOT, "supabase/functions/wq-att-text/index.ts"), "utf8"), /\.is\("att_text", null\)/);
});

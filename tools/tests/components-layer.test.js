// طبقة المكوّنات المشتركة (v243)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const tok = rd("src/modules/tokens.css");

test("الطبقة المشتركة بالرموز فقط: بلا ألوان مباشرة، وتركيز ظاهر، وألوان .check الدلالية", () => {
  const css = rd("src/modules/components.css");
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /#[0-9a-f]{3,8}\b|rgba?\(/i);
  assert.match(css, /:focus-visible\{outline:2px solid var\(--color-focus\)/);
  for (const k of ["ok", "warn", "bad"]) assert.match(css, new RegExp(`\\.check\\.${k}\\{--chk:`));
  for (const t of ["--color-card-border", "--color-focus", "--shadow-card"]) assert.equal((tok.match(new RegExp(t + ":", "g")) || []).length, 3, t);
  assert.match(css, /@media \(max-width:760px\)\{\s*\.top \.finder/, "زر البحث بين 561 و760 بنصّه");
});

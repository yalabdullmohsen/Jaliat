// v263: رابط مشروع «مساعد إنجاز» في Copilot Chat، وملف التعليمات في حزمة المعرفة. بيانات اصطناعية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const a255 = fs.readFileSync(path.join(ROOT, "src/modules/add255.js"), "utf8");
const a263 = fs.readFileSync(path.join(ROOT, "src/modules/add263.js"), "utf8");
const pure255 = a255.slice(a255.indexOf("/*AGT-PURE*/"), a255.indexOf("/*AGT-PURE-END*/"));
const pure263 = a263.slice(a263.indexOf("/*AGP-PURE*/"), a263.indexOf("/*AGP-PURE-END*/"));
const M = new Function(pure255 + pure263 + "; AGT_HOSTS.push(AGP_HOST); return { agtParse:agtParse0, agpKind, agkBuild:agkBuild0, agpWithRules, AGP_RULES_FILE, AGP_RULES };")();
const parse = s => M.agpKind(M.agtParse(s));

test("رابط المشروع الرسمي يُقبل ويُصنّف مشروعًا", () => {
  const p = parse("https://copilot.cloud.microsoft/home/projects#/projects/ab%3Acd_ef_gh-ij%3Akl.mn");
  assert.equal(p.ok, true); assert.equal(p.kind, "project"); assert.equal(p.warn, "");
  assert.equal(parse("https://copilot.cloud.microsoft/home/projects#/projects/AbC_12-xyz").kind, "project");
});
test("روابط الوكيل القديمة تبقى مقبولة", () => {
  const p = parse("https://m365.cloud.microsoft/chat/?titleId=T_00000000-0000-0000-0000-000000000000");
  assert.equal(p.ok, true); assert.equal(p.kind, "agent");
  assert.equal(parse("https://copilot.cloud.microsoft/chat/?titleId=T_1").kind, "agent");
});
test("روابط copilot.cloud.microsoft الأخرى والمشبوهة تُرفض", () => {
  for (const bad of ["https://copilot.cloud.microsoft/home", "https://copilot.cloud.microsoft/chat/conversation/abc",
    "https://copilot.cloud.microsoft/home/projects#/projects/x", "https://copilot.cloud.microsoft/home/projects?code=1#/projects/AbC_12",
    "https://copilot.cloud.microsoft/home/projects#/projects/AbC_12&access_token=x", "http://copilot.cloud.microsoft/home/projects#/projects/AbC_12",
    "https://copilot.cloud.microsoft.evil.example/home/projects#/projects/AbC_12", "https://u:p@copilot.cloud.microsoft/home/projects#/projects/AbC_12"])
    assert.equal(parse(bad).ok, false, bad);
});
test("الحزمة تضم ملف التعليمات وتحدّث الفهرس، بلا بيانات محمية", () => {
  const pk = M.agpWithRules(M.agkBuild({ at:"2026-12-10", guides:{}, sla:[], procs:{}, statuses:[], kb:[], terms:[["نشاط", "درس"]] }, {}), "2026-12-10");
  const names = pk.files.map(f => f.name);
  assert.ok(names.includes(M.AGP_RULES_FILE));
  const ix = pk.files.find(f => f.name === "00-اقرأني.txt").text;
  assert.match(ix, /- 06-المصطلحات\.txt\n- 08-تعليمات-المساعد\.txt\n\n/);
  const r = pk.files.find(f => f.name === M.AGP_RULES_FILE).text;
  assert.match(r, /مسودة للمراجعة/); assert.match(r, /استرشادية/); assert.match(r, /\[محجوب\]/);
  assert.doesNotMatch(r, /\d{12}|KW\d{2}/);
  assert.equal(pk.chars, pk.files.reduce((n, f) => n + f.text.length, 0));
  assert.equal(M.agpWithRules(pk, "x").files.filter(f => f.name === M.AGP_RULES_FILE).length, 1);
});

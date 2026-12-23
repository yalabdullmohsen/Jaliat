// v677: الخطبة التي قصر نصها عن مدتها تُعاد على أجزاء من 7 دقائق، ولا يُكتب عليها «لا ملاحظات»
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const s = fs.readFileSync(path.join(__dirname, "../../supabase/functions/sermon-transcribe/index.ts"), "utf8");
test("وضع الأجزاء: يبدأ مرة واحدة عند قصر النص، ويُقرأ بطول 420 ثانية", () => {
  const SEG = +/const SEG = (\d+)/.exec(s)[1], PART = +/const PART = (\d+)/.exec(s)[1], mode = r => !!r.secs && !!r.segs && r.segs > Math.max(1, Math.ceil(r.secs / SEG));
  for (const secs of [835, 1068, 1438, 1700, 3600]) { assert.equal(mode({ secs, segs:Math.ceil(secs / SEG) }), false); assert.equal(mode({ secs, segs:Math.ceil(secs / PART) }), true, "مدة " + secs); assert.ok(Math.ceil(secs / PART) <= 12); }
  assert.match(s, /short\(out\) && seg === 0 && !partMode\(r\)/); assert.match(s, /seg >= 11/);
});
test("النص الناقص يُقال صراحة", () => { assert.match(s, /النص غير مكتمل: أقصر بكثير من مدة التسجيل/); assert.match(s, /flags: flags \|\| null/); });

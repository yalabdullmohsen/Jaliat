// v677: الخطبة التي قصر نصها عن مدتها يُقال صراحة إن نصها غير مكتمل، ولا تُعاد على مقاطع أقصر (النموذج يؤلف كلامًا)
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const s = fs.readFileSync(path.join(__dirname, "../../supabase/functions/sermon-transcribe/index.ts"), "utf8");
test("النص الناقص يُقال صراحة", () => { assert.match(s, /النص غير مكتمل: أقصر بكثير من مدة التسجيل/); assert.match(s, /flags: flags \|\| null/); assert.match(s, /length < 3 \* r\.secs/); });
test("لا قراءة على مقاطع أقصر", () => { assert.equal(+/const SEG = (\d+)/.exec(s)[1], 1500); assert.doesNotMatch(s, /partMode|retry in parts/); });

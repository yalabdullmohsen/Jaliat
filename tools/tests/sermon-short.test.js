// v677: الخطبة التي قصر نصها عن مدتها يُقال صراحة إن نصها غير مكتمل، ولا تُعاد على مقاطع أقصر (النموذج يؤلف كلامًا)
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const s = fs.readFileSync(path.join(__dirname, "../../supabase/functions/sermon-transcribe/index.ts"), "utf8");
test("النص الناقص يُقال صراحة", () => { assert.match(s, /النص غير مكتمل: أقصر بكثير من مدة التسجيل/); assert.match(s, /flags: flags \|\| null/); assert.match(s, /length < 3 \* r\.secs/); });
test("لا قراءة على مقاطع أقصر", () => { assert.equal(+/const SEG = (\d+)/.exec(s)[1], 1500); assert.doesNotMatch(s, /partMode|retry in parts/); });
test("التسجيل الطويل أجزاء متساوية تغطيه كله، والقصير جزء واحد", () => {
  const f = new Function("secs", "const SEG=1500; return (" + /const segLen = (.*);/.exec(s)[1].replace("(secs: number)", "(secs)") + ")(secs)");
  for (let n = 1; n <= 3600; n += 7) { const L = f(n), k = Math.ceil(n / L); assert.ok(k * L >= n && k <= 6, String(n)); if (n <= 1500) assert.equal(k, 1); else assert.ok(L >= 660 && L <= 1000 && n - (k - 1) * L >= 600, n + ":" + L); }
  assert.match(s, /len = segLen\(r\.secs \|\| 0\), from = seg \* len, to = from \+ len/); assert.match(s, /Math\.ceil\(r\.secs \/ segLen\(r\.secs\)\)/); });
test("مهلة النموذج البديل لا ترمي نتيجة صالحة بعد محاولتين", () => { const f = new Function("best", "tries", "return " + /const keepBest = .*? => (.*);/.exec(s)[1]);
  assert.equal(f(null, 9), false); assert.equal(f({}, 2), false); assert.equal(f({}, 3), true); assert.match(s, /if \(keepBest\(best, r\.tries \|\| 1\)\) break; throw e;/); assert.match(s, /maxOutputTokens: cap/); });
test("النموذج البطيء لا يحتكر كل المحاولات، والمهلة تُحسب", () => { assert.match(s, /\[\.\.\.AM\.slice\(turn\), \.\.\.AM\.slice\(0, turn\)\]/); assert.match(s, /tries: SPENT\(msg\) \? t\?\.tries \|\| 1 :/);
  const SLOW = { test:new Function(/const SLOW = .*;/.exec(s)[0] + /const SPENT = .*?;/.exec(s)[0].replace("(m: string)", "(m)") + "return SPENT;")() }; for (const m of ["انتهت مهلة هذه المحاولة، وستُعاد تلقائياً", "خدمة الترجمة لم تستجب في الوقت المحدد", "The operation timed out", "ردّ معطوب من خدمة الترجمة، وستُعاد المحاولة"]) assert.ok(SLOW.test(m), m); assert.ok(!SLOW.test("تجاوز الحد المجاني المؤقت، وستُعاد تلقائياً")); });

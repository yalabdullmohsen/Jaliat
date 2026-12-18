/* ضابط الاتصالات الخارجية: أي نطاق غير معتمد في الواجهة أو دوال الخادم يُفشل البناء؛ ولا عودة لإرسال البيانات لذكاء خارجي */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../.."), CFG = JSON.parse(fs.readFileSync(path.join(ROOT, "config/egress-allowlist.json"), "utf8"));
const OK = new Set(CFG.approved.map(a => a.host)), BAD = CFG.blocked.map(b => b.host), SCOPED = CFG.scoped || [];
const scopedOk = (f, h) => SCOPED.some(x => x.host === h && x.only.includes(f));
const files = [...fs.readdirSync(path.join(ROOT, "src/modules")).filter(f => f.endsWith(".js")).map(f => "src/modules/" + f), "src/index.html",
  ...fs.readdirSync(ROOT).filter(f => /^portal.*\.(js|html)$/.test(f)),
  ...fs.readdirSync(path.join(ROOT, "supabase/functions")).filter(d => fs.existsSync(path.join(ROOT, "supabase/functions", d, "index.ts"))).map(d => `supabase/functions/${d}/index.ts`)];
test("كل نطاق خارجي في المصدر معتمد في config/egress-allowlist.json", () => {
  const bad = [];
  for (const f of files) { const s = fs.readFileSync(path.join(ROOT, f), "utf8"); for (const m of s.matchAll(/https?:\/\/([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g)) if (!OK.has(m[1]) && !scopedOk(f, m[1])) bad.push(`${f}: ${m[1]}`); }
  assert.deepEqual([...new Set(bad)], [], "نطاقات غير معتمدة");
});
test("لا اتصال بخدمات الذكاء المحظورة ولا استدعاء للدوال الموقوفة", () => {
  for (const f of files) { const s = fs.readFileSync(path.join(ROOT, f), "utf8");
    for (const h of BAD) assert.ok(!s.includes(h), `${f} يتصل بـ ${h}`);
    for (const fn of CFG.disabled_functions) assert.ok(!s.includes(`invoke("${fn}"`), `${f} يستدعي الدالة الموقوفة ${fn}`); }
});
test("النطاق المقيّد (Gemini) لا يظهر إلا في ملفه المعتمد، ودالة التسجيلات بلا OpenAI ولا ترجمة مواضيع (v412)", () => {
  for (const x of SCOPED) for (const f of files) if (!x.only.includes(f)) assert.ok(!fs.readFileSync(path.join(ROOT, f), "utf8").includes(x.host), `${f} يتصل بـ ${x.host} خارج نطاقه`);
  const s = fs.readFileSync(path.join(ROOT, "supabase/functions/sermon-transcribe/index.ts"), "utf8");
  assert.ok(!/OPENAI|openai\.com|TLANGS/.test(s)); assert.match(s, /class NoKey/);
});
test("الدوال الموقوفة منشورة بنسخة ترفض (410) بلا أي fetch", () => {
  for (const fn of CFG.disabled_functions) { const s = fs.readFileSync(path.join(ROOT, `supabase/functions/${fn}/index.ts`), "utf8"); assert.match(s, /status: 410/); assert.ok(!/fetch\(/.test(s), fn); }
});
test("Copilot معتمد (قرار 10/12/2026 2:07 ص) لكن الإرسال عبر الطبقة الوسيطة فقط: لا cpData كامل ولا إرسال مباشر (v254)", () => {
  const dir = path.join(ROOT, "src/modules");
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) { const s = fs.readFileSync(path.join(dir, f), "utf8");
    assert.ok(!/contentWindow\.postMessage\(\s*\{\s*type:\s*"jaliyat-ask"/.test(s), `${f}: إرسال مباشر لـCopilot`);
    assert.ok(!/postMessage\([^)]*cpData\(/.test(s) || f === "add245.js", `${f}: بيانات النظام تُرسل مباشرة`); }
  const g = fs.readFileSync(path.join(dir, "add245.js"), "utf8"), m = fs.readFileSync(path.join(dir, "add254.js"), "utf8");
  assert.match(g, /const CP_SUSPENDED = false;/);
  assert.match(g, /typeof cpGate === "function" \? cpGate\(msg\) : null/, "الجسر بلا حارس = منع");
  assert.match(m, /function cpGate\(msg\)\{ return cpmGuardMsg\(msg, cpmO\(\)\); \}/);
  assert.match(m, /if \(msg\.file\) return null;/, "لا ملفات عبر الجسر");
  /* المسارات القديمة تُستبدل بالطبقة الوسيطة: cpData وcpCtx لا يعيدان بيانات فعلية */
  assert.match(m, /cpData = function\(q\)\{[^\n]*dataOn:false/);
  assert.match(m, /cpCtx = function\(q\)\{ return cpData\(q\); \}/);
  /* النداء الوحيد لـCopilot Graph في الوحدة الجديدة يحمل سياق copilotContext، والويب مغلق، والمرفقات بعد التفعيل فقط */
  assert.match(m, /additionalContext:cpmChunks\(ctx\.text\)/);
  assert.match(m, /isWebEnabled:false/); assert.ok(!/isWebEnabled:true/.test(m));
  assert.match(m, /const files = CPM\.dataOn \?/);
  assert.ok(!/workiq/i.test(m), "Work IQ مدفوع بـCopilot Credits: لا يُستخدم");
});
test("وثيقة الاسترجاع لا تطلب إعادة مفاتيح خدمات الذكاء الخارجية، والدوال الموقوفة تُنشر بنسخها الرافضة (v249)", () => {
  const s = fs.readFileSync(path.join(ROOT, "docs/DISASTER_RECOVERY.md"), "utf8");
  assert.ok(!/OPENAI_API_KEY|ANTHROPIC_API_KEY/.test(s), "وثيقة الاسترجاع تذكر إعادة مفتاح ذكاء خارجي");
  assert.ok((s.match(/GEMINI_API_KEY/g) || []).length <= 1, "GEMINI_API_KEY يُذكر مرة واحدة لدالة التسجيلات وحدها");
  assert.ok(!/أعد\s+(أسرار|مفاتيح|مفتاح)[^.\n]*(ذكاء|AI|Gemini|OpenAI)/i.test(s), "وثيقة الاسترجاع تطلب إعادة أسرار الذكاء");
  assert.match(s, /لا تُعاد/); for (const fn of ["ai", "doc-read"]) assert.ok(s.includes("`" + fn + "`"), fn);
});

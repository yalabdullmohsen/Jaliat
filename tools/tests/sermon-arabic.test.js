const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "../.."), edge = fs.readFileSync(path.join(root,"supabase/functions/sermon-transcribe/index.ts"),"utf8"), ui = fs.readFileSync(path.join(root,"src/modules/add43.js"),"utf8");
const server = new Function(edge.match(/function arabicText\(value: unknown\): boolean \{[\s\S]+?\n\}/)[0].replace("value: unknown): boolean","value)")+";return arabicText")();
const client = new Function(ui.match(/function srArabicOK\(value\)\{[^\n]+\}/)[0]+";return srArabicOK")();
test("الترجمة المعتمدة عربية في الخادم والواجهة، لا عربية مختلطة", () => {
  for (const check of [server,client]) {
    assert.equal(check("الحمد لله رب العالمين، ١٢٣ [غير واضح]"),true);
    for (const s of ["",null,"বাংলা","தமிழ்","తెలుగు","മലയാളം","الحمد لله. Malayalam","آپ کیسے ہیں"]) assert.equal(check(s),false,String(s));
  }
});
test("إصلاح النص لا يغير التسجيل والتفريغ ولا يمحو الترجمة عند الفشل", () => {
  assert.match(edge,/if \(body\.repair_translation === true\)/);
  assert.match(edge,/update\(\{ translation, touched_at: new Date\(\)\.toISOString\(\) \}\)/);
  assert.match(edge,/Arabic translation repair failed; original unchanged/);
  assert.match(edge,/لا تشرح ولا تعلق ولا تعظ من عندك ولا تستنتج ولا تلخص ولا تحذف ولا تضف/);
});

test("إصلاح النص يقسم المكتوب فقط ويعيد جميع حروف المصدر بالترتيب", () => {
  const split = new Function(edge.match(/function textChunks\(value: string, size = 2500\): string\[\] \{[\s\S]+?\n\}/)[0].replace("value: string, size = 2500): string[]","value, size = 2500)").replace("chunks: string[]","chunks")+";return textChunks")();
  const text = ("أهلاً وسهلاً. هذه جملة اختبارية.\n").repeat(300);
  const parts = split(text,300); assert.equal(parts.join(""),text); assert.ok(parts.every(p=>p.length<=300));
});

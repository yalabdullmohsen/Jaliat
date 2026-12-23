// v224: لوحة القيادة التنفيذية — الحساب في الخادم exec_dashboard() بصلاحيات المستدعي، والوحدة add220 بالأغلفة، وكل مؤشر ينقل لسجلاته
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add220.js"), css = rd("src/modules/add220.css"), sql = rd("docs/migrations/2026-12-10_exec_dashboard.sql");
const body = sql.split(/=+ الاختبار/)[0];
const keys = [...new Set([...body.matchAll(/'([a-z]+_[a-z_]+)',\s*jsonb_build_object\('n'/g)].map(m => m[1]))];

test("exec_dashboard بصلاحيات المستدعي، للمدير فقط، بلا بيانات شخصية، ومعها التراجع والاختبار", () => {
  assert.match(body, /security invoker/);
  assert.doesNotMatch(body, /security definer/i);
  assert.match(body, /my_role\(\), ''\) <> 'admin'/);
  assert.match(sql, /التراجع/); assert.match(sql, /drop function if exists public\.exec_dashboard\(\)/);
  assert.match(body, /revoke all on function public\.exec_dashboard\(\) from public, anon/);
  assert.doesNotMatch(body, /\b(civil|phone|iban|pin_hash)\b/i, "أعداد مجمّعة فقط");
  assert.doesNotMatch(body, /\b(insert|update|delete)\s+(into\s+)?\w+\s+(set|values|where)/i, "لا كتابة");
  assert.doesNotMatch(body, /\bgrant\b(?![^;]*exec_dashboard)/i, "لا تغيير لصلاحيات أخرى");
  assert.match(sql, /raise exception 'نتيجة الاختبار/); assert.match(sql, /set local role authenticated/);
  for (const r of ["مدير", "موظف", "اطلاع", "النسائي"]) assert.ok(sql.includes(r), "دور في الاختبار: " + r);
});

test("كل رقم معه مصدره، ويربط بالرادار والمكافآت والصحة دون تكرار", () => {
  assert.ok(keys.length >= 30, "عدد المؤشرات " + keys.length);
  const n = (body.match(/jsonb_build_object\('n',/g) || []).length, s = (body.match(/'src',/g) || []).length;
  assert.ok(s >= n, "كل مؤشر له src");
  for (const k of ["radar_items()", "finance_gaps()", "reward_approvals", "recon", "health_events", "coord_reports", "khatib_swaps", "khatib_temp", "permit_epoch"]) assert.ok(body.includes(k), k);
  // الحالة المشتقة مطابقة لـ act_effective_core
  for (const st of ["'قادم'", "'منتهٍ'", "'ينتهي قريباً'", "'بلا تاريخ'", "'جارٍ'"]) assert.ok(body.includes(st), st);
});

test("كل مؤشر في الخادم له انتقال إلى سجلاته في الواجهة", () => {
  const go = js.slice(js.indexOf("const EX_GO"), js.indexOf("};", js.indexOf("const EX_GO")));
  for (const k of keys) assert.match(go, new RegExp(`\\b${k}:`), "انتقال المؤشر " + k);
  for (const k of keys) assert.ok(js.includes(`"${k}"`), "بطاقة المؤشر " + k);
  assert.match(js, /RD\.fk = k/, "الاختناقات تفتح الرادار مفلترًا بالنوع");
  assert.match(js, /healthOpen\(\)/);
  assert.match(js, /go\("acts", \{ st/);
});

test("الوحدة add220 بعد add217 في البناء، بالأغلفة، وبلا <style> حرفي، وعبء العمل بلا تقييم", () => {
  const b = rd("src/build.py");
  assert.match(b, /def _auto\(ext\)/);
  /* غلاف render لـ exec دُمج في موزّع add221 (D-02) */
  assert.match(rd("src/modules/add221.js"), /pageOn\("exec"[^\n]*pageOn\("txc"/);
  /* غلاف vStats دُمج في vStats الأصلية (add4، D-02): الرابط باقٍ وlا غلاف في add220 */
  assert.doesNotMatch(js, /vStats = function/); assert.match(rd("src/modules/add4.js"), /function vStats\(\)\{[\s\S]*?ex-link/);
  assert.match(js, /hookOn\("palAll", A0? => \{[\s\S]*?\}, "add220:_palAll220"/, "palAll عبر السجل (ARC-02)");
  assert.match(js, /hookOn\("afterRender:(chain|pre)", function\(v\)\{[\s\S]*?"add220:ar1(:pre)?"\)/, "afterRender عبر سجل hooks (ARC-02)");
  assert.doesNotMatch(js, /<style/i);
  assert.match(js, /sb\.rpc\("exec_dashboard"\)/);
  assert.doesNotMatch(js, /page_views|pvLog|navf/, "لا مقياس نقرات");
  assert.match(js, /S\.admin/);
  assert.match(js, /EX\.at && Date\.now\(\) - EX\.at < 18e4/, "لا حلقة تحميل عند خطأ الخادم أو رفض غير المدير");
  assert.ok(js.indexOf("if (!S.admin) return") < js.indexOf("exEnsure();\n"), "غير المدير لا يستدعي الخادم");
  assert.match(css, /@media \(max-width:760px\)/);
  for (const v of ["--primary", "--gold", "--surface"]) assert.ok(css.includes(v), v);
  assert.doesNotMatch(css, /#[0-9a-f]{6}\b/i, "متغيرات الهوية لا ألوان حرفية");
});

test("سجل التحديثات فيه v224 بقيمة عربية", () => {
  const j = JSON.parse(rd("src/modules/chlog_ar.json"));
  const k = Object.keys(j).find(x => x.startsWith("v224:"));
  assert.ok(k); assert.match(j[k], /[؀-ۿ]/);
});

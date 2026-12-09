/* QA-03 (v253): الترحيلات لا تمنح anon تنفيذ دالة خارج القائمة البيضاء في tools/sql/anon_rpc_whitelist.sql،
   ودوال security definer الجديدة (من 2026-12-10) تسحب التنفيذ من anon/public أو تكون في القائمة. التحقق الحي: شغّل الملف نفسه على الخادم. */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../.."), SQL = fs.readFileSync(path.join(ROOT, "tools/sql/anon_rpc_whitelist.sql"), "utf8");
const MIG = path.join(ROOT, "docs/migrations");
const strip = s => s.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
function whitelist(){ const b = SQL.slice(SQL.indexOf("WHITELIST-BEGIN"), SQL.indexOf("WHITELIST-END")); const arr = k => [...(strip(b).match(new RegExp(k + "\\s+text\\[\\]\\s*:=\\s*array\\[([\\s\\S]*?)\\]")) || [, ""])[1].matchAll(/'([\w]+)'/g)].map(m => m[1]);
  return { prefix:arr("wl_prefix"), definer:new Set(arr("wl_definer")), invoker:new Set(arr("wl_invoker")) }; }
const W = whitelist(), allowed = n => W.prefix.some(p => n.startsWith(p)) || W.definer.has(n) || W.invoker.has(n);
const names = list => [...list.matchAll(/(?:public\.)?"?(\w+)"?\s*\(/g)].map(m => m[1]);
/* حالة كل دالة بعد تطبيق الترحيلات بالترتيب (بلا ملفات التراجع .down.sql) */
function replay(){ const st = new Map(), defs = [];
  for (const f of fs.readdirSync(MIG).filter(f => f.endsWith(".sql") && !f.endsWith(".down.sql")).sort()) {
    const s = strip(fs.readFileSync(path.join(MIG, f), "utf8"));
    const ev = [];
    for (const m of s.matchAll(/grant\s+execute\s+on\s+function\s+([^;]*?)\s+to\s+([^;]*);/gi)) if (/\b(anon|public)\b/i.test(m[2]) && !/%[Is]/.test(m[1])) for (const n of names(m[1])) ev.push([m.index, n, true]);
    for (const m of s.matchAll(/revoke\s+(?:all|execute)[^;]*?\s+on\s+function\s+([^;]*?)\s+from\s+([^;]*);/gi)) if (/\b(anon|public)\b/i.test(m[2])) for (const n of names(m[1])) ev.push([m.index, n, false]);
    for (const m of s.matchAll(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?"?(\w+)"?\s*\(([^$]*?)\$(\w*)\$/gi)) if (/security\s+definer/i.test(m[2]) && !/returns\s+trigger/i.test(m[2])) defs.push({ f, n:m[1] });
    for (const [, n, g] of ev.sort((a, b) => a[0] - b[0])) st.set(n, g);
  }
  return { st, defs }; }

test("القائمة البيضاء مقروءة وتشمل البوابة بالتصميم", () => {
  assert.deepEqual(W.prefix, ["portal_"]);
  assert.ok(W.definer.has("verify_permit") && W.definer.has("sermon_info"));
  assert.ok(!W.definer.has("reward_amounts") && !W.definer.has("fin_export_log") && !allowed("bank_iban_full"), "الدوال المالية ليست عامة");
  assert.match(SQL, /raise exception/); assert.ok(!/\b(grant|revoke|alter|drop|insert|update|delete)\b/i.test(strip(SQL).replace(/raise exception[^;]*;/gi, "")), "الملف قراءة فقط");
});

test("كل منح تنفيذ لـanon/public في الترحيلات (الحالة الأخيرة) داخل القائمة البيضاء", () => {
  const { st } = replay(); const bad = [...st].filter(([n, g]) => g && !allowed(n)).map(([n]) => n);
  assert.deepEqual(bad, [], "اسحب التنفيذ من anon أو أضف الدالة للقائمة البيضاء بعد مراجعة");
});

/* تحقق حي في 10/12/2026 (anon_rpc_whitelist.sql على الخادم: سليم): هذه لا ينفذها anon رغم غياب revoke صريح في ملفها
   (create or replace يحفظ صلاحيات سابقة، أو تُنشأ داخل execute format في مخطط غير public) */
const LIVE_OK = new Set(["jlp_portal_me", "jlm_portal_lesson_start", "jlm_portal_me_reclink", "jlm_portal_me_rec_ctx", "jlm_acts_no_approval", "jln_daily_notify", "iban_can_view", "finance_gaps", "reward_adjust"]);
test("دوال security definer الجديدة (من 2026-12-10) تسحب التنفيذ من anon/public أو تكون في القائمة", () => {
  const { st, defs } = replay();
  const bad = defs.filter(d => d.f >= "2026-12-10" && !allowed(d.n) && !LIVE_OK.has(d.n) && st.get(d.n) !== false).map(d => `${d.f}: ${d.n}`);
  assert.deepEqual([...new Set(bad)], [], "أضف: revoke all on function public.X(...) from public, anon;");
});

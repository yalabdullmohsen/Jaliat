// v250 (P0 أمني): ثبات سياسات تضييق الصلاحيات في الترحيلات، وتوافق الواجهة (لا كتابة مباشرة على settings/المكافآت، والمبالغ والنسخ عبر الدوال المحروسة)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const MIG = fs.readdirSync(path.join(ROOT, "docs/migrations")).filter(f => /^2026-12-10_p0_0[1-7]_.*\.sql$/.test(f)).sort();
const raw = f => rd("docs/migrations", f);
const body = f => raw(f).replace(/--[^\n]*/g, "");
const M = n => MIG.find(f => f.startsWith(`2026-12-10_p0_0${n}_`));
const mods = fs.readdirSync(path.join(ROOT, "src/modules")).filter(f => /^add\d+\.js$/.test(f));
const src = Object.fromEntries(mods.map(f => [f, rd("src/modules", f)]));

test("سبعة ترحيلات موثقة، لكل منها قسم «التراجع» الذي لا يُنفَّذ تلقائيًا", () => {
  assert.equal(MIG.length, 7);
  for (const f of MIG) { const t = raw(f); assert.match(t, /-- التراجع/, f);
    const tail = t.slice(t.indexOf("-- التراجع")); assert.ok(tail.split("\n").filter(l => l.trim()).every(l => l.trim().startsWith("--")), f + ": التراجع تعليقات فقط"); }
  assert.match(rd("docs/migrations/2026-12-10_p0_00_snapshot.sql"), /POLICY sermon_import \| si_read/, "اللقطة المرجعية قبل التغيير");
});

test("H1: الأرقام المدنية للقسم وبصلاحية وظيفية، وanon بلا صلاحيات", () => {
  const s = body(M(1));
  assert.match(s, /revoke all on table public\.sermon_import from anon/);
  assert.match(s, /create policy si_read on public\.sermon_import for select to authenticated[\s\S]*dept_ok\('com_m'\)[\s\S]*has_perm\('civil_view'\)/);
  assert.doesNotMatch(s, /to anon/);
  assert.doesNotMatch(s, /grant\s[^;]*civil_view/i, "لا تُمنح civil_view لأحد");
});

test("H2: النسخ: حالة للمدير، ومحتوى لمدير الإدارة العامة مع تسجيل، ولا قراءة مباشرة", () => {
  const s = body(M(2));
  assert.match(s, /revoke all on table public\.backups from authenticated/);
  assert.match(s, /drop policy if exists "employees read backups"/);
  assert.match(s, /function public\.backup_get[\s\S]*my_dept\(\), ''\) <> 'all'[\s\S]*insert into sensitive_audit/);
  assert.doesNotMatch(s.slice(s.indexOf("function public.backup_status"), s.indexOf("function public.backup_get")), /'data', b\.data|r\.data/, "الحالة بلا محتوى");
});

test("H3/L3/L5: لا كتابة مالية مباشرة، والمبلغ عبر دالة للمخولين، وTRUNCATE مسحوب", () => {
  const s = body(M(3));
  for (const t of ["reward_history", "reward_approvals", "reward_adjustments"]) assert.match(s, new RegExp(`revoke insert, update, delete, truncate[^;]*on table public\\.${t} from anon, authenticated`));
  for (const p of ['"rh: editors write"', '"rh: editors update"', '"rh: admin delete"', "ra_editor_insert"]) assert.ok(s.includes(`drop policy if exists ${p}`), p);
  assert.doesNotMatch(s, /create policy/, "لا سياسة كتابة جديدة");
  assert.match(s, /revoke select \(amount\) on public\.reward_history from authenticated/);
  assert.match(s, /reward_can_amount[\s\S]*has_perm\('fin_export'\) or has_perm\('iban_view'\)/);
  assert.match(s, /revoke truncate on table public\.%I from anon, authenticated/);
});

test("إقفال الأشهر التاريخية: مرجع ثابت للإلحاق، تحقق 2284/158240، وسم منفصل بلا اعتماد مختلق", () => {
  const s = body(M(4));
  assert.match(s, /create table if not exists public\.reward_history_baseline[\s\S]*sha256 text not null/);
  assert.match(s, /before update or delete on public\.reward_history_baseline/); assert.match(s, /before truncate on public\.reward_history_baseline/);
  assert.match(s, /n = 2284 and s = 158240/); assert.match(s, /between '2024-01' and '2026-07'/); assert.match(s, /month <> '2026-02'/);
  assert.match(s, /'imported_locked'/); assert.match(s, /'needs_review'/);
  assert.doesNotMatch(s, /insert into reward_approvals/, "لا صفوف اعتماد ولا اسم معتمد");
  assert.match(s, /function public\.reward_history_lock[\s\S]*reward_month_locked\(m, d\)/);
  assert.match(s, /function public\.reward_adjust[\s\S]*if not reward_month_locked\(p_month, d\)[\s\S]*pg_advisory_xact_lock[\s\S]*insert into reward_adjustments/);
  assert.match(s, /s\.status = ''imported_locked''\) then/, "reward_approve يرفض الشهر المستورد المقفل");
});

test("M1: الإعدادات: لا كتابة مباشرة، والصلاحيات لمديري الإدارة العامة بلا تصعيد ذاتي، والحساسة لا تُقرأ", () => {
  const s = body(M(5));
  assert.match(s, /revoke insert, update, delete, truncate[^;]*on table public\.settings from authenticated/);
  assert.doesNotMatch(s, /create policy[^;]*on public\.settings for (insert|update|delete|all)/i);
  assert.match(s, /create policy "members read settings"[\s\S]*not settings_is_sensitive\(key\)/);
  for (const k of ["perms", "wq_recipients", "permit_assets", "wq_sync_code"]) assert.ok(s.includes(`'${k}'`), k);
  assert.match(s, /p_key = 'perms'[\s\S]*dpt <> 'all'[\s\S]*added \? me::text and not coalesce\(o->k[\s\S]*لا يمكنك منح نفسك/);
  assert.match(s, /function public\.settings_state[\s\S]*'مضبوط'/);
  assert.match(s, /function public\.permit_assets_get[\s\S]*insert into sensitive_audit/);
});

test("M2/L1/L2: غرفة التحكم والتدقيق لمديري الإدارة العامة، وcur_dept يتحقق، وprofiles بالقسم", () => {
  const s6 = body(M(6)), s7 = body(M(7));
  assert.match(s6, /sa_admin_read[\s\S]*my_dept\(\)\) = 'all'/);
  assert.match(s6, /before update or delete on public\.sensitive_audit/); assert.match(s6, /revoke update, delete, truncate on table public\.sensitive_audit from jl_portal/);
  assert.match(s6, /''scope'', ''dept''/);
  assert.match(s7, /auth\.uid\(\) is null or public\.dept_ok\(g\)/);
  assert.match(s7, /"members read profiles"[\s\S]*dept_ok\(dept\)/); assert.match(s7, /function public\.profile_names\(\)\s*returns table\(id uuid, name text, active boolean\)/);
});

test("الواجهة: لا كتابة مباشرة على settings ولا على جداول المكافآت، والنسخ والمبالغ عبر الدوال", () => {
  for (const [f, t] of Object.entries(src)) {
    if (f !== "add250.js") assert.doesNotMatch(t, /from\("settings"\)\.(upsert|insert|update|delete)/, f);
    assert.doesNotMatch(t, /from\("reward_(history|approvals|adjustments)"\)\.(upsert|insert|update|delete)/, f);
  }
  assert.doesNotMatch(src["add215.js"].match(/const RH_COLS = "[^"]*"/)[0], /amount/);
  assert.match(src["add215.js"], /rpcAll\("reward_amounts", "id"\)/);
  assert.match(src["add38.js"], /RH\.amtHidden \? "محجوب"/);
  assert.match(src["add11.js"], /sb\.rpc\("backup_status"\)/); assert.match(src["add11.js"], /sb\.rpc\("backup_get"/);
  assert.match(src["add17.js"], /sb\.rpc\("permit_assets_get"\)/);
  assert.match(src["add233.js"], /data\.scope === "dept" \? crDeptRender/);
});

test("setSave/setDel: الدالة المحروسة أولًا، والرجوع للمسار القديم فقط إن لم تُطبَّق الدالة", async () => {
  const code = src["add250.js"]; const pure = code.slice(0, code.indexOf("/* L2:"));
  const mk = rpcErr => { const calls = []; const sb = { rpc: async (n, a) => { calls.push(["rpc", n, a]); return { error: rpcErr }; },
    from: t => ({ upsert: async r => { calls.push(["upsert", t, r]); return { error: null }; }, delete: () => ({ eq: async (c, v) => { calls.push(["delete", t, v]); return { error: null }; } }) }) }; return { sb, calls }; };
  const load = sb => new Function("sb", pure + "; return { setSave, setDel, p0Missing };")(sb);
  let m = mk(null); let F = load(m.sb); await F.setSave("sermon_rate", { kd:20 }); assert.deepEqual(m.calls.map(c => c[0]), ["rpc"]);
  m = mk({ code:"42501", message:"للمدير فقط" }); F = load(m.sb); const r = await F.setSave("perms", {}); assert.equal(r.error.code, "42501"); assert.deepEqual(m.calls.map(c => c[0]), ["rpc"], "الرفض لا يرجع للكتابة المباشرة");
  m = mk({ code:"PGRST202", message:"Could not find the function public.settings_set" }); F = load(m.sb); await F.setSave("ai_lessons", { list:[] }); await F.setDel("pdone:a1");
  assert.deepEqual(m.calls.map(c => c[0]), ["rpc", "upsert", "rpc", "delete"]);
});

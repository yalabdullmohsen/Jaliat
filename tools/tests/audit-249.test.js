// v249: مراجعة مستقلة — maskPII المركزية (L4)، جلب القوائم كاملًا rpcList (M5)، حد finance_gaps الأعلى (M3)، نبض النسخ الخارجية في غرفة التحكم (M6)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add249.js");
const { maskPII } = new Function(js.slice(js.indexOf("/*PII-PURE*/"), js.indexOf("/*PII-END*/")) + "; return { maskPII };")();

test("maskPII: الرقم المدني بكل الصيغ والأرقام العربية والهندية", () => {
  for (const v of ["299012345678", "2990 1234 5678", "299-012-345-678", "2990.1234.5678", "299,012,345,678", "2 9 9 0 1 2 3 4 5 6 7 8",
    "٢٩٩٠١٢٣٤٥٦٧٨", "٢٩٩٠ ١٢٣٤ ٥٦٧٨", "٢٩٩-٠١٢-٣٤٥-٦٧٨", "۲۹۹۰۱۲۳۴۵۶۷۸", "۲۹۹۰-۱۲۳۴-۵۶۷۸", "299٠١٢-345 678", "2990 - 1234 - 5678", "299،012،345،678"]) {
    const m = maskPII(`المدني ${v} انتهى`);
    assert.equal(m, "المدني •••••••••••• انتهى", v);
  }
});
test("maskPII: الآيبان بمسافات أو شرطات أو أحرف صغيرة أو أرقام عربية، مع آخر 4 فقط", () => {
  for (const v of ["KW81CBKU0000000000001234560101", "KW81 CBKU 0000 0000 0000 1234 5601 01", "KW81-CBKU-0000-0000-0000-1234-5601-01",
    "kw81cbku0000000000001234560101", "KW٨١CBKU٠٠٠٠٠٠٠٠٠٠٠٠١٢٣٤٥٦٠١٠١", "GB29 NWBK 6016 1331 9268 19"]) {
    const m = maskPII(`الآيبان ${v} للخطيب`);
    assert.doesNotMatch(m, /CBKU|NWBK|0000|1234|١٢٣٤/, v); assert.match(m, /^الآيبان [A-Z]{2}•• •••• [0-9A-Z]{4} للخطيب$/, v);
  }
  assert.match(maskPII("KW81 CBKU 0000 0000 0000 1234 5601 01 and more"), /0101 and more$/);
});
test("maskPII: لا يمس الهاتف ولا التواريخ ولا الأرقام الأطول أو الأقصر ولا الرموز القصيرة", () => {
  for (const v of ["هاتف 50000000", "2026-12-10", "P-124 الشيخ", "1234567890123", "12345678901", "الكتاب 2026/1234", "رقم 1 2 3 4 5 6 7 8 9 10 11 12", "", "UUID 3f2a9c1e-77b4-4c1d-9a0e-1b2c3d4e5f60"])
    assert.equal(maskPII(v), v, v);
  assert.equal(maskPII(null), null); assert.equal(maskPII(undefined), undefined);
});
test("الإخفاء مركزي: البحث والتقارير والمساعد والملف الشامل ومركز المعاملات تمر بـ maskPII", () => {
  assert.match(rd("src/modules/add235.js"), /function sxMask\(v\)\{ return maskPII\(v\); \}/);
  assert.doesNotMatch(rd("src/modules/add235.js"), /\[0-9٠-٩۰-۹\]\{12\}/, "لا إخفاء محلي مكرر في add235");
  assert.match(rd("src/modules/add221.js"), /const txTx = v => esc\(typeof maskPII === "function" \? maskPII\(/);
  assert.doesNotMatch(rd("src/modules/add221.js"), /esc\(r\.(party|next_step|subj|why)\)/);
  assert.match(js, /axOutHTML = function\(o\)\{ return _axOut249\(o && \{ \.\.\.o, t:maskPII\(o\.t\), body:\(o\.body \|\| \[\]\)\.map\(maskPII\)/);
  assert.match(js, /p3Line = function\(x\)\{ return _p3Line249\(x && \{ \.\.\.x, t:maskPII\(x\.t\)/);
});

/* ---------- M5 ---------- */
const LIST_FNS = ["tx_list", "tx_list_cls", "obligations_list", "booking_board", "iban_review", "radar_items", "radar_sync", "finance_gaps", "reward_iban_full", "bank_iban_full"];
test("لا sb.rpc مباشر لدوال القوائم بلا ترقيم في أي وحدة (يُستخدم rpcList/rpcAll)", () => {
  const dir = path.join(ROOT, "src/modules"), bad = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) { const s = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of s.matchAll(/sb\.rpc\(([^;]{0,80})/g)) for (const fn of LIST_FNS) if (m[1].includes(`"${fn}"`)) bad.push(`${f}: ${fn}`); }
  assert.deepEqual(bad, []);
});
const rpcSrc = js.slice(js.indexOf("const RPC_PAGE"), js.indexOf("/* ---------- الإخفاء في المساعد"));
function fakeSb(rows, cap){ const calls = [];
  return { calls, rpc(fn, args, opt){ let f = 0, t = 1e9, ord = []; const b = {
    order(k){ ord.push(k); return b; }, range(x, y){ f = x; t = y; return b; },
    then(ok, no){ calls.push({ fn, f, t, ord:[...ord], count:opt && opt.count });
      let L = [...rows]; if (ord.length) L.sort((a, c) => a.id - c.id);
      const page = L.slice(f, Math.min(t + 1, f + cap)); return Promise.resolve({ data:page, error:null, count:opt && opt.count ? rows.length : null }).then(ok, no); } }; return b; } }; }
const mk = sb => new Function("sb", rpcSrc + "; return { rpcList, rpcErr };")(sb);
const rows = n => Array.from({ length:n }, (_, i) => ({ id:n - i }));
test("rpcList: نداء واحد بعدّ exact حين تكون الصفوف أقل من 1000 (ترتيب الدالة كما هو)", async () => {
  const sb = fakeSb(rows(478), 1000), { rpcList } = mk(sb); const r = await rpcList("tx_list_cls", { p_filter:{} }, "ref");
  assert.equal(r.data.length, 478); assert.equal(r.complete, true); assert.equal(sb.calls.length, 1); assert.equal(sb.calls[0].count, "exact"); assert.deepEqual(sb.calls[0].ord, []);
});
test("rpcList: أكثر من 1000 صف تُجلب كاملة بترقيم وترتيب ثابت بلا تكرار", async () => {
  const sb = fakeSb(rows(2350), 1000), { rpcList } = mk(sb); const r = await rpcList("tx_list", { p_filter:{} }, "id");
  assert.equal(r.error, null); assert.equal(r.data.length, 2350); assert.equal(new Set(r.data.map(x => x.id)).size, 2350);
  assert.ok(sb.calls.slice(1).every(c => c.ord.includes("id")));
});
test("rpcList: حد خادم أصغر من الصفحة يُستكمل بالترقيم، والجلب الناقص يُرفض ولا يُعرض", async () => {
  const sb = fakeSb(rows(1200), 500), { rpcList, rpcErr } = mk(sb); const r = await rpcList("iban_review", null, "id"); assert.equal(r.data.length, 1200);
  const broken = { rpc(){ let f = 0; const b = { order(){ return b; }, range(x){ f = x; return b; }, then(ok){ return Promise.resolve({ data:f ? [] : [{ id:1 }], error:null, count:5 }).then(ok); } }; return b; } };
  const x = await mk(broken).rpcList("obligations_list", null, "id"); assert.equal(x.data, null); assert.equal(x.error.incomplete, true); assert.equal(x.complete, false);
  assert.match(rpcErr(x.error, "عام"), /لم تكتمل/); assert.equal(rpcErr({ message:"x" }, "عام"), "عام");
});
test("مواضع العرض ترفض القائمة الناقصة برسالة صريحة، ولا تنتقل لدالة بديلة عند عدم الاكتمال", () => {
  for (const f of ["add217.js", "add218.js", "add221.js", "add231.js", "add237.js", "add244.js"]) assert.match(rd("src/modules", f), /rpcErr\(/, f);
  assert.match(rd("src/modules/add244.js"), /all\.error && !all\.error\.incomplete/); assert.match(rd("src/modules/add218.js"), /error && !error\.incomplete/);
  assert.match(rd("src/modules/add215.js"), /async function rpcAll\(fn, key\)\{ const r = await rpcList\(fn, null, key\)/);
});

/* ---------- M3 + M6 ---------- */
test("ترحيل finance_gaps/control_room: إضافي (create or replace) بلا drop ولا صلاحيات، ومعه التراجع", () => {
  const sql = rd("docs/migrations/2026-12-10_finance_gaps_upper.sql"), body = sql.split("===== التراجع")[0];
  assert.match(body, /create or replace function public\.finance_gaps\(\)/); assert.match(body, /create or replace function public\.control_room\(\)/);
  assert.doesNotMatch(body.replace(/^--.*$/gm, ""), /\b(drop|grant|revoke|alter table|insert|update|delete)\b/i);
  assert.match(body, /interval '1 month'/); assert.match(body, /Asia\/Kuwait/); assert.match(body, /لم يُستورد بعد: يحتاج مراجعة/);
  assert.match(body, /coalesce\(r\.status,/, "حالة finance_month_review (2026-02 قيد المراجعة) تبقى أولًا");
  assert.match(body, /if coalesce\(my_role\(\), ''\) <> 'admin' then raise exception/); assert.match(body, /private\.backup_heartbeat/);
  assert.doesNotMatch(body.replace(/^--.*$/gm, ""), /'host'|'sha256'/, "لا اسم جهاز ولا بصمة في الرد");
  assert.match(sql, /التراجع/);
});
test("بطاقة النسخة الخارجية: الحالة من العمر ونتيجة آخر اختبار استرجاع", () => {
  const src = js.slice(js.indexOf("function crHbState"), js.indexOf("if (typeof crRender"));
  const env = "const crAgeH = (t, now) => t ? (now - new Date(t).getTime()) / 36e5 : Infinity; const crAge = () => 'x'; const hcT = t => String(t); const crNum = n => String(n ?? 0); const arCount = (n, w) => n + ' ' + w; const esc = s => String(s); const CR_CHIP = { ok:'chip ok', warn:'chip warn', bad:'chip bad' }, CR_TXT = { ok:'سليم', warn:'انتبه', bad:'متعطل' };";
  const g = new Function(env + src + "; return { crHbState, crHbCard };")(), now = Date.parse("2026-12-10T12:00:00Z");
  assert.equal(g.crHbState({ last_ok:"2026-12-09T12:07:00Z", restore_at:"2026-12-09T07:55:00Z", restore_ok:true }, now), "ok");
  assert.equal(g.crHbState({ last_ok:"2026-12-09T12:07:00Z", restore_at:"2026-12-09T07:55:00Z", restore_ok:false }, now), "bad");
  assert.equal(g.crHbState({ last_ok:"2026-12-06T12:07:00Z", restore_ok:true, restore_at:"x" }, now), "bad");
  assert.equal(g.crHbState({ last_ok:null }, now), "bad");
  const h = g.crHbCard({ last_ok:"2026-12-09T12:07:00Z", count:9, count_7d:9, restore_at:"2026-12-09T07:55:00Z", restore_ok:true }, now);
  assert.match(h, /النسخة الخارجية/); assert.match(h, /آخر اختبار استرجاع/); assert.match(h, /نجح/); assert.equal(g.crHbCard(null, now), "");
});

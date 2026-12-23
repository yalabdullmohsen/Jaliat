// v237: مركز مراجعة البيانات البنكية — الواجهة لا تطلب الآيبان الكامل، والدرج مخفي بلا صلاحية iban_view، والترحيل إضافي بتراجع
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const AR = (s => s.slice(s.indexOf("/* AR-COUNT-START */"), s.indexOf("/* AR-COUNT-END */")))(rd("src/modules/add241.js")); /* v247: arCount المركزية */
const js = rd("src/modules/add237.js"), css = rd("src/modules/add237.css"), sql = rd("docs/migrations/2026-12-10_iban_review.sql");

const ROWS = [
  { cid:"1", name:"أ", hist_reasons:["طول 29"], hist_rows:12, hist_from:"2026-04", hist_to:"2026-10", hist_last4:["1111"], cur_exists:true, cur_reason:"طول 29", cur_ok:false, cur_last4:"1111", bank:"", issue:"", last_status:null, closed:false },
  { cid:"2", name:"ب", hist_reasons:["فشل التحقق الحسابي"], hist_rows:5, hist_from:"2026-04", hist_to:"2026-05", hist_last4:["2222"], cur_exists:true, cur_reason:null, cur_ok:true, cur_last4:"3333", bank:"", issue:"", last_status:null, closed:true },
];
function sandbox(perms){
  const calls = [];
  const el = { hidden:true, innerHTML:"", value:"", querySelector:() => null, focus(){} };
  const ctx = { S:{ perms, view:"rewards" }, calls, drawn:[],
    PERM:p => perms.includes(p), canIbanView:() => perms.includes("iban_view"), canIban:() => perms.includes("iban_edit"), IB_ONLY:"x",
    vRewardHist:() => "<HIST>", ibSave:async () => {}, rhLoad:async () => {}, render(){}, go(){}, ibForm(){}, toast(){}, writeFail(){}, closeDrawer(){},
    openDrawer:(t, b) => ctx.drawn.push(t), esc:s => String(s ?? ""), fmt:s => s, fmtTime:s => s, monLabel:s => s,
    $:() => el, SR:{}, IB:{}, RH:{ kb:new Map(), loaded:true },
    sb:{ rpc:(n, a) => { calls.push(n); return Promise.resolve({ data:n === "iban_review" ? ROWS : null, error:null }); } },
    rpcAll:(fn) => { calls.push(fn); return Promise.resolve({ data:ROWS }); },
    rpcList:(fn) => { calls.push(fn); return Promise.resolve({ data:fn === "iban_review" ? ROWS : null, error:null, complete:true }); }, rpcErr:(e, m) => m, /* v249 */
    document:{ addEventListener(){} } };
  ctx.hookOn = (n, fn) => { const p = ctx[n]; ctx[n] = (...a) => fn(p(...a), ...a); }; /* السجل: يلفّ الأساس كما تفعل hookPipe */
  vm.createContext(ctx); vm.runInContext(AR + "\n" + js + ";this.BRV=BRV;this.vRH=()=>vRewardHist();this.bkrOpen=bkrOpen;this.bkrBody=bkrBody;this.bkrReason=bkrReason;", ctx);
  return ctx;
}

test("الواجهة لا تطلب الآيبان الكامل ولا تعدّله", () => {
  assert.doesNotMatch(js, /reward_iban_full|bank_iban_full|bank_upsert/);
  assert.doesNotMatch(js, /from\("(khatib_bank|reward_history)"\)/);
  assert.doesNotMatch(js, /\.iban\b(?!_)/, "لا قراءة لحقل iban");
  assert.match(js, /rpcList\("iban_review", null, "cid"\)/); /* v249: عدّ exact وترقيم وفحص اكتمال */
  assert.match(js, /sb\.rpc\("iban_review_mark"/);
  assert.doesNotMatch(js, /<style/i);
  assert.match(js, /فشل الفحص الحسابي وحده لا يثبت خطأ الحساب؛ يُتحقق من البنك/);
});

test("بلا iban_view: الشريط والدرج مخفيان ولا طلب للخادم", async () => {
  for (const perms of [[], ["iban_edit"], ["fin_export"]]) {
    const c = sandbox(perms);
    assert.equal(c.vRH(), "<HIST>");
    c.bkrOpen(); await new Promise(r => setImmediate(r));
    assert.equal(c.drawn.length, 0, "الدرج لم يُفتح");
    assert.deepEqual(c.calls, [], "لم يُطلب شيء من الخادم");
  }
});

test("مع iban_view: الشريط بعدد الحالات المفتوحة والبطاقات بلا آيبان كامل", async () => {
  const c = sandbox(["iban_view"]);
  assert.equal(c.vRH(), "<HIST>"); await new Promise(r => setImmediate(r));
  assert.deepEqual(c.calls, ["iban_review"]);
  const h = c.vRH();
  assert.match(h, /data-bkropen/); assert.match(h, /حالة (واحدة )?مفتوحة/); assert.match(h, /لم يجتز آيبانها الفحص/);
  const b = c.bkrBody();
  assert.match(b, /يحتاج تصحيح في سجل البنك/); assert.match(b, /السجل الحالي صالح — الخلل في التاريخي فقط/);
  assert.match(b, /عدد الخانات 29 بدل 30/); assert.match(b, /•••• 1111/);
  assert.doesNotMatch(b, /data-bkrfix/, "زر التصحيح لأصحاب iban_edit فقط");
  assert.doesNotMatch(b, /KW\d/);
  const e = sandbox(["iban_view", "iban_edit"]); e.vRH(); await new Promise(r => setImmediate(r));
  const be = e.bkrBody(); assert.equal((be.match(/data-bkrfix/g) || []).length, 1, "زر التصحيح للحالة المحتاجة فقط");
  assert.equal(c.bkrReason("لا يبدأ بـKW"), "لا يبدأ برمز الكويت KW");
});

test("الترحيل: definer بتحقق الصلاحية، سجل يُلحق به فقط، تدقيق القراءة، تراجع", () => {
  assert.match(sql, /has_perm\('iban_view'\) or not dept_ok\(d\)/);
  assert.match(sql, /insert into sensitive_audit\(tbl, row_key, op\) values \('iban_review', d, 'read'\)/);
  assert.match(sql, /revoke all on public\.iban_review_log from public, anon, authenticated/);
  assert.doesNotMatch(sql, /grant (insert|update|delete)/i);
  assert.doesNotMatch(sql, /^\s*(alter table public\.(khatib_bank|reward_history)|update public\.|delete from)/im);
  assert.match(sql, /التراجع/); assert.match(sql, /drop table if exists public\.iban_review_log/);
  assert.match(sql, /char_length\(note\) between 3 and 300/);
  const ret = sql.slice(sql.indexOf("returns table"), sql.indexOf("language plpgsql"));
  assert.doesNotMatch(ret, /\biban text\b/, "لا يعيد الآيبان الكامل");
  assert.match(css, /@media \(max-width:700px\)/);
});

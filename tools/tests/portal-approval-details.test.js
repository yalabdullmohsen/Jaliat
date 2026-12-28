// JL-APD: الضغط على بطاقة الموافقة يفتح تفاصيلها في نافذة واحدة (الرئيسية و«الموافقات» في «حسابي»)، وزرا «تجديد» و«لا» لا يفتحانها.
// تُشغَّل كتلة JL-APD نفسها من portal.html في سياق وهمي، ويُلتقط ما تعرضه النافذة.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync(require.resolve("../../portal.html"), "utf8");
const ARN = new Function(html.slice(html.indexOf("/* JL-ARN-START"), html.indexOf("/* JL-ARN-END */")) + ";return ARN")(); /* v247: صياغة العدد العربية في _t */
const code = html.slice(html.indexOf("/* JL-APD (طلب يوسف"), html.indexOf("</script><script defer src=\"portal-nav.js"));
const REN = html.slice(html.indexOf("/* v395: نشاط ليوم واحد"), html.indexOf("function vHome(){")); /* v391: حالة التجديد من التصاريح */

function load(approvals, today = "2026-11-29") {
  const L = {}, ctx = {
    I: { approvals }, e: s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])),
    _t: (s, ...a) => { const r = a.reduce((r, v, i) => r.split("{" + i + "}").join(v), String(s)); return a.length ? ARN(r) : r; }, fd: d => d ? String(d) : "",
    left: d => Math.round((new Date(String(d).slice(0, 10)) - new Date(today)) / 864e5),
    daysTxt: a => (a.days || []).map(d => ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][d]).join("، "),
    kwYmd: ms => new Date(ms + 108e5).toISOString().slice(0, 10), $: () => null, document: { addEventListener: (t, f) => (L[t] = L[t] || []).push(f) },
  };
  vm.runInNewContext(REN + code + ";this.apState = apState;this.apDue = apDue;this.apActs = apActs;this.rnAny = rnAny;this.rnState = rnState;", ctx); const shown = []; ctx.sheet = (t, b) => shown.push({ t, b });
  return { ctx, shown, L };
}
const A = [{ no: "2611-6148", subj: "درس أسبوعي للجالية", start: "2026-06-01", end: "2026-12-04", answer: null,
  acts: [{ type: "درس ديني", title: "تفسير جزء عم", mosque: "مسجد الفاروق", days: [2, 4], time: "بعد صلاة العشاء", lect: "محمد عبد الله" }] }];

test("التفاصيل: رقم الكتاب والموضوع والحالة والتاريخان والأنشطة بمساجدها وأيامها ووقتها ومحاضرها", () => {
  const { ctx, shown } = load(A); ctx.apDetails("2611-6148");
  assert.equal(shown.length, 1); const b = shown[0].b;
  assert.match(shown[0].t, /2611-6148/);
  for (const s of ["رقم الكتاب", "درس أسبوعي للجالية", "سارية، تنتهي بعد 5 أيام", "2026-06-01", "2026-12-04", "الأنشطة المشمولة (1)", "تفسير جزء عم", "مسجد الفاروق", "الثلاثاء، الخميس", "بعد صلاة العشاء", "المحاضر: محمد عبد الله"]) assert.ok(b.includes(s), s);
  ctx.apDetails("غير موجود"); assert.equal(shown.length, 1, "رقم غير موجود لا يفتح شيئًا");
});

test("الحالة: منتهية، وطُلب تجديدها، ولن تُجدَّد، وسارية بعيدة الانتهاء", () => {
  const { ctx } = load([]);
  assert.equal(ctx.apState({ end: "2026-11-01" }), "منتهية");
  assert.equal(ctx.apState({ end: "2026-12-04", answer: "نعم" }), "طُلب تجديدها");
  assert.equal(ctx.apState({ end: "2026-12-04", answer: "لا" }), "لن تُجدَّد");
  assert.equal(ctx.apState({ end: "2027-06-01" }), "سارية");
  const { ctx: c2, shown } = load([{ no: "1", end: "2027-01-01", acts: [] }]); c2.apDetails("1"); assert.match(shown[0].b, /لا أنشطة مسجّلة على هذه الموافقة بعد/);
});

test("الضغط: البطاقة تفتح التفاصيل، وزرا «تجديد» و«لا» وأي زر داخلها لا يفتحانها، وEnter يفتحها من لوحة المفاتيح", () => {
  const { shown, L } = load(A); const row = { dataset: { apd: "2611-6148" } };
  const ev = (inBtn, extra = {}) => ({ target: { id: "", closest: s => /data-shx/.test(s) ? null : /\[data-apd\]/.test(s) ? row : inBtn ? {} : null, ...extra }, ...extra });
  L.click.forEach(f => f(ev(true))); assert.equal(shown.length, 0, "زر داخل البطاقة");
  L.click.forEach(f => f(ev(false))); assert.equal(shown.length, 1, "البطاقة نفسها");
  const kt = { closest: () => row }; L.keydown.forEach(f => f({ key: "Enter", target: kt, preventDefault() {} })); assert.equal(shown.length, 1, "Enter على عنصر داخلي لا يفتح");
  const k2 = { closest: () => k2, dataset: row.dataset }; L.keydown.forEach(f => f({ key: "Enter", target: k2, preventDefault() {} })); assert.equal(shown.length, 2);
});

// JL-BOOKS (06/12/2026): لا كتب للمنسق؛ بطاقة الرئيسية تعرض مساجد الأنشطة بلا رقم الكتاب ولا تفتح الكتاب، وتبويب «الموافقات» أُلغي
test("المواضع: لا يُفتح الكتاب من الرئيسية ولا يوجد تبويب «الموافقات»، وأزرار التجديد كما هي", () => {
  assert.doesNotMatch(html, /<h2>موافقات تقترب من نهايتها<\/h2>/);
  assert.match(html, /<h2>أنشطة تقترب نهاية موافقتها<\/h2><\/div><div class="card list">'\+soon\.map\(a=>\{const d=left\(apEnd\(a\)\);return'<div class="row"><div class="tx">/);
  assert.doesNotMatch(html, /\["ap","الموافقات"\]/);
  assert.match(html, /data-ra="نعم"|data-ra=/); assert.match(html, /if\(D\.ra\)\{t\.disabled=true;try\{const z=await rpc\("portal_me_renew"/);
  assert.match(html, /ev\.target\.closest\("button,a,select,input,textarea"\)\)return;apDetails/);
});

test("v391: التجديد مرتبط بالتصاريح: المغطّى لا يُطلب تجديده، والجزئي يعرض ما حان تجديده وحده", () => {
  const { ctx, shown } = load([{ no: "7", end: "2026-12-01", due: false, rend: "2027-06-01", acts: [{ type: "درس ديني", mosque: "أ", until: "2027-06-01", due: false, pno: "T-1", pu: "2027-06-01", by: "n1" }] }]);
  const a = ctx.I.approvals[0]; assert.equal(ctx.apDue(a), false); assert.equal(ctx.apState(a), "جُدِّدت");
  ctx.apDetails("7"); assert.match(shown[0].b, /جُدِّد · تصريح <bdi dir="ltr">T-1<\/bdi> · حتى 2027-06-01/);
  const b = { end: "2026-12-01", due: true, rend: "2026-12-01", acts: [{ mosque: "أ", due: false }, { mosque: "ب", due: true }] };
  assert.deepEqual([...ctx.apActs(b)].map(x => x.mosque), ["ب"]);
  assert.equal(ctx.apDue({ end: "2026-12-13" }), true, "v399: أسبوعان قبل النهاية"); assert.equal(ctx.apDue({ end: "2026-12-14" }), false, "v399: لا أكثر من أسبوعين"); assert.equal(ctx.apDue({ end: "2027-06-01" }), false);
  assert.match(html, /\(I\.approvals\|\|\[\]\)\.filter\(apDue\)\.sort/, "v407: القائمة لما حان تجديده وحده"); assert.doesNotMatch(html, /data-rnw/, "v407: لا زر تجديد معطّلًا قبل الموعد");
  ctx.I.approvals = [{ no: "8", end: "2026-12-14", answer: null, acts: [] }]; assert.equal(ctx.rnBox("8"), "", "v407: بقي 15 يومًا: لا يظهر شيء"); assert.equal(ctx.rnAny(), false);
  ctx.I.approvals[0].end = "2026-12-13"; assert.match(ctx.rnBox("8"), /data-ra="نعم"/, "v407: بقي 14 يومًا: يظهر"); assert.equal(ctx.rnAny(), true);
});
test("v395: محاضرة ليوم واحد انتهت وموافقتها سارية: تظهر في التفاصيل ولا يُطلب تجديدها", () => {
  const { ctx, shown } = load([{ no: "9", end: "2027-01-01", due: true, rend: "2027-01-01", acts: [{ id: "x1", type: "محاضرة دينية", mosque: "عبيد", due: true }] }]);
  ctx.I.acts = [{ id: "x1", grp: "past" }]; assert.equal(ctx.apDue(ctx.I.approvals[0]), false); ctx.apDetails("9"); assert.match(shown[0].b, /عبيد/);
  ctx.I.acts = [{ id: "x1", grp: "now" }]; assert.equal(ctx.apDue(ctx.I.approvals[0]), true);
});

test("v721: موافقة مشتركة: من لم يجب يستطيع أن يخالف، والتعارض عند القسم، والمحسوم لا يُلغى", () => {
  const { ctx } = load([]), a = { no: "9", end: "2026-12-04", answer: "نعم" };
  assert.match(ctx.rnState({ ...a, mine: true }), /طلبت التجديد.*data-rc="1"/);
  assert.match(ctx.rnState({ ...a, mine: false }), /طلب التجديد منسق آخر.*data-ra="لا"/); assert.match(ctx.rnState({ ...a, answer: "لا", mine: false }), /data-ra="نعم"/);
  for (const mine of [true, false]) assert.match(ctx.rnState({ ...a, mine, clash: true }), /جوابان مختلفان، يحسمه القسم.*data-rc="1"/);
  const d = ctx.rnState({ ...a, mine: true, decided: true }); assert.match(d, /قرر القسم التجديد/); assert.doesNotMatch(d, /<button/);
  assert.match(ctx.apState({ ...a, clash: true }), /يحسمه القسم/); assert.match(ctx.rnState(a), /data-rc="1"/, "رد خادم قديم بلا الحقول الجديدة");
  const H = fs.readFileSync(require.resolve("../../portal-home.js"), "utf8"); assert.match(H, /a\.clash \|\| a\.mine === false \|\| a\.decided/, "«لا» من منسق آخر تظهر لزميله ليخالفها");
});

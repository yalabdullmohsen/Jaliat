// JL-STALE: تحديثات البوابة في الخلفية لا تبتلع الخطأ: رسالة مترجمة وزر «إعادة المحاولة»، والبيانات السابقة تبقى ظاهرة.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const HTML = rd("portal.html"), CAL = rd("portal-cal.js"), NAV = rd("portal-nav.js"), SR = rd("portal-sreport.js");
const MSG = "تعذّر تحديث بعض البيانات، والمعروض آخر نسخة وصلتك.";

function helpers(S_ = "token") {
  const i = HTML.indexOf("const STALE={}"), j = HTML.indexOf("\n", HTML.indexOf("document.addEventListener(\"click\",ev=>{if(!ev.target.closest(\"[data-stale]\")", i));
  const el = { id: "", className: "", attrs: {}, innerHTML: "", removed: false, setAttribute(k, v) { this.attrs[k] = v; }, remove() { this.removed = true; app.kid = null; } };
  const app = { kid: null, prepend(b) { this.kid = b; } };
  let click = null, drawn = 0; const errs = [];
  const env = { S_, $: id => id === "app" ? app : id === "stale" ? app.kid : null, _t: s => s, scrollY: 0, scrollTo() {}, draw() { drawn++; },
    console: { error: (...a) => errs.push(a) }, document: { createElement: () => Object.assign(Object.create(el), { attrs: {} }), addEventListener: (t, f) => { click = f; } } };
  const fn = new Function(...Object.keys(env), HTML.slice(i, j) + "\nreturn { STALE, staleSet, staleOk, staleShow };");
  return { ...fn(...Object.values(env)), app, errs, click: () => click({ target: { closest: () => true } }), drawn: () => drawn };
}

test("فشل التحديث يُسجَّل ويظهر شريط مترجم مع إعادة المحاولة، والنجاح يزيله", () => {
  const h = helpers();
  let retried = 0;
  h.staleSet("cal", new Error("network"), () => { retried++; });
  assert.equal(h.errs.length, 1, "الخطأ يُسجَّل في الكونسول");
  assert.ok(h.app.kid, "الشريط ظاهر");
  assert.equal(h.app.kid.attrs.role, "alert");
  assert.ok(h.app.kid.innerHTML.includes(MSG) && h.app.kid.innerHTML.includes("data-stale"));
  h.click();
  assert.equal(retried, 1, "إعادة المحاولة تشغّل إعادة التحميل");
  assert.equal(h.drawn(), 1);
  assert.deepEqual(Object.keys(h.STALE), []);
  h.staleSet("permits", "x"); h.staleOk("permits");
  assert.equal(h.app.kid, null, "النجاح يزيل الشريط");
});

test("لا تحديث في الخلفية يبتلع الخطأ: التقويم والتصاريح وتقاريري والتسجيلات والرئيسية وportal_me", () => {
  for (const [f, s] of [["portal-cal.js", CAL], ["portal-nav.js", NAV], ["portal-sreport.js", SR]]) {
    assert.doesNotMatch(s, /\.catch\(\(\) => \{\}\)/, f);
    assert.match(s, /staleSet\("/, f);
  }
  assert.doesNotMatch(HTML, /portal_me_sermons[^\n]*?\.catch\(\(\)=>\{\}\)/);
  assert.doesNotMatch(HTML, /catch\(_\)\{SERMS=\[\]\}|catch\(_\)\{HX=|rpc\("portal_me",\{p_s:S_\}\);if\(j\.ok\)I=j\}catch\(_\)\{\}/);
  for (const k of ['"cal"', '"permits"', '"sreports"', '"serm"', '"home"', '"me"']) assert.ok((HTML + CAL + NAV + SR).includes("staleSet(" + k), k);
  assert.match(HTML, /staleShow\(\);window\.scrollTo\(0,0\)\}/, "الشريط يبقى بعد إعادة الرسم");
});

test("الرسالة مترجمة في كل اللغات", () => {
  for (const f of fs.readdirSync(require.resolve("../../portal-i18n/en.json").replace(/en\.json$/, ""))) {
    const d = JSON.parse(rd("portal-i18n/" + f));
    assert.ok(d[MSG] && d["إعادة المحاولة"], f);
  }
});

test("قائمة الجاليات في شاشة الدخول (portal_comms): الفشل يظهر الشريط، وإعادة المحاولة لا ترسم الصفحة الرئيسية", () => {
  assert.doesNotMatch(HTML, /rpc\("portal_comms",\{p_sec:SEC\}\)[^\n]*?\.catch\(\(\)=>\{\}\)/);
  assert.match(HTML, /function cmLoad\(\)\{rpc\("portal_comms",\{p_sec:SEC\}\)[^\n]*\.catch\(x=>staleSet\("comms",x,cmLoad\)\)\}/);
  assert.match(HTML, /function enter\(t\)\{staleOk\("comms"\);/, "يزول الشريط بعد الدخول");
  const h = helpers("");
  let n = 0; h.staleSet("comms", new Error("network"), () => { n++; });
  assert.ok(h.app.kid.innerHTML.includes(MSG));
  h.click();
  assert.equal(n, 1, "إعادة تحميل القائمة");
  assert.equal(h.drawn(), 0, "بلا رسم للرئيسية قبل الدخول");
});

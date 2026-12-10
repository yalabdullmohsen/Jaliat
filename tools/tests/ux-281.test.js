// v281: الرئيسية المركّزة: أهم خمسة بنود مرتبة بالأولوية، وبقية الأقسام مطوية بلا حذف
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const rd = (...p) => fs.readFileSync(path.join(__dirname, "../..", ...p), "utf8");
const js = rd("src/modules/add281.js"), css = rd("src/modules/add281.css");
const P = new Function(js.slice(js.indexOf("/*HF-PURE*/"), js.indexOf("/*HF-PURE-END*/")) + "; return { hfTop, hfKind, hfHello, HF_MAX };")();

test("الأهم أولًا: العاجل ثم ما يحتاج تدخلًا ثم القريب، بحد خمسة وبلا تكرار", () => {
  const T = [{ k:"gold", t:"مهمة قريبة", open:"task:1" }, { k:"bad", t:"مهمة متأخرة", open:"task:2" }];
  const A = [{ k:"warn", t:"طلب", open:"req:1" }, { k:"bad", t:"تعارض", open:"act:9" }, { k:"bad", t:"مكرر", open:"task:2" }];
  const D = [{ k:"warn", t:"حجز", open:"bk:1" }, { k:"", t:"موعد", open:"act:3" }, { k:"gold", t:"يبدأ", open:"act:4" }];
  const r = P.hfTop(T, A, D);
  assert.equal(P.HF_MAX, 5); assert.equal(r.top.length, 5); assert.equal(r.total, 7); assert.equal(r.urgent, 2); assert.equal(r.need, 4);
  assert.deepEqual(r.top.map(x => x.open), ["task:2", "act:9", "req:1", "bk:1", "task:1"]);
  assert.deepEqual(P.hfTop([], [], []), { top:[], total:0, urgent:0, need:0 });
  assert.deepEqual(["bad", "warn", "gold", ""].map(k => P.hfKind({ k })), ["urgent", "action", "soon", "soon"]);
});

test("بالأغلفة وبلا طلبات شبكة، والأقسام تُطوى في مكانها (لا حذف ولا نقل خارج الحاويات)", () => {
  assert.match(js, /const _vHome281 = vHome;\s*\nvHome = function/); assert.match(js, /hookOn\("afterRender", v => \{ if \(v === "home"\) hfLayout\(\); \}, "add281:hfLayout"\)/);
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(|<style/);
  assert.match(js, /W\.seen = keep\[0\]; W\.muted = keep\[1\]/, "حالة منع التكرار في v244 تُعاد كما كانت");
  for (const k of ["mine", "brief", "dept", "wq"]) assert.match(js, new RegExp(`\\["${k}", "`));
  assert.match(css, /\.hf-fold\[aria-expanded="false"\]\+\*\{display:none\}/);
  const c = css.replace(/\/\*[\s\S]*?\*\//g, ""); assert.doesNotMatch(c, /#[0-9a-f]{3,8}\b|rgba?\(|!\s*important/i);
});

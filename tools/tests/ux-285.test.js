// v285: تعميم النمط على الجداول والنماذج (بطاقة الجوال: العنوان أولًا والقيم الفارغة لا تُعرض)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const rd = (...p) => fs.readFileSync(path.join(__dirname, "../..", ...p), "utf8");
const js = rd("src/modules/add285.js"), css = rd("src/modules/add285.css"), t240 = rd("src/modules/add240.css");
const P = new Function(js.slice(js.indexOf("/*TB-PURE*/"), js.indexOf("/*TB-PURE-END*/")) + "; return { tbEmpty, tbTitleIdx };")();

test("القيمة الفارغة والعنوان", () => {
  for (const v of ["", "—", " - ", "–", null]) assert.equal(P.tbEmpty(v), true, String(v));
  for (const v of ["0", "لا", "—أ"]) assert.equal(P.tbEmpty(v), false, v);
  assert.equal(P.tbTitleIdx(["1", "درس ديني", "الهندية"]), 1, "الرقم التسلسلي ليس عنوانًا");
  assert.equal(P.tbTitleIdx(["—", "", "يوسف"]), 2); assert.equal(P.tbTitleIdx(["03/11/2026 12:00 م", "موظف"]), 0); assert.equal(P.tbTitleIdx(["—", "12"]), -1);
});

test("عرض فقط: وسوم على الخلايا، وخلايا الأزرار لا تُخفى، وبلا طلبات شبكة", () => {
  assert.match(js, /!c\.querySelector\("button,a,input,select,img,svg"\) && tbEmpty\(c\.textContent\)/);
  assert.doesNotMatch(js, /sb\.(from|rpc)\(|sbAll\(|rpcAll\(|fetch\(|<style|\.remove\(\)|innerHTML/);
  assert.match(t240, /table\.tx-cards td\.tx-title::before,table\.tx-cards td\[data-empty\]\{display:none\}/);
  const c = css.replace(/\/\*[\s\S]*?\*\//g, ""); assert.doesNotMatch(c, /#[0-9a-f]{3,8}\b|rgba?\(|!\s*important/i);
});

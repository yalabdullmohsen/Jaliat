/* SEC-08 (v253): كل إدراج لقيمة في قالب HTML يمر بـ esc() أو دالة آمنة معروفة؛ غير المُثبت آليًا مسموح فقط إن كان في القائمة الموثقة xss-allow.json */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const X = require("./xss-scan.js");

test("الماسح يميز الآمن من غير المُثبت", () => {
  const bad = X.scanSource('const a = `<b>${esc(x.name)}</b><i>${n + 1}</i>${L.map(r => `<td>${r.title}</td>`).join("")}${ok ? "نعم" : `<s>${esc(z)}</s>`}${x.id}${MONTHS[m]}`;');
  assert.deepEqual(bad.map(b => b.expr), ["r.title"]);
  assert.deepEqual(X.scanSource("const a = `نص ${x.name} بلا وسوم`;"), [], "قالب بلا HTML لا يُفحص");
  assert.deepEqual(X.scanSource('const r = /`<b>${x}/; const a = "`<b>${y}`";'), [], "النصوص والتعابير النمطية ليست قوالب");
  assert.deepEqual(X.scanSource("const a = `<a href=\"${u}\">${esc(t)}</a>`;").map(b => b.expr), ["u"]);
});

test("لا إدراج غير مُثبت جديد في قوالب HTML (خارج القائمة الموثقة)", () => {
  const A = JSON.parse(fs.readFileSync(X.ALLOW_PATH, "utf8"));
  assert.ok(A._categories && A._doc, "القائمة موثقة بفئاتها");
  const over = X.diffAllow(X.scanAll(), A);
  assert.deepEqual(over, [], "أدرج القيمة عبر esc() أو أضفها للقائمة بعد مراجعة");
});

test("المخالفات المصلحة في v253 لا تعود (قيم بيانات في سمات)", () => {
  const read = f => fs.readFileSync(require("path").join(__dirname, "../../src/modules", f), "utf8");
  assert.ok(!read("add19.js").includes('data-wat="${t.phone}"'));
  assert.ok(!read("add3.js").includes('src="${o.preview}"'));
  assert.ok(!read("add11.js").includes('href="${urls[i]}"'));
  assert.ok(!read("add12.js").includes('value="${v.t_from}"'));
  assert.ok(!read("add81.js").includes('="${d.code}"'));
});

test("esc يهرّب المحارف الخطرة الخمسة", () => {
  const src = fs.readFileSync(require("path").join(__dirname, "../../src/base/index.html"), "utf8");
  const def = src.match(/const esc = s => [^\n]+/)[0]; const esc = new Function(def + "; return esc;")();
  assert.equal(esc(`<img src=x onerror="a('b')">&`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;");
});

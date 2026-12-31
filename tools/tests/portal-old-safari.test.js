// واقعة 31/12/2026: منسق على آيفون قديم لا يدخل البوابة، ورسالته «Can't find variable: ntOn». سفاري القديم لا يجد ثوابت الكتلة {…} من دالة معرّفة فيها بـfunction.
// القاعدة: كل دالة معرّفة بالاسم في البوابة تكون في أعلى الملف أو داخل دالة، لا داخل كتلة أو if
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", ".."), MOD = process.env.PW ? path.dirname(process.env.PW) : "/opt/npm-tools/node_modules";
const need = n => { for (const p of [n, path.join(MOD, n), path.join("/tmp/eb/node_modules", n)]) try { return require(p); } catch (_) { /* المسار التالي */ } return null; };
const acorn = need("acorn"), walk = need("acorn-walk");
const scan = (f, s) => { const L = []; walk.fullAncestor(acorn.parse(s, { ecmaVersion:2023, locations:true }), (n, A) => { if (n.type !== "FunctionDeclaration") return; const p = A[A.length - 2], g = A[A.length - 3];
  if (p.type !== "Program" && !(p.type === "BlockStatement" && /Function/.test(g.type))) L.push(`${f}:${n.loc.start.line} ${n.id.name}`); }); return L; };
test("لا دالة معرّفة داخل كتلة في ملفات البوابة", { skip:!acorn || !walk }, () => {
  assert.equal(scan("x", "{ const a = 1; function b() { return a; } }").length, 1); assert.equal(scan("x", "(function () { const a = 1; function b() { return a; } })();").length, 0);
  const L = fs.readdirSync(ROOT).filter(f => /^portal-.*\.js$/.test(f)).flatMap(f => scan(f, fs.readFileSync(path.join(ROOT, f), "utf8")));
  for (const m of fs.readFileSync(path.join(ROOT, "portal.html"), "utf8").matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) L.push(...scan("portal.html", m[1]));
  assert.deepEqual(L, []); });

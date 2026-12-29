// v831: اختبارات القاعدة صادقة ومعزولة. كان مجلدها ومنفذها ثابتين فيمسح تشغيلٌ تشغيلًا، وكان فشل psql داخل أنبوب يُعد نجاحًا، ولم تكن البوابة تشغّلها
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), D = path.join(__dirname, "../sql-tests");
const rd = f => fs.readFileSync(f, "utf8"), dirs = fs.readdirSync(D).filter(n => fs.existsSync(path.join(D, n, "run.sh")));
test("كل اختبار قاعدة يفشل بفشل خطوته، ولا مجلد ولا منفذ مشترك", () => {
  assert.ok(dirs.length >= 20);
  for (const n of dirs) { const s = rd(path.join(D, n, "run.sh"));
    assert.ok(/^set -e/m.test(s), n + ": بلا set -e"); assert.ok(/pipefail/.test(s) || /sql-tests|\.\/pg\.sh|\/\.\.\/pg\.sh/.test(s), n + ": بلا pipefail");
    assert.ok(/\/\.\.\/pg\.sh/.test(s) || /mktemp -d/.test(s) && /listen_addresses=/.test(s), n + ": مجلد أو منفذ ثابت");
    for (const f of fs.readdirSync(path.join(D, n))) assert.ok(!/\/tmp\/\w+_pg\b/.test(rd(path.join(D, n, f))), n + "/" + f + ": مسار ثابت"); }
  assert.match(rd(path.join(D, "pg.sh")), /set -o pipefail/); });
test("بوابة النشر تشغّل اختبارات القاعدة", () => assert.match(rd(path.join(__dirname, "../../.github/workflows/check.yml")), /tools\/sql-tests\/all\.sh/));

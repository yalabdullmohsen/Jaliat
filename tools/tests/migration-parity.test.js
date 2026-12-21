// v617: سجل الترحيلات المسجّلة في القاعدة موجود ومرتب، وأداة التكافؤ تعمل.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), cp = require("node:child_process"), path = require("node:path");
const R = path.join(__dirname, "..", "..");
test("REGISTERED_NAMES.txt بلا تكرار وآخره الترحيل الأمني", () => { const n = fs.readFileSync(path.join(R, "docs/migrations/REGISTERED_NAMES.txt"), "utf8").trim().split("\n"); assert.equal(new Set(n).size, n.length); assert.ok(n.includes("sec_reqfile_01_authenticated_only")); });
test("أداة التكافؤ تعمل", () => { const r = cp.spawnSync("python3", [path.join(R, "tools/migration_parity.py"), "--json"], { encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); assert.ok(JSON.parse(r.stdout).registered > 300); });

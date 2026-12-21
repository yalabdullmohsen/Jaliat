// v614: لا تتراكم طبقات جديدة: إعادة تعريف دالة قائمة تفشل ما لم يهبط السقف أو يبقى كما هو.
const { test } = require("node:test"), assert = require("node:assert/strict"), cp = require("node:child_process"), path = require("node:path");
test("سقف الطبقات الزائدة لم يُتجاوز", () => { const r = cp.spawnSync("python3", [path.join(__dirname, "..", "layer_budget.py")], { encoding: "utf8" }); assert.equal(r.status, 0, r.stdout + r.stderr); });

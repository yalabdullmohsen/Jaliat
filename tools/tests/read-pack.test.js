// حزمة القراءة: قائمة الدوال المسموحة واحدة في الواجهة والخادم، ولا تدخلها كتابة
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = path.join(__dirname, "..", ".."), rd = f => fs.readFileSync(path.join(R, f), "utf8"), names = s => [...s.matchAll(/["'](\w+)["']/g)].map(m => m[1]).sort();
const ui = names(/const PACK_RPC = new Set\(\[([\s\S]*?)\]\)/.exec(rd("src/base/index.html"))[1]), db = names(/array\[('comms_retired'[\s\S]*?)\];/.exec(rd("docs/migrations/2026-12-25_v712h_read_pack.sql"))[1] + ",'my_authority'").filter(n => n !== "mosque_geo_list");   // أضاف v715a الأولى، وأزال v743a دالة الموقع
test("قائمة القراءة متطابقة بين الواجهة والخادم", () => { assert.ok(ui.length > 20); assert.deepEqual(ui, db); });
test("لا دالة كتابة في الحزمة", () => assert.deepEqual(ui.filter(n => /(^|_)(save|decide|mark|set|delete|send|sync|run|approve)(_|$)/.test(n) && !/^reward_can_/.test(n)), []));

// انقطاع الشبكة لحظة: القراءة تُعاد مرة واحدة، والكتابة والإلغاء لا يُعادان
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "../../src/base/index.html"), "utf8"), a = src.indexOf("const isRead ="), b = src.indexOf("\n", src.indexOf("const authFetch =", a));
let marks = [];
const run = async (url, o, errs) => { let n = 0; marks = []; const fetch = async () => { const e = errs[n++]; if (e) throw e; return { clone:() => "ok", toString:() => "ok" }; };
  const f = new Function("fetch", "setTimeout", "clearTimeout", "netMark", src.slice(a, b) + "; return authFetch;")(fetch, fn => fn(), () => {}, (u, bad) => marks.push(!!bad)); const r = await f(url, o).catch(e => e.name); return [String(r), n]; };
const R = "https://x/rest/v1/", drop = new TypeError("Load failed"), ab = Object.assign(new Error("x"), { name:"AbortError" });
test("القراءة تُعاد مرة", async () => {
  assert.deepEqual(await run(R + "acts?select=*", {}, [drop]), ["ok", 2]);
  assert.deepEqual(await run(R + "rpc/coord_suggest", { method:"POST" }, [drop]), ["ok", 2]);
  assert.deepEqual(await run(R + "acts", {}, [drop, drop]), ["TypeError", 2], "مرة واحدة فقط");
});
test("الكتابة والإلغاء لا يُعادان", async () => {
  for (const [u, o] of [["acts", { method:"POST" }], ["acts?id=eq.1", { method:"PATCH" }], ["acts?id=eq.1", { method:"DELETE" }], ["rpc/coord_move_decide", { method:"POST" }], ["rpc/reward_sheet_approve", { method:"POST" }]]) assert.deepEqual(await run(R + u, o, [drop]), ["TypeError", 1], u);
  assert.deepEqual(await run(R + "acts", {}, [ab]), ["AbortError", 1]);
});
test("القراءة الفاشلة تُعلن ولا تظهر قائمة فارغة", async () => {
  await run(R + "acts", {}, [drop, drop]); assert.deepEqual(marks, [true]);
  await run(R + "acts", {}, [drop]); assert.deepEqual(marks, [false]);
  await run(R + "acts", {}, [ab]); assert.deepEqual(marks, [], "الإلغاء ليس عطلًا");
  await run(R + "acts", { method:"POST" }, [drop]); assert.deepEqual(marks, [], "الكتابة لها رسالتها");
  const mods = fs.readdirSync(path.join(__dirname, "../../src/modules")).filter(x => x.endsWith(".js") && x !== "add2.js").map(x => fs.readFileSync(path.join(__dirname, "../../src/modules", x), "utf8")).join("\n") + src;
  assert.deepEqual(mods.match(/\bS\.\w+ = (\w+\.)?data \|\| \[\]/g), null, "فشل التحميل لا يمسح القائمة المعروضة");
});

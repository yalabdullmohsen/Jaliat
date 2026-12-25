// انقطاع الشبكة لحظة: القراءة تُعاد مرة واحدة، والكتابة والإلغاء لا يُعادان
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "../../src/base/index.html"), "utf8"), a = src.indexOf("const isRead ="), b = src.indexOf("\n", src.indexOf("const authFetch =", a));
const run = async (url, o, errs) => { let n = 0; const fetch = async () => { const e = errs[n++]; if (e) throw e; return "ok"; };
  const f = new Function("fetch", "setTimeout", "clearTimeout", src.slice(a, b) + "; return authFetch;")(fetch, fn => fn(), () => {}); const r = await f(url, o).catch(e => e.name); return [r, n]; };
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

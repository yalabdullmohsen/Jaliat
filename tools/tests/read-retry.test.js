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
/* v726: خادم بارد يرد 500 لانتهاء المهلة: تُعاد القراءة مرتين بهدوء، ولا تُعلن إلا إن فشلت كلها */
const cold = async (u, o, codes) => { let n = 0, live = 0, top = 0; const m = [], fetch = async () => { live++; top = Math.max(top, live); await new Promise(r => setImmediate(r)); live--; const s = codes[n++] ?? 200; return { status:s, ok:s < 400, clone(){ return this; } }; };
  const f = new Function("fetch", "setTimeout", "clearTimeout", "netMark", src.slice(a, b) + "; return { authFetch, inLane, plainFetch };")(fetch, fn => setImmediate(fn), () => {}, (x, bad) => m.push(!!bad)); const r = await f.authFetch(u, o); return { s:r.status, n, m, f, top:() => top }; };
test("خادم متأخر: القراءة تُعاد وحدها قبل أي رسالة، والكتابة لا تُعاد", async () => {
  let x = await cold(R + "watheqa_docs?select=id", {}, [500]); assert.deepEqual([x.s, x.n, x.m], [200, 2, [false]]);
  x = await cold(R + "watheqa_docs?select=id", {}, [500, 503]); assert.deepEqual([x.s, x.n, x.m], [200, 3, [false]]);
  x = await cold(R + "watheqa_docs?select=id", {}, [500, 500, 500]); assert.deepEqual([x.s, x.n, x.m], [500, 3, [true]]);
  x = await cold(R + "watheqa_docs", { method:"POST" }, [500]); assert.deepEqual([x.s, x.n], [500, 1]);
  x = await cold(R + "watheqa_docs?select=id", {}, [404]); assert.deepEqual([x.s, x.n], [404, 1]); });
test("حزمة فشلت: طلباتها واحدًا بعد واحد فلا يُخنق الخادم، ولا يتوقف الصف", async () => {
  const x = await cold(R + "watheqa_docs", {}, []), L = await Promise.all([1, 2, 3, 4].map(i => x.f.inLane(() => x.f.plainFetch(R + "watheqa_docs?i=" + i, {}, fn => fn())))); assert.equal(L.length, 4); assert.equal(x.top(), 1); });

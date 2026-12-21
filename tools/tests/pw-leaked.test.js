// D-06: كل موضع يكتب فيه الموظف كلمة جديدة يفحصها قبل الإرسال، ولا يخرج من الجهاز إلا أول 5 خانات من البصمة
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const R = f => fs.readFileSync(path.join(__dirname, "..", "..", "src", f), "utf8"), B = R("base/index.html"), M = R("modules/add23.js");
const i = B.indexOf("async function pwLeaked"), code = B.slice(i, B.indexOf("\n}\n", i) + 2), mk = f => new Function("fetch", code + ";return pwLeaked")(f);
const h = crypto.createHash("sha1").update("password1234").digest("hex").toUpperCase();
test("يكتشف المسرّبة ويرسل 5 خانات فقط", async () => { let u; const f = async x => { u = x; return { ok: true, text: async () => `AAA:1\r\n${h.slice(5)}:42\r\n` }; };
  assert.equal(await mk(f)("password1234"), true); assert.equal(u, "https://api.pwnedpasswords.com/range/" + h.slice(0, 5)); });
test("سطر الحشو (0) وغير المسرّبة وتعذّر الخدمة لا تمنع", async () => { assert.equal(await mk(async () => ({ ok: true, text: async () => h.slice(5) + ":0" }))("password1234"), false);
  assert.equal(await mk(async () => ({ ok: true, text: async () => "ABC:3" }))("x"), false); assert.equal(await mk(async () => { throw new Error("net"); })("x"), false); assert.equal(await mk(async () => ({ ok: false }))("x"), false); });
test("المواضع الثلاثة تفحص قبل الإرسال", () => { for (const [s, a, b] of [[M, 'pwLeaked($("#ar-pass").value)', 'sb.rpc("request_account"'], [M, "await pwLeaked(a)", "updateUser("], [B, "await pwLeaked(a)", "updateUser("]]) { const x = s.indexOf(a); assert.ok(x > 0 && x < s.indexOf(b, x), a); }
  assert.equal((B + fs.readdirSync(path.join(__dirname, "../../src/modules")).filter(f => f.endsWith(".js")).map(f => R("modules/" + f)).join("")).match(/auth\.updateUser\(\s*\{\s*password/g).length, 2, "موضع جديد لتغيير كلمة المرور يلزمه الفحص"); });

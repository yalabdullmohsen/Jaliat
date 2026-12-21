// D-06: فحص كلمات المرور المسرّبة المجاني (k-anonymity) في manage-users عند الإنشاء والتغيير، ويفشل مفتوحًا عند انقطاع الخدمة.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const F = path.join(__dirname, "..", "..", "supabase", "functions"), R = f => fs.readFileSync(path.join(F, f), "utf8");
const src = R("_shared/pwned.ts").replace("export async function", "async function").replace(/\(pw: string, f: typeof fetch = fetch\): Promise<number \| null>/, "(pw, f = fetch)");
const pwned = new Function(src + "; return pwnedCount;")();
const sha = s => crypto.createHash("sha1").update(s).digest("hex").toUpperCase();
test("يرسل أول 5 خانات فقط ويقرأ العدد", async () => { let url; const h = sha("password");
  const f = async u => { url = u; return { ok: true, text: async () => `0000000000000000000000000000000000A:1\r\n${h.slice(5)}:9999\r\n` }; };
  assert.equal(await pwned("password", f), 9999); assert.equal(url, `https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`); assert.ok(!url.includes(h.slice(5))); });
test("كلمة غير مسرّبة = 0، وتعذّر الاتصال = null (مفتوح)", async () => {
  assert.equal(await pwned("x9$Zq!viable-unique-phrase", async () => ({ ok: true, text: async () => "ABCDE:3" })), 0);
  assert.equal(await pwned("a", async () => { throw new Error("net"); }), null); assert.equal(await pwned("a", async () => ({ ok: false })), null); });
test("manage-users يفحص في الإنشاء والتعديل، قبل أي كتابة", () => { const s = R("manage-users/index.ts"); assert.match(s, /_shared\/pwned\.ts/);
  assert.equal((s.match(/await leaked\(body\.password\)\) return json\(\{ error: PWNED_MSG \}, 400\)/g) || []).length, 2);
  assert.ok(s.indexOf("await leaked(") < s.indexOf("password: body.password, email_confirm")); });
/* قرار يوسف 16/12/2026: لا حساب يُفتح آليًا. كانت نسخة المستودع (14) أقدم من الحية (15) وفيها الفتح التلقائي؛ نشرها كان سيلغي القرار */
test("self_approve يعيد الحالة فقط ولا ينشئ حسابًا", () => { const s = R("manage-users/index.ts"), a = s.indexOf('if (act === "self_approve")'), b = s.slice(a, s.indexOf("const token =", a));
  assert.ok(a > 0); assert.doesNotMatch(b, /createUser|\.insert\(|\.update\(|AUTO/); assert.match(s, /const canApprove = async/); });

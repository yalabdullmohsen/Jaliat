// v618: D-08 مقارنة أسرار الدوال الطرفية بزمن ثابت عبر _shared/safe_eq.ts.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const F = path.join(__dirname, "..", "..", "supabase", "functions"), R = f => fs.readFileSync(path.join(F, f), "utf8");
test("لا مقارنة مباشرة لترويسة x-hook", () => { for (const f of ["notify-push", "portal-push", "sermon-transcribe"]) { const s = R(f + "/index.ts"); assert.ok(!/get\("x-hook"\)\s*!==/.test(s), f); assert.match(s, /safeEq\(req\.headers\.get\("x-hook"\)/); assert.match(s, /_shared\/safe_eq\.ts/); } });
test("safeEq منطقيًا صحيح", async () => { const src = R("_shared/safe_eq.ts").replace("export async function", "async function").replace(/\(a: [^)]*\): Promise<boolean>/, "(a, b)") + "; return safeEq;"; const safeEq = new Function(src)();
  assert.equal(await safeEq("abc", "abc"), true); assert.equal(await safeEq("abc", "abd"), false); assert.equal(await safeEq("", ""), false); assert.equal(await safeEq(null, "a"), false); assert.equal(await safeEq("a", "ab"), false); });

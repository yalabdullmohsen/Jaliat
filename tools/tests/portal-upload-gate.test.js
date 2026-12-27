// رفع البوابة: تعذّر القراءة لا يُقال عنه «حساب موقوف»، وحد يومي لكل حساب، والقارئ يُبقي التسجيل على الجوال في 503 و429
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const src = fs.readFileSync(path.join(__dirname, "../../supabase/functions/portal-upload/index.ts"), "utf8").replace(/^import .*$/m, "").replace(/: Record<string, string>/g, "").replace(/\)!/g, ")").replace(/\(b: unknown, s = 200\)/, "(b, s = 200)");
async function call(o = {}, body = {}) { let h; const now = Date.now(), one = r => { const q = { select:() => q, eq:() => q, in:() => q, maybeSingle:async () => r }; return q; };
  const sb = { from:t => one(t === "portal_sessions" ? o.ses || { data:{ account_id:"a", expires:new Date(now + 1e6).toISOString() } } : o.acc || { data:{ id:"a", active:true, role:o.role || "خطيب" } }), rpc:async () => ({ data:o.gate || null }),
    storage:{ from:() => ({ list:async () => o.list || { data:[] }, createSignedUploadUrl:async () => ({ data:{ signedUrl:"u", token:"t" } }) }) } };
  new Function("Deno", "createClient", "crypto", src)({ serve:f => { h = f; }, env:{ get:() => "x" } }, () => sb, crypto.webcrypto);
  const r = await h({ method:"POST", json:async () => ({ s:"s".repeat(48), type:"audio/mp4", size:9e6, ...body }) }); return [r.status, await r.json()]; }
const files = (n, size, ago = 0) => ({ data:Array.from({ length:n }, () => ({ created_at:new Date(Date.now() - ago).toISOString(), metadata:{ size } })) });
test("الرفع المعتاد يمر", async () => { assert.equal((await call())[0], 200); assert.equal((await call({ list:files(9, 9e6) }))[0], 200); });
test("تعذّر قراءة الجلسة أو الحساب: مشغول، لا موقوف ولا منتهية", async () => { for (const o of [{ ses:{ error:{} } }, { acc:{ error:{} } }]) { const [s, j] = await call(o); assert.equal(s, 503); assert.doesNotMatch(j.msg, /موقوف|الجلسة/); }
  assert.equal((await call({ acc:{ data:{ id:"a", active:false } } }))[0], 403); assert.equal((await call({ ses:{ data:null } }))[0], 401); });
test("الحد اليومي بالعدد وبالحجم، وما قبل يوم لا يُحسب، وتعذّر العد لا يمنع", async () => { assert.equal((await call({ list:files(60, 1) }))[0], 429); assert.equal((await call({ list:files(5, 48e6) }))[0], 429); assert.equal((await call({ list:files(60, 9e6, 9e7) }))[0], 200); assert.equal((await call({ list:{ error:{} } }))[0], 200); });
test("حساب التسجيل: حده القائم وصوت فقط", async () => { assert.equal((await call({ role:"مسجّل", gate:"الحد" }))[0], 429); assert.equal((await call({ role:"مسجّل" }, { type:"image/png" }))[0], 403); });

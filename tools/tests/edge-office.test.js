// v715f: صفة المالك ورئيس القسم من سجل القاعدة (acct_office) لا من اسم الدخول، وتُشغَّل الدالة نفسها هنا بخادم وهمي.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), M = require("node:module");
const src = fs.readFileSync(path.join(__dirname, "../../supabase/functions/manage-users/index.ts"), "utf8");
const ID = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const P = { [ID(1)]:{ username:"boss", role:"admin", active:true, dept:"all" }, [ID(2)]:{ username:"chief", role:"admin", active:true, dept:"com_m" }, [ID(3)]:{ username:"yousef", role:"admin", active:true, dept:"com_m" }, [ID(4)]:{ username:"emp", role:"editor", active:true, dept:"com_m" } };
function handler(officeErr){
  const OF = { [ID(1)]:"owner", [ID(2)]:"head" }, wrote = [];
  const client = () => ({ auth:{ getUser:async t => ({ data:{ user:P[t] ? { id:t } : null } }), admin:{ updateUserById:async (id, x) => { wrote.push(["auth", id, x]); return {}; }, deleteUser:async id => { wrote.push(["del", id]); return {}; }, createUser:async () => ({ error:{ message:"stop" } }) } },
    rpc:async (f, a) => f === "acct_office" ? (officeErr ? { error:{ message:"x" } } : { data:OF[a.p_id] || null }) : { data:false },
    from:t => { const w = {}, q = { select:() => q, neq:() => q, eq:(k, v) => { w[k] = v; return q; }, insert:x => { wrote.push(["ins", t, x]); return q; }, update:x => { wrote.push(["upd", t, x]); return q; }, single:async () => ({ data:t === "profiles" ? P[w.id] || null : null }), maybeSingle:async () => ({ data:null }), then:r => r({ data:t === "depts" ? [{ code:"com_m" }] : null, error:null }) }; return q; } });
  let run; const js = M.stripTypeScriptTypes(src.replace(/^import .*$/gm, ""));
  new Function("createClient", "pwnedCount", "Deno", js)(client, async () => 0, { env:{ get:() => "x" }, serve:f => { run = f; } });
  return { wrote, call:async (who, body) => { const r = await run(new Request("http://x", { method:"POST", headers:{ Authorization:"Bearer " + ID(who) }, body:JSON.stringify(body) })); return { s:r.status, ...(await r.json()) }; } };
}
test("لا اسم دخول في الدالة", () => assert.doesNotMatch(src, /["'](yousef|fayez)["']/));
test("الاسم القديم بلا صفة في السجل لا يمنح شيئًا", async () => { const h = handler();
  assert.equal((await h.call(3, { action:"create", username:"newone", password:"a-long-password", role:"viewer" })).s, 403);
  assert.equal((await h.call(3, { action:"update", id:ID(4), role:"admin" })).s, 403); assert.equal((await h.call(3, { action:"update", id:ID(1), name:"غيره" })).s, 403); assert.deepEqual(h.wrote, []); });
test("المالك بأي اسم يعمل، ورئيس القسم في حدوده", async () => { const h = handler();
  assert.equal((await h.call(1, { action:"update", id:ID(4), role:"admin" })).ok, true); assert.equal((await h.call(1, { action:"create", username:"newone", password:"a-long-password", role:"viewer" })).error, "stop");
  assert.equal((await h.call(2, { action:"create", username:"newone", password:"a-long-password", role:"viewer" })).s, 403); assert.equal((await h.call(2, { action:"delete", id:ID(1) })).s, 403); assert.equal((await h.call(2, { action:"update", id:ID(4), name:"موظف" })).ok, true); });
test("اسم دخول صاحب الصفة ثابت، وغيره يتغيّر", async () => { const h = handler();
  for (const i of [1, 2]) assert.equal((await h.call(i, { action:"rename_self", username:"other1" })).s, 400);
  assert.equal((await h.call(1, { action:"update", id:ID(2), username:"other1" })).s, 400); assert.equal((await h.call(4, { action:"rename_self", username:"emp2" })).ok, true); });
test("تعذّر قراءة السجل يمنع ولا يمنح", async () => { const h = handler(true);
  assert.equal((await h.call(1, { action:"create", username:"newone", password:"a-long-password", role:"viewer" })).s, 403); assert.equal((await h.call(1, { action:"update", id:ID(4), name:"x" })).s, 403); assert.equal((await h.call(4, { action:"rename_self", username:"emp2" })).s, 400); assert.deepEqual(h.wrote, []); });

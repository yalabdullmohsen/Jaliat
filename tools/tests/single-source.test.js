// مصدر حقيقة واحد (أمر يوسف 22/12/2026): الواجهة تعتمد معرّف الخادم، ولا تنشر نسخًا بنفسها، وتعرض التعارض ولا تصلحه
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs");
const R = f => fs.readFileSync(f, "utf8"), M = f => R("src/modules/" + f);
test("تسمية الجالية ينشرها الخادم وحده", () => { const s = R("src/base/index.html"), i = s.indexOf("function commRenamed("), b = s.slice(i, i + 1200); assert.ok(i > 0); assert.doesNotMatch(b, /T\.(put|ref)\(/); });
test("حفظ القوائم دالة واحدة لا يلفها غيرها، ويرجع رد الخادم لمن ناداه (v754: ضاع الرد فتعطل حفظ نشاط بمسجد غير مسجل)", () => {
  for (const f of fs.readdirSync("src/modules").filter(x => x.endsWith(".js"))) assert.doesNotMatch(M(f), /(^|[^.\w])T\.ref = /, f);
  const s = R("src/base/index.html"), i = s.indexOf("async ref(r, list){"); assert.match(s.slice(i, i + 900), /ids = await this\.refSave\(r, list\);[\s\S]*return ids; \}/); });
test("كل جدول موثّق مرة واحدة، والوثيقة مطابقة للسجل", () => { const q = R("docs/migrations/2026-12-22_single_source.sql"), t = [...q.matchAll(/'\{([a-z0-9_,]+)\}'\)/g)].flatMap(m => m[1].split(","));
  assert.ok(t.length > 140); assert.equal(new Set(t).size, t.length); const d = R("docs/DATA_SOURCES.md"); for (const l of [...q.matchAll(/^  \('[a-z_]+', '([^']+)'/gm)]) assert.ok(d.includes("| " + l[1] + " |"), l[1]); });
test("كشف التعارض للعرض فقط", () => { const s = M("add191.js"), b = s.slice(s.indexOf("const SCF = {")); assert.match(b, /source_conflicts/); assert.doesNotMatch(b, /\.(update|insert|upsert|delete)\(|T\.(put|del|ref)/); assert.match(b, /esc\(r\.subject/); });
test("التسجيل المربوط بالمعرّف لا يلتبس بمسجد آخر يحمل الاسم نفسه", () => {
  const src = M("add9.js"), part = src.slice(src.indexOf("const srRecordingKey"), src.indexOf("function srProposal(fri"));
  const kh = { mosque:"الصحابة", comm:"جالية", pri:"خطيب", pid:"000000000001" }, S = { me:{ id:"u" }, khatibs:new Map([["a", kh], ["b", { ...kh }]]) };
  const C = { S, SR:{}, TODAY:"2026-12-31", jlSec:() => "com_m", nkey:x => String(x || ""), fsName:x => String(x || ""), $:() => null, document:{ addEventListener(){} } };
  const X = new Function(...Object.keys(C), part + "\nreturn { SR_REC, srAudioStatus };")(...Object.values(C));
  X.SR_REC.key = "u|com_m|2026-12-04";
  const rec = { dept:"com_m", fri:"2026-12-04", mosque:"الصحابة", khatib:"خطيب", comm:"اسم جالية قديم", path:"portal/x/y.m4a", secs:900, proof:{ uploaded:"2026-12-04", bytes:9, civil:"000000000001" } };
  X.SR_REC.data = [{ ...rec, kh_id:"b" }]; assert.equal(X.srAudioStatus("2026-12-04", "b", "pri")[0], "yes"); assert.equal(X.srAudioStatus("2026-12-04", "a", "pri")[0], "no");
  X.SR_REC.data = [{ ...rec, comm:"" }]; assert.equal(X.srAudioStatus("2026-12-04", "a", "pri")[0], "unknown"); });

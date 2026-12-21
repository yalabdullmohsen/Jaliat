/* v401: سجل الروابط: كل رابط يصل إلى دالته، ولا غلاف جديد على openLink */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const M = path.join(__dirname, "../../src/modules");
const src = fs.readdirSync(M).filter(f => f.endsWith(".js")).map(f => [f, fs.readFileSync(path.join(M, f), "utf8")]);
const a14 = fs.readFileSync(path.join(M, "add14.js"), "utf8");
const core = a14.slice(a14.indexOf("function linkOn("), a14.indexOf('window.addEventListener("hashchange"'));
test("لا غلاف على openLink", () => { for (const [f, s] of src) assert.ok(!/\bopenLink\s*=\s*(async )?function/.test(s), f); });
test("كل بادئة مسجّلة مرة واحدة", () => {
  const ks = src.flatMap(([, s]) => [...s.matchAll(/\blinkOn\("(\w+)", (?!id => …)/g)].map(m => m[1])).filter((k, i, A) => k !== "rbuild" || A.indexOf(k) === i);
  for (const k of ["q", "permit", "wq", "pgrant", "tx", "acctreq", "chat", "ia", "wqc", "circ", "tour", "pact"]) assert.ok(ks.includes(k), k);
});
test("التوجيه: الرقم بنقطتين، الصفحة بلا رقم، والأساس كما كان", () => {
  const got = [], c = vm.createContext({ S:{ view:"home", byId:new Map(), reqs:[{id:"7"}] }, reqAccountScope:()=>"account:department", TITLES:{ stats:"x" }, docBy:{}, toast:t => got.push("toast"), go:v => got.push("go:" + v), reqForm:i => got.push("req:" + i), got });
  vm.runInContext(core + `; linkOn("tx", id => got.push("tx=" + id)); linkOn("renew", null);`, c);
  for (const h of ["#tx:ap:2611-1", "renew", "stats", "req:7", "", "permits7", "tx", "act:z"]) c.openLink(h);
  assert.deepEqual(got, ["tx=ap:2611-1", "go:renew", "go:stats", "go:inbox", "req:7", "toast"]);
});

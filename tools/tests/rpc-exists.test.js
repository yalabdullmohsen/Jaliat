// v669: كل دالة خادم تستدعيها الواجهة أو البوابة أو الجسر مسجّلة في tools/rpc-names.txt (أسماء تأكد وجودها في القاعدة).
// السبب: شاشة «توزيع الأدوار» عاشت 190 نسخة تستدعي دوال لم تُنشأ قط. عند إضافة نداء جديد: طبّق ترحيله، تحقق من وجود الدالة، ثم أضف اسمها هنا.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "../.."), known = new Set(fs.readFileSync(path.join(R, "tools/rpc-names.txt"), "utf8").split(/\s+/).filter(Boolean));
test("كل نداء rpc له دالة موجودة في الخادم", () => {
  const F = [...fs.readdirSync(path.join(R, "src/modules")).filter(f => f.endsWith(".js")).map(f => "src/modules/" + f), "src/base/index.html", ...fs.readdirSync(R).filter(f => /^(portal(-.*)?\.(js|html)|sermon\.html|verify\.html)$/.test(f)), ...fs.readdirSync(path.join(R, "bridge")).filter(f => f.endsWith(".js")).map(f => "bridge/" + f)];
  const bad = []; for (const f of F) for (const m of fs.readFileSync(path.join(R, f), "utf8").matchAll(/\b(?:rpc|rpcList)\(\s*"([a-z_0-9]+)"\s*[,)]/g)) if (!known.has(m[1])) bad.push(f + ": " + m[1]);
  assert.deepEqual([...new Set(bad)], []);
});

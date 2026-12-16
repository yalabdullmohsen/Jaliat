// حارس البيانات الحساسة: يمنع الرقم المدني والهاتف وملف البيانات عند الحفظ وعند الدفع، ولو حُذفت في commit لاحق
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), { spawnSync } = require("node:child_process");
const ROOT = path.join(__dirname, "..", "..");
test("pre-commit وpre-push يوقفان البيانات الحساسة", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pii-")), env = { ...process.env, GIT_CONFIG_GLOBAL:"/dev/null", GIT_AUTHOR_NAME:"t", GIT_AUTHOR_EMAIL:"t@t", GIT_COMMITTER_NAME:"t", GIT_COMMITTER_EMAIL:"t@t" };
  for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[k];
  const g = (...a) => spawnSync("git", a, { cwd:d, env, encoding:"utf8" }), w = (f, t) => fs.writeFileSync(path.join(d, f), t);
  fs.mkdirSync(path.join(d, "tools")); for (const f of ["pii_scan.py", "pii_allow.txt"]) fs.copyFileSync(path.join(ROOT, "tools", f), path.join(d, "tools", f));
  fs.cpSync(path.join(ROOT, ".githooks"), path.join(d, ".githooks"), { recursive:true });
  const bare = path.join(d, "..", path.basename(d) + ".git"); spawnSync("git", ["init", "-q", "--bare", bare], { env });
  g("init", "-q", "-b", "main"); g("config", "core.hooksPath", ".githooks"); g("add", "-A"); assert.equal(g("commit", "-qm", "base").status, 0); assert.equal(g("push", "-q", bare, "main").status, 0);
  const cid = "2" + "90010" + "1" + "54321", tel = "9" + "8765432";   // وهمية تُركّب وقت التشغيل حتى لا تظهر في الملف
  for (const [f, t] of [["a.sql", `x '${cid}'`], ["b.md", `هاتف ${tel}`], ["c.md", `965${tel}`], ["d.xlsx", "x"]]) { w(f, t); g("add", f); assert.notEqual(g("commit", "-qm", "bad").status, 0, f); g("rm", "-q", "--cached", f); fs.unlinkSync(path.join(d, f)); }
  w("a.sql", `x '${cid}'`); g("add", "a.sql"); assert.equal(g("commit", "-qm", "skip", "--no-verify").status, 0); g("rm", "-q", "a.sql"); g("commit", "-qm", "removed");
  const r = g("push", "-q", bare, "main"); assert.notEqual(r.status, 0, "التاريخ المكشوف لا يُدفع ولو حُذف الملف بعده"); assert.ok(!(r.stdout + r.stderr).includes(cid), "لا يُطبع الرقم كاملًا");
  fs.rmSync(d, { recursive:true, force:true }); fs.rmSync(bare, { recursive:true, force:true });
});

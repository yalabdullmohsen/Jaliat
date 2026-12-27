// v642 (D-01): يقسّم app.js المنشور إلى أجزاء بحدود يحددها المحتوى، فلا يغيّر تعديلُ وحدةٍ إلا جزأها وما جاوره.
// الصفحة تشغّل app.js كما هو؛ الأجزاء يستعملها sw.js وحده ليركّب النسخة الجديدة من القديمة المخزنة + الأجزاء المتغيرة، ثم يتحقق من البصمة.
// node tools/app_parts.js          يكتب app-parts/        |   node tools/app_parts.js --check   يتحقق فقط
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const MIN = 32 * 1024, MAX = 160 * 1024, MASK = 15;   /* حدّ عند سطر من كل 16 تقريبًا بعد الحجم الأدنى */
const sha = (b, n) => crypto.createHash("sha256").update(b).digest("hex").slice(0, n);
function split(buf) {
  const out = []; let from = 0, line = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] !== 10) continue;
    const size = i + 1 - from, h = crypto.createHash("sha256").update(buf.subarray(line, i + 1)).digest(); line = i + 1;
    if (size >= MAX || (size >= MIN && (h[0] & MASK) === 0)) { out.push(buf.subarray(from, i + 1)); from = i + 1; }
  }
  if (from < buf.length) out.push(buf.subarray(from));
  return out;
}
const manifest = buf => ({ v: sha(buf, 10), parts: split(buf).map(p => [sha(p, 16), p.length]) });
/* index.json: قائمة app.js، ومعها more لقائمة app-more.js */
const index = (core, more) => ({ ...manifest(core), more: manifest(more) });
module.exports = { split, manifest, index, sha };
if (require.main === module) {
  const ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "app-parts"), bufs = ["app.js", "app-more.js"].map(f => fs.readFileSync(path.join(ROOT, f)));
  const files = new Map(bufs.flatMap(split).map(p => [sha(p, 16) + ".js", p])); files.set("index.json", Buffer.from(JSON.stringify(index(...bufs))));
  const SW = path.join(ROOT, "sw.js"), sw = fs.readFileSync(SW, "utf8"), sw2 = sw.replace(/const APP='[^']*'/, `const APP='${bufs.map(b => sha(b, 10)).join(".")}'`);
  const have = fs.existsSync(DIR) ? fs.readdirSync(DIR) : [];
  if (process.argv.includes("--check")) {
    const bad = [...files].filter(([n, b]) => !have.includes(n) || !fs.readFileSync(path.join(DIR, n)).equals(b)).map(x => x[0]).concat(have.filter(n => !files.has(n)), sw === sw2 ? [] : ["sw.js"]);
    if (bad.length) { console.error("app-parts لا يطابق app.js وapp-more.js: شغّل node tools/app_parts.js — " + bad.slice(0, 5).join("، ")); process.exit(1); }
  } else {
    if (sw !== sw2) fs.writeFileSync(SW, sw2);
    fs.mkdirSync(DIR, { recursive: true }); have.filter(n => !files.has(n)).forEach(n => fs.unlinkSync(path.join(DIR, n)));
    for (const [n, b] of files) if (!have.includes(n) || n === "index.json") fs.writeFileSync(path.join(DIR, n), b);
    console.log("app-parts:", files.size - 1, "جزءًا");
  }
}

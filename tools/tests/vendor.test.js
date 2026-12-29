/* v256: المكتبات الخمس مستضافة محليًا في vendor/<الاسم>@<الإصدار>/ من npm؛ لا cdnjs في المصدر، والبصمات في الكود = بصمات الملفات = MANIFEST.md */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "../.."), MOD = path.join(ROOT, "src/modules"), V = path.join(ROOT, "vendor");
const read = f => fs.readFileSync(path.join(MOD, f), "utf8");
const sri = f => "sha384-" + crypto.createHash("sha384").update(fs.readFileSync(path.join(V, f))).digest("base64");
const FILES = ["xlsx@0.18.5/xlsx.full.min.js", "jspdf@2.5.1/jspdf.umd.min.js", "mammoth@1.6.0/mammoth.browser.min.js", "pdfjs-dist@3.11.174/pdf.min.js", "pdfjs-dist@3.11.174/pdf.worker.min.js", "qrcode-generator@1.4.4/qrcode.js", "html2canvas-pro@1.5.8/html2canvas-pro.min.js", "xlsx-js-style@1.2.0/xlsx.bundle.js", "leaflet@1.9.4/leaflet.js", "leaflet@1.9.4/leaflet.css"];

test("كل ملف مكتبة موجود مع ترخيصه الأصلي، وبصمته في MANIFEST.md", () => {
  const man = fs.readFileSync(path.join(V, "MANIFEST.md"), "utf8");
  for (const f of FILES) {
    assert.ok(fs.statSync(path.join(V, f)).size > 10000, f);
    assert.ok(fs.existsSync(path.join(V, path.dirname(f), "LICENSE")), "بلا ترخيص: " + f);
    assert.ok(man.includes("`" + f + "` | `" + sri(f) + "`"), "بصمة MANIFEST لا تطابق: " + f);
  }
  assert.match(fs.readFileSync(path.join(V, "qrcode-generator@1.4.4/LICENSE"), "utf8"), /MIT license/);
  assert.match(fs.readFileSync(path.join(V, "xlsx@0.18.5/LICENSE"), "utf8"), /Apache License/);
  assert.match(fs.readFileSync(path.join(V, "mammoth@1.6.0/LICENSE"), "utf8"), /Redistribution and use/);
});

test("بصمات SRI_MAP للمكتبات المحلية تطابق الملفات (والعامل بلا integrity لكن مسجّل)", () => {
  const a11 = read("add11.js");
  const map = Object.fromEntries([...a11.matchAll(/"(vendor\/[^"]+)": "(sha384-[A-Za-z0-9+/]{64})"/g)].map(m => [m[1], m[2]]));
  for (const f of FILES.filter(f => !/worker|leaflet/.test(f))) assert.equal(map["vendor/" + f], sri(f), f);
  const cal = fs.readFileSync(path.join(ROOT, "brand/cal-core.js"), "utf8");
  for (const f of ["leaflet@1.9.4/leaflet.js", "leaflet@1.9.4/leaflet.css"]) assert.ok(cal.includes(`"vendor/${f}"; `) && cal.includes(`"${sri(f)}"`), "بصمة Leaflet: " + f);
  for (const i of ["marker-icon.png", "marker-icon-2x.png", "marker-shadow.png", "layers.png", "layers-2x.png"]) assert.ok(fs.existsSync(path.join(V, "leaflet@1.9.4/images", i)), "صورة Leaflet: " + i);
  assert.match(a11, /workerSrc = vendorUrl\("vendor\/pdfjs-dist@3\.11\.174\/pdf\.worker\.min\.js"\)/);
  assert.match(a11, /if \(\/\^vendor\\\/\/\.test\(src\)\) src = vendorUrl\(src\);/, "المسار يُحل مطلقًا قبل فحص التكرار وSRI");
});

test("لا تحميل من cdnjs في الواجهة، وكل مسار vendor في المصدر موجود فعلًا", () => {
  const src = [...fs.readdirSync(MOD).filter(f => f.endsWith(".js")).map(read), fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8"),
    ...fs.readdirSync(ROOT).filter(f => /^(portal.*|sermon|verify|auth|app|index)\.(js|html)$/.test(f)).map(f => fs.readFileSync(path.join(ROOT, f), "utf8")),
    ...fs.readdirSync(path.join(ROOT, "brand")).filter(f => /\.(js|css|html)$/.test(f)).map(f => fs.readFileSync(path.join(ROOT, "brand", f), "utf8"))].join("\n");
  assert.ok(!/https?:\/\/cdnjs\.cloudflare\.com/.test(src), "عاد تحميل من cdnjs");
  for (const m of new Set(src.match(/vendor\/[\w.-]+@[\d.]+\/[\w.-]+\.css/g) || [])) assert.ok(fs.existsSync(path.join(ROOT, m)), "مسار غير موجود: " + m);
  for (const m of new Set(src.match(/vendor\/[\w.-]+@[\d.]+\/[\w.-]+\.js/g))) assert.ok(fs.existsSync(path.join(ROOT, m)), "مسار غير موجود: " + m);
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "config/egress-allowlist.json"), "utf8"));
  assert.ok(!cfg.approved.some(a => a.host === "cdnjs.cloudflare.com"), "cdnjs ما زال في القائمة المعتمدة");
});

test("ملف التصريح وتصدير إكسل لا يحتاجان موقعًا خارجيًا (v815)", () => {
  const src = fs.readdirSync(MOD).filter(f => f.endsWith(".js")).map(read).join("\n");
  assert.ok(!/jsdelivr\.net\/npm\/(html2canvas|xlsx|jspdf)/.test(src));
});

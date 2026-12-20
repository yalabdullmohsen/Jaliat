// Post-build: minify the inline script and styles of index.html (smaller download, faster start).
// esbuild 0.28.2 (CI يثبّت النسخة نفسها في .github/workflows/check.yml)
const fs = require("fs");
// Honor the CI override, then standard local installs, then the legacy build image.
// Never silently skip minification when the dependency is unavailable.
function loadEsbuild() {
  const locations = [process.env.ESBUILD_PATH, "esbuild", "/opt/npm-tools/node_modules/esbuild"].filter(Boolean);
  for (const location of locations) {
    try { return require(location); }
    catch (error) { if (error.code !== "MODULE_NOT_FOUND" || error.message.indexOf(location) === -1) throw error; }
  }
  throw new Error("esbuild غير متاح. ثبّت إصدار المشروع أو حدّد ESBUILD_PATH قبل البناء.");
}
const esbuild = loadEsbuild();
const f = process.argv[2]; let h = fs.readFileSync(f, "utf8"); const before = h.length;
h = h.replace(/<style>([\s\S]*?)<\/style>/g, (m, css) => { try { return "<style>" + esbuild.transformSync(css, { loader:"css", minify:true, charset:"utf8" }).code + "</style>"; } catch (e) { return m; } });
h = h.replace(/<script>([\s\S]*?)<\/script>/g, (m, js) => { if (js.trim().length < 2000) return m; const r = esbuild.transformSync(js, { minify:true, target:"es2020", charset:"utf8", legalComments:"none" }); return "<script>" + r.code + "</script>"; });
/* PERF31-1 (طلب يوسف 2026-11-29): السكربت الكبير يخرج إلى app.js مؤجَّلًا (defer)، فتُرسم الصفحة قبل وصوله ويُخزَّن مستقلًا؛
   ?v=<hash> يغيّر عنوانه مع كل نشر فلا يُخدم قديم. supabase-js مؤجَّل أيضًا قبله، فترتيب التنفيذ نفسه (supabase ← app ← brand) قبل DOMContentLoaded. */
/* v322: سجل التحديثات يُحقن بعد التصغير (علامة ثابتة أثناءه) فلا يتغيّر app.js المصغّر بتغيّر تاريخ git */
const CL = process.argv[3] ? fs.readFileSync(process.argv[3], "utf8") : "[]";
if ((h.match(/"__JL_CHANGELOG__"/g) || []).length !== 1) throw new Error("علامة سجل التحديثات مفقودة أو مكررة بعد التصغير");
h = h.replace('"__JL_CHANGELOG__"', () => CL);
const big = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].filter(m => m[1].length > 100000);
if (big.length === 1) {
  const js = big[0][1], v = require("crypto").createHash("sha256").update(js).digest("hex").slice(0, 10);
  fs.writeFileSync(require("path").join(require("path").dirname(f), "app.js"), js);
  h = h.replace(big[0][0], () => `<script src="app.js?v=${v}" defer onerror="showStartupAssetError()"></script>`);
  /* يبدأ تنزيل app.js مع أول بايتات الصفحة بدل انتظار وصول وسمه في آخرها (جولة 400 مللي ثانية على 3G) */
  h = h.replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">/, m => `<link rel="preload" href="app.js?v=${v}" as="script">\n` + m);
  h = h.replace(/(<script src="\/vendor\/supabase-js@[^"]+"[^>]*?)>/, "$1 defer>");
}
fs.writeFileSync(f, h); console.log("min", before, "->", h.length);

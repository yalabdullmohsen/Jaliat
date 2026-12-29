// Post-build: minify the inline script and styles of index.html (smaller download, faster start).
// esbuild 0.28.2 (CI يثبّت النسخة نفسها في .github/workflows/check.yml)
const fs = require("fs"); const esbuild = require(process.env.ESBUILD_PATH || "/opt/npm-tools/node_modules/esbuild");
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
  /* D-01: النواة app.js والبقية app-more.js (src/split.js). NO_SPLIT=1 يبني ملفًا واحدًا لقياس التغطية فقط (tools/perf/cold.js) */
  const path = require("path"), dir = path.dirname(f), sha = b => require("crypto").createHash("sha256").update(b).digest("hex").slice(0, 10);
  const out = process.env.NO_SPLIT ? { core: big[0][1], more: "" } : require("./split.js").split(big[0][1], new Set(fs.readFileSync(path.join(__dirname, "cold.txt"), "utf8").split("\n").filter(Boolean)));
  const v = sha(out.core); fs.writeFileSync(path.join(dir, "app.js"), out.core); fs.writeFileSync(path.join(dir, "app-more.js"), out.more);
  h = h.replace(big[0][0], () => `<script src="app.js?v=${v}" data-more="app-more.js?v=${sha(out.more)}" defer data-need></script>`);
  /* يبدأ تنزيل app.js مع أول بايتات الصفحة بدل انتظار وصول وسمه في آخرها (جولة 400 مللي ثانية على 3G) */
  const at = '<link rel="preload" href="/brand/fonts/cairo-arabic.woff2"'; if (h.split(at).length !== 2) throw new Error("موضع التحميل المبكر لـapp.js مفقود (كان معلقًا على وسم حُذف فتعطل بصمت، v815)");
  h = h.replace(at, m => `<link rel="preload" href="app.js?v=${v}" as="script" fetchpriority="low">\n` + m);
  h = h.replace(/(<script src="\/vendor\/supabase-js@[^"]+"[^>]*?)>/, "$1 defer>");
}
fs.writeFileSync(f, h); console.log("min", before, "->", h.length);

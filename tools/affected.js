// تصنيف التعديل واختيار اختباراته (برنامج السرعة، 26/12/2026). node tools/affected.js [أساس المقارنة، الافتراضي origin/main] [--json]
//   بسيط: اختبار موجه للمكوّن المتأثر. متوسط: كل الاختبارات المرتبطة. جوهري: كل الاختبارات على خوادم متوازية ومراجعة مستقلة.
//   نص فقط: يُعدّ بسيطًا ولو كان في صفحة عامة، بشروط textOnly.
//   المستوى يُرفع يدويًا (LEVEL=جوهري) ولا يُخفض. والنواة الإلزامية في البوابة تعمل دائمًا مهما كان المستوى.
const { execFileSync } = require("node:child_process"), fs = require("node:fs"), path = require("node:path"), ROOT = path.join(__dirname, ".."), { all } = require("./e2e/pool.js");
const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { encoding:"utf8", maxBuffer:1 << 28 }), NAMES = ["بسيط", "متوسط", "جوهري"];
/* مولّد من البناء أو توثيق: لا يحمل تعديلًا بنفسه */
const GEN = /^(app(-more)?\.js|app-parts\/|index\.html|sw\.js|src\/(app|app-more)\.js|src\/index\.html|brand\/tokens\.css|manifest|docs\/(?!migrations\/)|CLAUDE\.md|README)/;
const MAJOR = /^(src\/base\/|src\/[^/]+\.(py|js)$|src\/modules\/(tokens|components)\.css|docs\/migrations\/|supabase\/|bridge\/|\.github\/|\.githooks\/|auth\.html|tools\/(rel|publish|ship|ci[-_]\w+|pii_scan|affected|csp)\.|tools\/e2e\/(pool|fake|seed))/;
const SQL = /^(docs\/migrations|supabase)\//;
/* مال وتصاريح وحسابات وصلاحيات: كتابتها جوهرية مهما صغر السطر */
const GRAVE = /reward_|REWARD|awards"|iban|khatib_bank|permit_|permits"\)\s*\.(insert|update|delete)|perm_|\bprofiles"\)\s*\.(insert|update)|subst_approve|set_user_dept|staff_portal_(set_pin|reset)|settings_(set|del)|approval_policy|signInWith|setSession|authFetch|rest\/v1|my_role\(|is_?[oO]wner|\bcan[A-Z]\w*\s*(=[^=]|\()|wq_docs_merge/, WRITE = /\.rpc\(|\.(insert|update|delete|upsert)\(|canWrite|canPermit/;
/* نص فقط (موافقة يوسف 28/12/2026): اختبار موجه بلا مراجعة مستقلة. قائمة سماح ضيقة: جملة عربية من 3 كلمات فأكثر في موضع عرض (بين وسمين، أو معامل _t وsay وerr وtoast وfield)،
   والشيفرة حولها مطابقة حرفًا بحرف في كل مقطع وحده فلا يمر نقل سطر، والأرقام كما هي. ما عداها (مقارنة، مفتاح، تعبير نمطي) منطق. ونص المال والتصاريح والصلاحيات يبقى على مستواه */
const SHOW = /((?:[\w"'\/]|br ?)>|\b(?:_t|say|err|toast|field)\(["'])((?:• ?)?[\u0600-\u06FF](?:[\u0600-\u06FF\s\d.:،؛؟…·•()«»]|<br>)*)(?=["'<])/g, SENS = /مكاف|تصريح|تصاريح|صلاحي|مبلغ|دينار|آيبان|موافق|اعتماد/;
/* نص في موضع عرض لكنه يُقارن أو يُستبدل أو قيمته قيمة خيار */
const CMP = /(?:[!=]==|includes\(|replace\(|\/)\s*(?:_t\()?["'`\/]?(?:<\w+>)*§|<option[^>]*>§/;
const nums = t => (String(t).match(/[\d٠-٩۰-۹]+|\{\d\}|<[^>]*>/g) || []).filter(x => x !== "<br>").sort().join();
function textOnly(files, diff){ const F = files.filter(f => (!GEN.test(f) || MAJOR.test(f)) && f !== "sw.js" && !/^tools\/(tests|e2e|sql-tests)\//.test(f)); if (!F.length || F.some(f => MAJOR.test(f) || !/^(portal(-[a-z]+)?\.(html|js)|portal-i18n\/\w+\.json|src\/modules\/\w+\.js)$/.test(f))) return false;
  const D = new Map(diff.split(/^diff --git /m).filter(Boolean).map(x => [(x.match(/^a\/(\S+) b\//) || [])[1], x])); let n = 0;
  for (const f of F) { const x = D.get(f); if (!x || /^(new|deleted) file|^rename |^old mode/m.test(x)) return false;
    for (const hunk of x.split(/^@@.*$/m).slice(1)) { const at = c => hunk.split("\n").filter(l => l[0] === c).map(l => l.slice(1));
      if (/\.json$/.test(f)) { for (const l of [...at("-"), ...at("+")]) { const m = l.match(/^\s*("(?:[^"\\]|\\.)*"): ("(?:[^"\\]|\\.)*"),?$/); if (!m || SENS.test(m[1]) || nums(m[1]) !== nums(m[2])) return false; } n++; continue; }
      const side = c => { const T = [], t = at(c).join("\n").replace(/\?v=\d+/g, "?v").replace(/'sha256-[^']+'/g, "#").replace(SHOW, (m, a, b) => b.split(/\s+/).filter(w => /[\u0600-\u06FF]/.test(w)).length >= 3 ? (T.push(b), a + "§") : m); return { t, T }; }, a = side("-"), b = side("+");
      if (a.t !== b.t || CMP.test(a.t) || a.T.some((m, k) => m !== b.T[k] && (SENS.test(m + b.T[k]) || nums(m) !== nums(b.T[k])))) return false; if (a.T.some((m, k) => m !== b.T[k])) n++; } }
  return n > 0; }
function classify(files, diff){ const why = [], swReal = /^[+-](?![+-]{2} )(?!.*jaliyat-v\d+)(?!const APP\s*=).*\S/m.test((diff.split(/^diff --git /m).find(x => /^a\/sw\.js /.test(x)) || "").split(/^@@/m).slice(1).join("\n").replace(/^.*@@.*$/gm, "")), src = files.filter(f => !GEN.test(f) && !/^tools\/(tests|e2e|sql-tests)\//.test(f) || MAJOR.test(f)); let lv = 0; const up = (n, t) => { if (n > lv) lv = n; if (n) why.push(t); };
  if (!swReal && textOnly(files, diff)) return { lv:0, why:["نص فقط"], src };
  for (const f of src) if (MAJOR.test(f)) up(2, "ملف أساس: " + f); if (swReal) up(2, "ملف التخزين المؤقت sw.js"); const ch = diff.split("\n").filter(l => /^[+-](?![+-]{2} )/.test(l)).join("\n");
  if (GRAVE.test(ch)) up(2, "يمس مالًا أو تصريحًا أو صلاحية: " + ch.match(GRAVE)[0]); if (WRITE.test(ch)) up(1, "يمس كتابة أو صلاحية عرض: " + ch.match(WRITE)[0]);
  if (src.filter(f => /^src\/modules\//.test(f)).length > 3) up(1, "أكثر من 3 وحدات"); if (src.some(f => /^(portal|sermon|verify|bawaba)/.test(f))) up(1, "صفحة عامة"); return { lv, why:[...new Set(why)].slice(0, 5), src }; }
/* الاختبار المرتبط: يذكر ما يعرّفه الملف المتغيّر أو يستعمله (دالة، سمة data، معرّف). والنادر بين الاختبارات أدل من الشائع */
const words = s => new Set([...s.matchAll(/\bfunction\s+([\w$]{4,})|\bconst\s+([\w$]{4,})\s*=|(data-[a-z][\w-]{2,})|\bid="([\w-]{4,})"|\bgo\("(\w+)"\)|\bv === "(\w+)"/g)].map(m => m.slice(1).find(Boolean)));
/* فحص الوظائف يذكر كل الشاشات فيطابق كل شيء، وزمنه 4 دقائق: للمتوسط والجوهري */
function related(src, files, max, wide = true){ const T = all().filter(t => wide || t !== "functional").map(t => [t, fs.readFileSync(path.join(__dirname, "e2e", t + ".e2e.js"), "utf8")]), score = new Map(), seen = new Set(), first = [], order = m => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]);
  for (const f of src) if (/\.(js|html)$/.test(f) && fs.existsSync(path.join(ROOT, f)) && !/^tools\//.test(f)) { const mine = new Map();
    for (const w of words(fs.readFileSync(path.join(ROOT, f), "utf8"))) { const re = new RegExp("(?<![\\w-])" + w.replace(/\$/g, "\\$") + "(?![\\w-])"), hit = T.filter(([, s]) => re.test(s)); if (hit.length && hit.length <= 12) hit.forEach(([t]) => { mine.set(t, (mine.get(t) || 0) + 1 / hit.length); if (!seen.has(w)) score.set(t, (score.get(t) || 0) + 1 / hit.length); }); seen.add(w); }
    /* أقرب اختبار لكل ملف يدخل دائمًا: السقف أسقط wq-place في v833 لأن ملفات أخرى أكبر من ملفه */
    if (wide) { const t = order(mine)[0]; if (t && mine.get(t) >= 1) first.push(t); } }
  const own = files.map(f => (f.match(/^tools\/e2e\/(.+)\.e2e\.js$/) || [])[1]).filter(t => t && all().includes(t)); if (src.some(f => /\.css$/.test(f))) own.push("fit", "unity"); if (src.some(f => /\.css$|^portal/.test(f))) own.push("a11y"); const must = new Set([...own, ...first]); return [...new Set([...must, ...order(score)])].slice(0, Math.max(max, must.size)); }
function plan(base = "origin/main"){ const mb = git("merge-base", base, "HEAD").trim(), files = [...new Set([...git("diff", "--name-only", mb).split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")].filter(Boolean))], hand = files.filter(f => !GEN.test(f) || MAJOR.test(f) || f === "sw.js");
  const of = L => L.length ? git("diff", "-U0", mb, "--", ...L, ":(exclude)tools") : "", up = NAMES.indexOf(process.env.LEVEL || ""),
    c = classify(files, of(hand.filter(f => !/^tools\//.test(f)))), lv = Math.max(c.lv, up),
    /* الترحيل ودالة الخادم يبقيان جوهريين (مراجعة مستقلة واختبار قاعدته)، لكن المتصفح يعمل على قاعدة وهمية لا تقرؤهما: اختباراته بحسب تعديل الواجهة وحده */
    ui = files.filter(f => !SQL.test(f)), u = classify(ui, of(hand.filter(f => !/^tools\//.test(f) && !SQL.test(f)))), ul = Math.max(u.lv, up); return { level:NAMES[lv], why:c.why, tests:ul === 2 ? all() : u.src.length || ui.some(f => /^tools\/e2e\//.test(f)) ? related(u.src, ui, ul ? 20 : 6, ul > 0) : [], files:hand }; }
/* الفحص القصير قبل الدفع (tools/preflight.sh): ما أفشل البوابة أخيرًا إن مسّ التعديل شاشات الموظف، وأقرب اختبارين، بلا الطويل */
const TIMES = JSON.parse(fs.readFileSync(path.join(__dirname, "e2e/times.json"), "utf8")), long = t => Object.entries(TIMES).filter(([k]) => k.split("@")[0] === t.split("@")[0] && (!t.includes("@") || k === t)).reduce((n, [, v]) => n + v, 0) > 60;
function direct(files, hot){ const ui = files.filter(f => !SQL.test(f)), src = ui.filter(f => (!GEN.test(f) || MAJOR.test(f)) && !/^tools\//.test(f)); if (!src.some(f => /^(src\/|portal|sermon|verify|auth|brand\/)/.test(f))) return [];
  const near = related(src, ui, 6, false).filter(t => !long(t)), out = src.some(f => /^src\//.test(f)) ? hot.filter(t => all().includes(t.split("@")[0])) : []; for (const t of near.slice(0, out.length ? 2 : 4)) if (!out.some(o => o.split("@")[0] === t)) out.push(t); return out; }
module.exports = { classify, textOnly, related, plan, direct, NAMES };
if (require.main === module) { const a = process.argv.slice(2), P = plan(a.find(x => !x.startsWith("--"))); if (a.includes("--matrix")) { const { expand, servers, CORE } = require("./e2e/pool.js"), L = P.tests.filter(t => !CORE.has(t)), k = servers(expand(L));   /* النواة لها وظائفها الإلزامية في check.yml فلا تُعاد هنا */ console.log(JSON.stringify({ tests:L.join(" "), shards:Array.from({ length:k }, (_, i) => `${i + 1}/${k}`) })); }
  else if (a.includes("--direct")) console.log(P.why.includes("نص فقط") ? "" : direct(P.files, fs.readFileSync(path.join(__dirname, "e2e/hot.txt"), "utf8").split("\n").filter(Boolean)).join(" "));
  else if (a.includes("--json")) console.log(JSON.stringify(P)); else console.log(`المستوى: ${P.level}${P.why.length ? " (" + P.why.join("؛ ") + ")" : ""}\nالاختبارات المرتبطة (${P.tests.length}): ${P.tests.join(" ") || "لا شيء"}`); }

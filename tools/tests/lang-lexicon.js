// v247: معجم صيغ المعدود المشترك بين الفحص الثابت (lang.test.js) ومسح الشاشات (tools/e2e/lang.e2e.js).
// المصدر الوحيد للقاموس: arNouns في src/modules/add241.js (لا قاموس ثانٍ هنا).
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "../..");
const SRC = fs.readFileSync(path.join(ROOT, "src/modules/add241.js"), "utf8");
const PURE = SRC.slice(SRC.indexOf("/* AR-COUNT-START */"), SRC.indexOf("/* AR-COUNT-END */"));
const C = {}; vm.createContext(C);
vm.runInContext(PURE + "\nthis.L = { arCount, arAgree, arNouns, arCountKind, arSpan, arAgo, arAgoDays, arIn, arNoun, arStatus, arTxt, AR_STATUS };", C);
const L = C.L;

/* كل صيغة معدود ← قائمة {noun, form}: s مفرد، acc مفرد منصوب منوّن، few جمع، dual مثنى */
const FORMS = new Map();
const add = (w, noun, form) => { if (!FORMS.has(w)) FORMS.set(w, []); FORMS.get(w).push({ noun, form }); };
for (const [k, N] of Object.entries(L.arNouns())) {
  const fem = /ة$/.test(N.s);
  add(N.s, k, "s"); add(N.few, k, "few");
  if (N.many) add(N.many, k, "acc"); else if (!fem) { add(N.s + "ًا", k, "acc"); add(N.s + "اً", k, "acc"); }
  for (const e of ["ان", "ين"]) add(N.two + e, k, "dual");
}
const WORDS = [...FORMS.keys()].sort((a, b) => b.length - a.length);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NOUN_RE = WORDS.map(esc).join("|");
const AR_LETTER = "\\u0621-\\u065F\\u0670-\\u06D3";
const toNum = s => Number(String(s).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،٬]/g, ""));

/* الصيغ المقبولة لكل فئة عدد */
function okForm(kind, form, noun){
  const fem = /ة$/.test(L.arNouns()[noun].s), custom = !!L.arNouns()[noun].many;
  if (kind === "few") return form === "few";
  if (kind === "many") return fem && !custom ? form === "s" : form === "acc";
  if (kind === "sing") return form === "s";
  if (kind === "zero") return form === "few";
  return false; /* 1 و2 يُكتبان بلا رقم: «يوم واحد»، «يومان» */
}
/* يعيد كل «عدد + معدود» بصيغة خاطئة في نص ظاهر */
const COUNT_RE = new RegExp(`(?<![\\dA-Za-z٠-٩.,،٬:/\\-+#٫_])([\\d٠-٩][\\d٠-٩,٬]*) (${NOUN_RE})(?![${AR_LETTER}])`, "g");
function badCounts(text){
  const out = [];
  for (const m of String(text).matchAll(COUNT_RE)) {
    const n = toNum(m[1]); if (!Number.isFinite(n)) continue;
    const kind = L.arCountKind(n);
    if (!FORMS.get(m[2]).some(x => okForm(kind, x.form, x.noun))) out.push(m[0]);
  }
  return out;
}
module.exports = { L, FORMS, WORDS, NOUN_RE, AR_LETTER, badCounts, ROOT };

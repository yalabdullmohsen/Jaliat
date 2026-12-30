/* add447 (23/12/2026، أمر يوسف): الكتاب مفهوم من أول نظرة.
   1) خلاصة النتيجة في رأس الكتاب: وافقوا على كم درس، وأي درس مستثنى وموعده وسببه والمطلوب (من قرار الخادم permit_auto لكل درس).
   2) جدول الكتاب يصل من وثيقة ملتصق الكلمات («الشيخالبرنامجالمسجد…»): يُفك هنا إلى صفوف للعرض فقط، والنص المحفوظ لا يُمس. ما لا يُقرأ بثقة يُعرض نصًا مفصول الكلمات. */
/*WT>*/
const WT = {
  HEAD:["اسم الشيخ", "اسم المحاضر", "المحاضرة / ورشة العمل", "موضوع الدرس / البرنامج", "البرنامج", "اسم المسجد", "المسجد", "المركز", "اسم المنطقة", "المنطقة والمحافظة", "المنطقة", "المحافظة", "اليوم والتاريخ", "اليوم والوقت", "اليوم", "التاريخ", "الوقت", "التوقيت", "الحضور المتوقع", "ملاحظات"],
  GOV:["العاصمة", "حولي", "الفروانية", "الأحمدي", "الاحمدي", "الجهراء", "مبارك الكبير"],
  DAY:/(?:السبت|ال[أا]حد|ال[إا]ثنين|الثلاثاء|ال[أا]ربعاء|الخميس|الجمعة|يومي[ًا]*)(?:\s*(?:و|،|-)?\s*(?:السبت|ال[أا]حد|ال[إا]ثنين|الثلاثاء|ال[أا]ربعاء|الخميس|الجمعة))*/,
  PROG:/(?:درس ديني|دروس دينية|محاضرة دينية|دورة علمية)(?:\s*(?:دائم|أسبوعي)(?: للجالية (?:الهندية الناطقة بالتاميلية|[\u0621-\u064A]+?ية))?)?|حلقة (?:قرآن|تحفيظ|تلاوة)|محاضرة|درس/,
  /* وصف البرنامج الملتصق بأول اسم المسجد: «القرآن الكريم للبنين، الجالية الهندية (تجديد)حمود…» */
  QUAL:/^\s*(?:القرآن الكريم\s*)?(?:لل(?:بنين|بنات|رجال|نساء)\s*)?(?:،\s*(?:الجاليات الناطقة بغير العربية|الجالية [\u0621-\u064A]+?ية)\s*)?(?:\((?:تجديد|جديد)\)\s*)?/,
  /* مناطق ترد في الكتب وليست في كشف المساجد */
  AREA:["الفنيطيس", "السرة", "المنصورية", "عبد الله السالم", "المباركية", "العارضية المخازن", "الجليب", "الدسمة", "الدعية", "القادسية", "النزهة", "اليرموك", "قرطبة", "الصليبيخات", "الدوحة", "الواحة", "النعيم", "النسيم", "تيماء", "القرين", "العدان", "صباح السالم", "المسايل", "بيان", "السالمية", "النقرة", "ميدان حولي", "الشهداء", "الزهراء", "السلام", "حطين", "هدية", "علي صباح السالم", "المهبولة", "أبو الحصانية", "جابر الأحمد", "الرابية", "الرحاب", "إشبيلية", "الضجيج", "الأندلس"],
  END:/\s*(?:وتفضلوا|وتقبلوا|شاكرين|والسلام عليكم|علم[اًا]+ ب|مع العلم|المرفقات|\(?\s*مرفق لكم)/,
  ws:s => String(s || "").replace(/\s+/g, " ").trim(),
  /* يعيد {pre, rows, post} أو null إن لم يُقرأ كل صف بثقة. loose: النص مفصول الكلمات عند التعذّر */
  parse(body, areas, mosques) { const s = String(body || ""), m = /م?\s*اسم (?:الشيخ|المحاضر)/.exec(s); if (!m) return null;
    let i = m.index + m[0].search(/اسم/), cols = []; for (;;) { const r = s.slice(i), sp = /^\s*/.exec(r)[0].length, h = WT.HEAD.find(x => r.startsWith(x, sp)); if (!h) break; cols.push(h); i += sp + h.length; }
    if (cols.length < 4 || !/^\s*1(?!\d)/.test(s.slice(i))) return null;
    const rest = s.slice(i), e = rest.search(WT.END), T = e < 0 ? rest : rest.slice(0, e), post = e < 0 ? "" : rest.slice(e).trim(), cut = []; let at = 0;
    for (let k = 1; k < 80; k++) { const re = new RegExp(`(^|[^\\d/:.\\-])(${k})(?![\\d/:.])\\s*(?!مساء|صباح|[مص](?![\\u0621-\\u064A]))(?=[\\u0621-\\u064A])`, "g"), R = T.slice(at); let x; do x = re.exec(R); while (x && /(?:من|إلى|الى|الساعة|ق|قطعة|شارع|ش)\s*\(?$/.test(R.slice(0, x.index + x[1].length))); if (!x || (k === 1 && T.slice(0, x.index).trim())) break; const p = at + x.index + x[1].length; cut.push([p, p + String(k).length]); at = p + String(k).length; }
    const inCols = w => cols.some(c => c.includes(w)), suf = (t, L) => L.filter(a => a && t.endsWith(a) && t.length > a.length).sort((a, b) => b.length - a.length)[0] || "";
    const rows = cut.map(([, b], k) => { let t = WT.ws(T.slice(b, cut[k + 1]?.[0])); const o = { n:k + 1, lect:"", prog:"", mosque:"", area:"", gov:"", day:"", time:"" }, d = WT.DAY.exec(t); if (!d || !d.index) return null;
      o.day = WT.ws(d[0]).replace(/([\u0621-\u064A])(?=ال(?:سبت|[أا]حد|[إا]ثنين|ثلاثاء|[أا]ربعاء|خميس|جمعة))/g, (z, c) => c === "و" ? z : z + " "); o.time = WT.ws(t.slice(d.index + d[0].length)).replace(/^[،)\-\s]+/, ""); t = WT.ws(t.slice(0, d.index)).replace(/\s*(?:كل\s*)?(?:يوم\s*)?(?:[أا]سبوعي[ًا]*\s*)?\($/, "");   /* «كل يوم أسبوعي (الأحد)» */
      if (inCols("المحافظة")) { o.gov = suf(t, WT.GOV); t = WT.ws(t.slice(0, t.length - o.gov.length)); }
      if (inCols("المنطقة")) { const q = (/\s*\(?\s*ق(?:طعة)?\s*\d+\s*\)?(?:\s*ش\s*\d+)?$/.exec(t) || [""])[0], u = t.slice(0, t.length - q.length), a = suf(u, [...(areas || []), ...WT.AREA]) || suf(u, WT.GOV); if (a) { o.area = WT.ws(a + " " + q); t = WT.ws(u.slice(0, u.length - a.length)); } }
      const g = WT.PROG.exec(t); if (inCols("البرنامج") && g && g.index > 2) { o.lect = WT.ws(t.slice(0, g.index)); o.prog = g[0]; o.mosque = WT.ws(t.slice(g.index + g[0].length)); const ql = WT.QUAL.exec(o.mosque)[0]; if (o.mosque.length - ql.length > 3) { o.prog = WT.ws(o.prog + " " + ql); o.mosque = o.mosque.slice(ql.length); } o.mosque = o.mosque.replace(/^(?=.*(?:لفئة|الجالي))(?!مسجد).*?مسجد\s+(?=\S)/, "");
        /* «درس ديني: عنوان الدرس» ملتصق باسم المسجد (28/12/2026: صدر تصريح باسم «: تعليم القرآن - جزء عمبلقيس…»): الاسم من سجل المساجد وحده، وإلا لا يُقرأ الجدول */
        if (/^[:：\-–]/.test(o.mosque)) { const r = o.mosque.replace(/^[:：\-–\s]+/, ""), m = suf(r, mosques || []); if (!m) return null; o.title = WT.ws(r.slice(0, r.length - m.length).replace(/مسجد\s*$/, "")); o.mosque = m; } }
      else { const q = t.search(/مسجد(?=\s)/), n = q > 2 ? t.slice(q) : suf(t, mosques || []); o.mosque = WT.ws(n); o.lect = WT.ws(t.slice(0, t.length - n.length)); }
      o.mosque = o.mosque.replace(/^مسجد\s+/, ""); o.time = o.time.replace(/([\u0621-\u064A])(?=بعد صلاة)/g, (z, c) => c === "و" ? z : z + "، ").replace(/(\d{4})\s*م?(?=من)/, "$1، "); o.prog = o.prog.replace(/(ديني|دينية|علمية)(?=دائم|أسبوعي)/, "$1 "); if (!o.mosque && !inCols("البرنامج")) { o.lect = t; o.glue = true; }
      if (/\sال$/.test(o.lect) && o.mosque) { o.lect = o.lect.slice(0, -3).trim(); o.mosque = "ال" + o.mosque; }   /* الاسم المسجل بلا «ال» لا يقسم الكلمة */
      if (!o.glue) o.lect = o.lect.replace(/([\u0621-\u064A]ن)(?=أ[\u0621-\u064A]{2,}\s)/g, "$1 / ");   /* «الرحمنأختر»: محاضران التصق اسماهما */ return o.lect.length > 3 && (o.mosque.length > 1 || o.glue) && o.time ? o : null; });
    return rows.length && rows.every(Boolean) ? { pre:s.slice(0, m.index).trim(), rows, post } : null; },
  loose(body) { return String(body || "").replace(/(م?\s*اسم (?:الشيخ|المحاضر|المسجد))([\s\S]*)/, (z, a, b) => { let n = 0, t = a.replace(/^م(?=\s*اسم)/, "\nم، ") + b; for (const h of WT.HEAD.slice(2)) t = t.replace(h, " " + h);
      return t.replace(new RegExp(WT.DAY.source, "g"), " $& ").replace(/(درس ديني|محاضرة دينية|دورة علمية|بعد صلاة|بعد الصلاة|وتفضلوا)/g, " $1 ").replace(/(^|[^\d/:.\-])(\d{1,2})\s*(?=[\u0621-\u064A]{3})/g, (y, c, d) => +d === n + 1 ? (n++, c + "\n" + d + ". ") : y).replace(/ {2,}/g, " "); }); },
  /* فقرات الكتاب: سطر جديد بعد التحية وقبل القرار والختام */
  paras(t) { return String(t || "").replace(/،،،\s*(?=\S)/g, "،،،\n").replace(/[.\s]+(?=ف?نحيطكم|ف?نفيدكم|مع العلم بعدم)|\s*(?=وتفضلوا)/g, "\n").replace(/ \./g, ".").split(/\n+/).map(WT.ws).filter(x => /[\u0621-\u064Aa-z]/i.test(x)); },
};
if (typeof module !== "undefined") module.exports = WT;
/*<WT*/

/* قرار الجهة لكل درس في هذا الكتاب: { all, ok, cut } أو null قبل وصول القرار */
function wqAns(w){ const p = wqParent(w) || w, all = (PAU.L || []).filter(x => x.letter_id === p.id || x.reply_id === w.id); if (!all.length) return null;
  const cut = pauCut(p).concat(pauCut(w)).filter((x, i, A) => A.findIndex(y => y.id === x.id) === i); return { all, cut, ok:all.filter(x => ["issued", "skipped"].includes(x.state)) }; }
/* الكتاب كله مستثنى: لا شيء يصدر منه */
const wqAllCut = w => { const A = wqAns(w); return !!A?.cut.length && A.cut.length === A.all.length; };
const ansTitle = A => A.ok.length ? (A.cut.length === 1 ? "تمت الموافقة باستثناء درس واحد" : "تمت الموافقة، والمستثنى " + arCount(A.cut.length, "درس")) : "لم تتم الموافقة على " + (A.cut.length === 1 ? "هذا الدرس" : "هذه الدروس");
/* سبب الاستثناء بكلام مفهوم: رفض الموعد غير رفض الدرس */
const pauWhy = x => { if (x.detail?.dec !== "time") return x.reason || ""; const m = /(لمخالفة[^،.]*)/.exec(x.reason || ""); return `الموعد فقط غير مقبول${m ? " " + m[1] : ""}، والدرس نفسه غير مرفوض`; };
/* موعد الدرس من جدول الكتاب نفسه، وإلا من النشاط المسجّل */
/* الجدول يُقرأ مرة لكل نص كتاب ما بقيت قائمة المساجد كما هي: كان يُعاد لكل كتاب في كل رسم (الرئيسية 1.4 ثانية). النتيجة للقراءة فقط */
const WTM = { src:null, len:0, areas:[], names:[], by:new Map() };
const wtSrc = () => { const L = S.mosques; if (WTM.src !== L || WTM.len !== L.length) { WTM.src = L; WTM.len = L.length; WTM.by.clear(); WTM.names = L.map(m => m.name).filter(n => String(n || "").length > 3);
    WTM.areas = [...new Set(L.map(m => String(m.area || "").replace(/\s*\(?ق\s*\d+\)?$/, "").trim()).filter(a => a.length > 1))]; } return WTM; };
const wtRead = w => { const M = wtSrc(), b = w?.body || ""; if (!M.by.has(b)) { if (M.by.size >= 3000) M.by.clear(); M.by.set(b, WT.parse(b, M.areas, M.names)); } return M.by.get(b); };
function pauWhen(x){ const w = wqById(x.letter_id) || wqById(x.reply_id), r = wtRead(w)?.rows.find(y => y.n === x.detail?.row); if (r) return `${r.day}، ${r.time}`; const e = S.byId.get(x.act_id); return e ? [(e.days || []).map(d => DAYS[d]).filter(Boolean).join(" و"), e.time].filter(Boolean).join("، ") : ""; }
const ansCut = x => { const d = x.detail || {}, R = [["الموعد", pauWhen(x)], ["المسجد", String(d.mosque || "").replace(/^مسجد\s+/, "")], ["السبب", pauWhy(x)], ["المطلوب", x.state === "excluded" ? d.todo : "أُبلغ المنسق"]].filter(r => r[1]);
  return `<div class="wt-cut"><b>${esc("المستثنى: " + (d.lect || "الدرس " + d.row))}</b><dl>${R.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></div>`; };
function wqAnsBox(w){ const A = wqAns(w); if (!A || !A.cut.length) return ""; const yes = A.ok.length;
  return `<section class="wt-ans${yes ? "" : " no"}" aria-label="خلاصة الرد"><b class="wt-at">${esc(ansTitle(A))}</b>${yes ? `<span class="s">${esc(`الموافق عليه ${arCount(yes, "درس")} من ${A.all.length}، وصدرت تصاريحها`)}</span>` : ""}${A.cut.map(ansCut).join("")}</section>`; }
/* نص الكتاب: فقرات، ثم جدول الدروس صفوفًا بحالة كل درس، ثم الختام */
function wqBody(w){ const T = wtRead(w), A = wqAns(w), ev = (A?.cut || []).map(x => WT.ws(x.detail?.ev).slice(0, 40)).filter(x => x.length > 15), P = t => WT.paras(t).map(p => `<p${ev.some(e => p.includes(e)) ? ` class="wt-ex"` : ""}>${esc(p)}</p>`).join("");
  if (!T) return `<div class="q-body wt">` + (/اسم (الشيخ|المحاضر|المسجد)/.test(w.body || "") ? WT.loose(w.body).split("\n").map(WT.ws).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("") : P(w.body) || "<p>لا يوجد نص</p>") + `</div>`;
  const mark447 = r => { const x = A?.all.find(y => y.detail?.row === r.n); return !x ? "" : A.cut.includes(x) ? `<span class="chip bad">مستثنى</span>` : A.ok.includes(x) ? `<span class="chip ok">موافق عليه</span>` : ""; };
  return `<div class="q-body wt">` + P(T.pre) + `<ol class="wt-l">` + T.rows.map(r => `<li class="wt-r"><i>${esc(String(r.n))}</i><div><div class="wt-h"><b>${esc(r.lect)}</b>` + mark447(r) + `</div>${r.mosque ? `<span>${esc(["مسجد " + r.mosque, r.area, r.gov && r.gov !== r.area ? "محافظة " + r.gov : ""].filter(Boolean).join("، "))}</span>` : r.area ? `<span>${esc(r.area)}</span>` : ""}<span>${esc([r.prog, r.day + "، " + r.time].filter(Boolean).join(" · "))}</span></div></li>`).join("") + `</ol>` + P(T.post) + `</div>`; }

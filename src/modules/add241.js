/* ================= v241: صياغة الأعداد مع المعدود (قاعدة مركزية واحدة) =================
   arCount(n, "يوم") بدل القالب الحرفي (الرقم ثم «يوم») في كل الواجهات:
     0 ← «0 أيام» (أو «لا أيام» بـ {zero:"لا"} أو نص مخصص بـ {zero:"..."})
     1 ← «يوم واحد»   2 ← «يومان» (أو «يومين» بـ {acc:1} بعد حرف جر أو ظرف أو مفعول)
     3..10 ← «3 أيام»   11..99 ← «11 يومًا»   100، 1000، 101 ← «100 يوم» (الحكم لآخر رقمين)
   الرقم يُعرض كما هو (نص أو عدد)، ويمكن تغليفه بـ {num: v => `<b>${v}</b>`}.
   خيارات: {tail:"قاعة"} كلمة مضاف إليها بعد المعدود («3 حجوزات قاعة»، «11 حجزَ قاعة»)،
           {adj:"مفتوح"} صفة بالمذكر المفرد تُطابَق تلقائيًا («3 طلبات مفتوحة»، «11 طلبًا مفتوحًا»).
   تُعرّف كـ function declaration: الحزمة سكربت واحد فترفع (hoisting) وتعمل في كل الوحدات قبلها.
   فحص ثابت يمنع العودة: tools/tests/ar-count.test.js */

/* AR-COUNT-START */
function arNouns(){
  if (arNouns.d) return arNouns.d;
  const E = (s, two, few, o) => Object.assign({ s, two, few }, o || {});
  return (arNouns.d = {
    "يوم": E("يوم", "يوم", "أيام"), "ساعة": E("ساعة", "ساعت", "ساعات"), "دقيقة": E("دقيقة", "دقيقت", "دقائق"),
    "أسبوع": E("أسبوع", "أسبوع", "أسابيع"), "شهر": E("شهر", "شهر", "أشهر"), "بند": E("بند", "بند", "بنود"),
    "نشاط": E("نشاط", "نشاط", "أنشطة"), "طلب": E("طلب", "طلب", "طلبات"), "مهمة": E("مهمة", "مهمت", "مهام"),
    "تصريح": E("تصريح", "تصريح", "تصاريح"), "كتاب": E("كتاب", "كتاب", "كتب"), "حجز": E("حجز", "حجز", "حجوزات"),
    "معاملة": E("معاملة", "معاملت", "معاملات"), "سجل": E("سجل", "سجل", "سجلات"),
    "خطيب": E("خطيب", "خطيب", "خطباء", { h:1 }), "منسق": E("منسق", "منسق", "منسقين", { h:1 }),
    "جالية": E("جالية", "جاليت", "جاليات"), "مسجد": E("مسجد", "مسجد", "مساجد"), "حالة": E("حالة", "حالت", "حالات"),
    "تنبيه": E("تنبيه", "تنبيه", "تنبيهات"), "مرفق": E("مرفق", "مرفق", "مرفقات"), "نتيجة": E("نتيجة", "نتيجت", "نتائج"),
    "شاشة": E("شاشة", "شاشت", "شاشات"), "صف": E("صف", "صف", "صفوف"),
    "نسخة": E("نسخة", "نسخت", "نسخ"), "قسم": E("قسم", "قسم", "أقسام"),
    /* v247: بقية المعدودات الظاهرة في الوحدات القديمة والقاعدة والبوابة */
    "ثانية": E("ثانية", "ثانيت", "ثوانٍ"), "سنة": E("سنة", "سنت", "سنوات"),
    "خطبة": E("خطبة", "خطبت", "خطب"), "موعد": E("موعد", "موعد", "مواعيد"), "جلسة": E("جلسة", "جلست", "جلسات"),
    "سؤال": E("سؤال", "سؤال", "أسئلة"), "تقرير": E("تقرير", "تقرير", "تقارير"), "رسالة": E("رسالة", "رسالت", "رسائل"),
    "ملاحظة": E("ملاحظة", "ملاحظت", "ملاحظات"), "موظف": E("موظف", "موظف", "موظفين", { h:1 }), "عنصر": E("عنصر", "عنصر", "عناصر"),
    "ملف": E("ملف", "ملف", "ملفات"), "درس": E("درس", "درس", "دروس"), "لغة": E("لغة", "لغت", "لغات"), "مرة": E("مرة", "مرت", "مرات"),
    "حدث": E("حدث", "حدث", "أحداث"), "مستخدم": E("مستخدم", "مستخدم", "مستخدمين", { h:1 }), "عملية": E("عملية", "عمليت", "عمليات"),
    "خطوة": E("خطوة", "خطوت", "خطوات"), "إشعار": E("إشعار", "إشعار", "إشعارات"), "زيارة": E("زيارة", "زيارت", "زيارات"),
    "محاضرة": E("محاضرة", "محاضرت", "محاضرات"), "قاعة": E("قاعة", "قاعت", "قاعات"), "موافقة": E("موافقة", "موافقت", "موافقات"),
    "رد": E("رد", "رد", "ردود", { many:"ردًّا" }), "أمر": E("أمر", "أمر", "أمور"), "وثيقة": E("وثيقة", "وثيقت", "وثائق"),
    "اعتذار": E("اعتذار", "اعتذار", "اعتذارات"), "شخص": E("شخص", "شخص", "أشخاص"), "مشارك": E("مشارك", "مشارك", "مشاركين", { h:1 }), "صفحة": E("صفحة", "صفحت", "صفحات"), "نائب": E("نائب", "نائب", "نواب", { h:1 }), "تسجيل": E("تسجيل", "تسجيل", "تسجيلات"), "تحديث": E("تحديث", "تحديث", "تحديثات")
  });
}
/* صيغ الصفة: m مفرد مذكر، f مفرد مؤنث (ولجمع غير العاقل)، mA منصوب منوّن، d/dA مثنى مذكر، fd/fdA مثنى مؤنث، hp جمع عاقل */
function arAdj(a){
  const X = { "جارٍ": { m:"جارٍ", f:"جارية", mA:"جاريًا", d:"جاريان", dA:"جاريين", fd:"جاريتان", fdA:"جاريتين", hp:"جارون", hpA:"جارين" },
              "آخر": { m:"آخر", f:"أخرى", mA:"آخر", d:"آخران", dA:"آخرين", fd:"أخريان", fdA:"أخريين", hp:"آخرون", hpA:"آخرين" } };
  return X[a] || { m:a, f:a + "ة", mA:a + "ًا", d:a + "ان", dA:a + "ين", fd:a + "تان", fdA:a + "تين", hp:a + "ون", hpA:a + "ين" };
}
function arAdjNeg(w){ const X = arAdj(w), R = {}; for (const k in X) R[k] = "غير " + X[k]; return R; }
/* فئة العدد: zero | one | two | few (3–10) | many (11–99) | sing (مئة وألف وما بعدهما بلا عشرات، والكسور) */
function arCountKind(v){
  if (!Number.isFinite(v)) return "sing";
  v = Math.abs(v);
  if (v !== Math.floor(v)) return "sing";
  if (v === 0) return "zero"; if (v === 1) return "one"; if (v === 2) return "two";
  const r = v % 100;
  if (v > 100 && r <= 2) return "sing";
  if (v === 100) return "sing";
  return r >= 3 && r <= 10 ? "few" : "many";
}
function arCount(n, w, o){
  o = o || {};
  const N = typeof w === "string" ? arNouns()[w] : w;
  if (!N) return `${n} ${w}`;
  /* صيغ مخصصة: {one, two, twoAcc?, few, many, f?} */
  const custom = typeof w !== "string";
  const s = custom ? String(N.s || N.one || "").replace(/ (واحد|واحدة)$/, "") : N.s;
  const fem = N.f != null ? !!N.f : /ة$/.test(s);
  const v = typeof n === "number" ? n : Number(String(n ?? "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،٬\s]/g, ""));
  const k = String(n ?? "").trim() === "" ? "sing" : arCountKind(v);
  const show = o.num ? o.num(n) : n;
  const tail = o.tail ? " " + o.tail : "";
  /* «غير X» صفة واحدة: تُطابَق X وحدها («غير مقروءة») */
  const A = o.adj ? String(o.adj).replace(/غير /g, "غير\u00a0").split(" ").filter(Boolean).map(w => /^غير\u00a0/.test(w) ? arAdjNeg(w.slice(4)) : arAdj(w)) : [];
  const adj = key => A.length ? " " + A.map(x => x[key]).join(" ") : "";
  const few = N.few, many = custom || N.many ? N.many : (fem ? s : s + "ًا");
  const pl = N.h ? (o.acc ? "hpA" : "hp") : "f";
  if (k === "zero") {
    if (o.zero === "لا") return `لا ${few}${tail}${adj(pl)}`;
    if (o.zero != null) return o.zero;
    return `${show} ${few}${tail}${adj(pl)}`;
  }
  if (k === "one") {
    if (tail || A.length) return `${s}${tail}${adj(fem ? "f" : "m")}`;
    return custom && N.one ? N.one : `${s} ${fem ? "واحدة" : "واحد"}`;
  }
  if (k === "two") {
    let t;
    if (custom) t = o.acc ? (N.twoAcc || N.two) : N.two;
    else t = N.two + (o.acc ? "ين" : "ان");
    if (tail) t = t.replace(/ن$/, "");
    return `${t}${tail}${adj(fem ? (o.acc ? "fdA" : "fd") : (o.acc ? "dA" : "d"))}`;
  }
  if (k === "few") return `${show} ${few}${tail}${adj(pl)}`;
  if (k === "many") return `${show} ${tail ? s : many}${tail}${adj(fem ? "f" : "mA")}`;
  return `${show} ${s}${tail}${adj(fem ? "f" : "m")}`;
}
/* صيغة المعدود وحدها بلا الرقم (للتخطيطات التي تعرض الرقم في عنصر مستقل): 1 نشاط، 2 نشاطان، 3 أنشطة، 11 نشاطًا، 100 نشاط */
function arNoun(n, w, o){
  const v = typeof n === "number" ? n : Number(n), k = arCountKind(v), N = arNouns()[w];
  if (!N) return w;
  if (k === "one") return N.s; if (k === "two") return arCount(2, w, o);
  return arCount(v, w, Object.assign({}, o, { num:() => "" })).replace(/^ /, "");
}
/* مطابقة فعل/خبر بعد المعدود: مفرد (1) ومثنى (2) وجمع (0 و3 فأكثر)، مثل «بند ينتظرك / بندان ينتظرانك / 3 بنود تنتظرك» */
function arAgree(n, one, two, pl){
  const k = arCountKind(typeof n === "number" ? n : Number(n));
  return k === "one" ? one : k === "two" ? two : pl;
}
/* ---------- v247: المدد النسبية (دالة واحدة لكل النظام بدل ago وpcDays وarDays وageTx المكررة) ----------
   arSpan("بعد", 3) ← «بعد 3 أيام»؛ arSpan("خلال", 30) ← «خلال 30 يومًا»؛ arSpan("منذ", 2, "ساعة") ← «منذ ساعتين»؛ الواحد بلا «واحد»: «منذ يوم».
   arAgo(وقت) ← «الآن» / «منذ دقيقة» / «منذ 3 دقائق» / «منذ 11 ساعة» / «منذ يومين» / «منذ 5 أشهر» / «منذ سنة».
   arAgoDays(n) ← «اليوم» / «منذ يومين»؛ arIn(n) ← «اليوم» / «بعد 3 أيام». الوحدة الافتراضية «يوم». */
function arSpan(pre, n, w, o){
  w = w || "يوم"; o = o || {};
  const v = typeof n === "number" ? n : Number(n), N = arNouns()[w];
  const body = v === 1 && N ? N.s : arCount(n, w, Object.assign({ acc:1 }, o));
  return pre ? `${pre} ${body}` : body;
}
function arAgo(t, o){
  o = o || {};
  const ms = t instanceof Date ? t.getTime() : typeof t === "number" ? t : Date.parse(t);
  if (!Number.isFinite(ms)) return o.none != null ? o.none : "";
  const pre = o.pre || "منذ", s = Math.max(0, ((o.now != null ? +o.now : Date.now()) - ms) / 1000);
  if (s < 60) return "الآن";
  if (s < 3600) return arSpan(pre, Math.round(s / 60) || 1, "دقيقة");
  if (s < 86400) return arSpan(pre, Math.min(23, Math.round(s / 3600)) || 1, "ساعة");
  const d = Math.floor(s / 86400);
  if (d < 30) return arSpan(pre, d, "يوم");
  if (d < 365) return arSpan(pre, Math.max(1, Math.round(d / 30)), "شهر");
  return arSpan(pre, Math.round(d / 365), "سنة");
}
function arAgoDays(n, pre){ n = Math.round(+n || 0); return n <= 0 ? "اليوم" : arSpan(pre || "منذ", n, "يوم"); }
function arIn(n, w){ n = typeof n === "number" ? n : Number(n); return n === 0 && (!w || w === "يوم") ? "اليوم" : arSpan("بعد", n, w); }
/* ---------- v247: معجم الحالات والكتابة الموحدة (عرض فقط؛ القيم المخزنة والمقارنة لا تتغير) ----------
   التنوين على الحرف السابق للألف («قريبًا» لا «قريبًا»)، والمنقوص بالتنوين («جارٍ»، «منتهٍ»، «سارٍ»)، و«ملغى». */
const AR_STATUS = { "ينتهي قريباً":"ينتهي قريبًا", "منتهي":"منتهٍ", "جاري":"جارٍ", "ساري":"سارٍ", "ملغي":"ملغى", "مؤجّل":"مؤجل", "معلق":"معلّق",
  "قيد الدراسة":"قيد المراجعة", "جاري الدراسة":"قيد المراجعة", "جارٍ الدراسة":"قيد المراجعة", "تحت المراجعة":"قيد المراجعة" };
function arTxt(s){ return String(s ?? "").replace(/([ء-ي])اً/g, "$1ًا"); }
function arStatus(v){ const s = String(v ?? ""); return AR_STATUS[s] || arTxt(s); }
/* AR-COUNT-END */

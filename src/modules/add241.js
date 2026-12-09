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
    "نسخة": E("نسخة", "نسخت", "نسخ"), "قسم": E("قسم", "قسم", "أقسام"), "موعد": E("موعد", "موعد", "مواعيد")
  });
}
/* صيغ الصفة: m مفرد مذكر، f مفرد مؤنث (ولجمع غير العاقل)، mA منصوب منوّن، d/dA مثنى مذكر، fd/fdA مثنى مؤنث، hp جمع عاقل */
function arAdj(a){
  const X = { "جارٍ": { m:"جارٍ", f:"جارية", mA:"جاريًا", d:"جاريان", dA:"جاريين", fd:"جاريتان", fdA:"جاريتين", hp:"جارون", hpA:"جارين" },
              "آخر": { m:"آخر", f:"أخرى", mA:"آخر", d:"آخران", dA:"آخرين", fd:"أخريان", fdA:"أخريين", hp:"آخرون", hpA:"آخرين" } };
  return X[a] || { m:a, f:a + "ة", mA:a + "ًا", d:a + "ان", dA:a + "ين", fd:a + "تان", fdA:a + "تين", hp:a + "ون", hpA:a + "ين" };
}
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
  const A = o.adj ? String(o.adj).split(" ").filter(Boolean).map(arAdj) : [];
  const adj = key => A.length ? " " + A.map(x => x[key]).join(" ") : "";
  const few = custom ? N.few : N.few, many = custom ? N.many : (fem ? s : s + "ًا");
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
/* مطابقة فعل/خبر بعد المعدود: مفرد (1) ومثنى (2) وجمع (0 و3 فأكثر)، مثل «بند ينتظرك / بندان ينتظرانك / 3 بنود تنتظرك» */
function arAgree(n, one, two, pl){
  const k = arCountKind(typeof n === "number" ? n : Number(n));
  return k === "one" ? one : k === "two" ? two : pl;
}
/* AR-COUNT-END */

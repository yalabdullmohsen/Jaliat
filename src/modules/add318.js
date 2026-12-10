/* ================= v318 (notif-smart): ذكاء تنبيهات الجرس — أولوية وتجميع ومنع ضجيج وتنبيهات وثيقة دقيقة =================
   طبقة أخيرة فوق alerts() (ملخص الآن في الجرس، ويقرؤها أيضًا «ملخص اليوم» في مركز الإشعارات). قاعدة عامة في المكوّن
   المشترك alerts() فتسري على كل شاشة تقرؤه، لا إصلاح شاشة واحدة. لا تحذف أي نوع تنبيه قائم:
   1) ترتّب التنبيهات بالأولوية الفعلية: عاجل ثم يحتاج إجراء ثم للعلم، والأدق/المتأخر أولًا داخل كل درجة.
   2) تدمج المتشابه بدل التكرار (مثل تنبيهي «موافقات تنتهي» المتطابقين من add11 وadd96) فيبقى الأغنى.
   3) تحترم تفضيلات الموظف (notif_prefs.off): التنبيه الذي أوقف الموظف نوعه لا يظهر له في الملخص (الافتراضي لا يكتم شيئًا).
   4) تضيف تنبيهات دقيقة من محرك فهم المراسلات (rxOf، قراءة فقط): كتاب صادر تجاوز مدة انتظار الرد، رد وصل يحتاج إجراءً،
      ورد يحتاج مراجعة للتأكد. بلا اعتماد أو رفض أو إلغاء تلقائي: التنبيه يَعرض ويقترح فقط، ويربط بصفحة وثيقة. */

/*ALX-PURE*/
const ALX_TIER = { bad:"urgent", warn:"action", gold:"action", t1:"action", t2:"action", t3:"action", ok:"info" };
const ALX_RANK = { urgent:0, action:1, info:2 };
/* تصنيف موحّد لكل تنبيه ملخص من بوابته ونصه، لدمج المتشابه ولربطه بمفتاح التفضيل */
function alxCat(a){
  const go = String(a && a.go || ""), t = String(a && a.t || "") + " " + String(a && a.s || "");
  if (/تجاوز مدة ?الانتظار|تجاوز مدة انتظار/.test(t)) return "wq_overdue";
  if (/رد وصل|يحتاج إجراءك/.test(t)) return "wq_reply_action";
  if (/يحتاج مراجعت|بحاجة لمراجعة/.test(t)) return "wq_review";
  if (/موافق/.test(t) && /تنتهي|ينتهي|الانتهاء/.test(t)) return "approval_expiring";
  if (/تصريح/.test(t) && /تنتهي|ينتهي|الانتهاء/.test(t)) return "permit_expiring";
  if (/بلا تصريح|بدون تصريح/.test(t)) return "permit_missing";
  if (/تعارض متكرر/.test(t)) return "conflict_repeat";
  if (/تعارض/.test(t)) return "conflict";
  if (go === "inbox") return "request_new";
  if (go === "tasks") return "tasks_mine";
  if (go === "questions") return "questions_mine";
  if (go === "rewards" || /خطبة|خطب/.test(t)) return "sermon_missing";
  if (go === "halls" && /مبدئي/.test(t)) return "booking_tent";
  if (go === "halls") return "booking_today";
  if (go === "weekly") return "acts_today";
  if (go === "copilot") return "bridge_update";
  return go ? "go:" + go : "t:" + t.replace(/\d+/g, "#").slice(0, 24);
}
/* درجة التنبيه: عاجل/يحتاج إجراء/للعلم. تجاوز مدة الانتظار عاجل دائمًا مهما كان لونه */
const alxTier = a => alxCat(a) === "wq_overdue" ? "urgent" : (ALX_TIER[a && a.k] || "action");
/* مفتاح تفضيل الموظف (notif_prefs.off) لكل تصنيف؛ غير المذكور لا يُكتم أبدًا */
const ALX_PREF = { request_new:"request_new", approval_expiring:"doc_expiring", permit_expiring:"doc_expiring", sermon_missing:"sermon_missing", booking_today:"booking_today", booking_tent:"booking_new" };
/* وزن التصنيف داخل نفس الدرجة: الأدق/الأعجل أولًا */
const ALX_W = { wq_overdue:100, conflict_repeat:92, conflict:90, permit_expiring:86, approval_expiring:84, wq_reply_action:82, request_new:80, tasks_mine:78, questions_mine:76, wq_review:70, permit_missing:66, booking_tent:60, sermon_missing:58, bridge_update:40, acts_today:20, booking_today:18 };
function alxWeight(a){ const c = alxCat(a), base = ALX_W[c] != null ? ALX_W[c] : 50; return base + (/متأخر|تجاوز|عاجل/.test(String(a && a.t || "")) ? 5 : 0); }
/* دمج المتشابه: نفس التصنيف يبقى واحدًا، ويُبقى الأغنى (الأعلى درجة ثم الأطول شرحًا وعنوانًا)، بترتيب الورود الأصلي */
function alxDedupe(L){ const by = new Map();
  (L || []).forEach((a, i) => { const c = alxCat(a), prev = by.get(c);
    if (!prev) return void by.set(c, { a, i });
    const ra = ALX_RANK[alxTier(a)], rp = ALX_RANK[alxTier(prev.a)];
    const richer = ((a.s || "").length + (a.t || "").length) > ((prev.a.s || "").length + (prev.a.t || "").length);
    if (ra < rp || (ra === rp && richer)) by.set(c, { a, i:prev.i }); });
  return [...by.values()].sort((x, y) => x.i - y.i).map(x => x.a); }
/* الفرز النهائي: كتم ما أوقفه الموظف، ثم دمج المتشابه، ثم الدرجة فالوزن فترتيب الورود (ثابت) */
function alxSort(L, off){ let A = Array.isArray(L) ? L.slice() : [];
  if (off && off.size) A = A.filter(a => { const p = ALX_PREF[alxCat(a)]; return !(p && off.has(p)); });
  A = alxDedupe(A);
  return A.map((a, i) => ({ a, i })).sort((x, y) => (ALX_RANK[alxTier(x.a)] - ALX_RANK[alxTier(y.a)]) || (alxWeight(y.a) - alxWeight(x.a)) || (x.i - y.i)).map(x => x.a); }
/* تنبيهات وثيقة الدقيقة من تحليلات جاهزة (قراءة فقط): كل عنصر { dir, status, overdue, review, registered } */
const ALX_ACTION_ST = ["approved_conditional", "approved_partial", "needs_completion", "needs_modification"];
function alxReply(analyses, opt){ opt = opt || {}; if (!opt.canWrite) return []; const ar = opt.ar || ((n, u) => n + " " + u);
  let overdue = 0, action = 0, review = 0;
  for (const a of (analyses || [])) { if (!a || a.dir !== "out") continue;
    if (a.status === "no_reply") { if (a.overdue) overdue++; continue; }
    if (a.registered) continue;                                   /* عولج: سُجّلت موافقته في النظام، لا تنبيه */
    if (ALX_ACTION_ST.includes(a.status)) action++;
    else if (a.review) review++; }
  const out = [];
  if (overdue) out.push({ k:"bad", t:`${ar(overdue, "كتاب", { adj:"صادر" })} في وثيقة`, s:"تجاوز مدة انتظار الرد؛ تابع الجهة أو أعد المخاطبة", go:"watheqa" });
  if (action) out.push({ k:"gold", t:`${ar(action, "رد", { adj:"وارد" })} يحتاج إجراءك في وثيقة`, s:"سجّل الموافقة بشرطها أو استبعد المستثنى أو جهّز المطلوب", go:"watheqa" });
  if (review) out.push({ k:"warn", t:`${ar(review, "رد")} يحتاج مراجعتك للتأكد`, s:"راجع الرد المحتمل في وثيقة قبل البناء عليه", go:"watheqa" });
  return out; }
/*ALX-PURE-END*/
if (typeof module !== "undefined") module.exports = { alxCat, alxTier, alxWeight, alxDedupe, alxSort, alxReply, ALX_TIER, ALX_RANK, ALX_W, ALX_ACTION_ST, ALX_PREF };

if (typeof window !== "undefined") {
  const alxOff = () => { try { return new Set((S.prefs && S.prefs.off) || []); } catch (e) { return new Set(); } };  /* تعذّر قراءة التفضيلات: لا كتم */
  /* تحليلات الكتب الصادرة من محرك فهم المراسلات (rxOf من add316، قراءة فقط) */
  function alxReplyLive(){
    if (!S.canWrite || typeof rxOf !== "function" || !Array.isArray(S.wq)) return [];
    const an = [];
    for (const w of S.wq) { if (!w || w.dir !== "out") continue;
      let R; try { R = rxOf(w); } catch (e) { continue; }   /* كتاب يتعذّر تحليله: يُتجاوز بلا أثر */
      if (!R) continue;
      an.push({ dir:"out", status:R.status, overdue:!!R.overdue, review:!!R.review, registered:!!(typeof docBy === "object" && docBy && docBy[w.no]) });
    }
    return alxReply(an, { canWrite:S.canWrite, ar:(n, u, o) => (typeof arCount === "function" ? arCount(n, u, o) : n + " " + u) });
  }
  const _alerts318 = alerts;
  alerts = function(){ const A = _alerts318.apply(this, arguments); let L = A;
    try { L = [...A, ...alxReplyLive()]; } catch (e) { L = A; }   /* تعذّر توليد تنبيهات وثيقة: تبقى التنبيهات الأساسية */
    try { return alxSort(L, alxOff()); } catch (e) { return L; }   /* تعذّر الفرز: ترجع القائمة كما هي */
  };
  Object.assign(window, { alxSort, alxDedupe, alxCat, alxTier });
}

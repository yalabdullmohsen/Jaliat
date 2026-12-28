/* ================= v315 (engine-v2، 10/12/2026): محرك فهم المراسلات =================
   دالة نقية rxAnalyze(كتاب صادر، سياق) تُرجع تحليلًا فقط: لا تكتب، لا تعتمد، لا ترفض، لا تلغي، لا تمس مكافأة أو تصريحًا أو حجزًا.
   المصادر: ملاحظات الإجراءات (بصاحبها: الجهة المختصة لا موظفنا)، نص الرد، مرفقه (att_text، قد يكون OCR)، الكتب المضمّنة (links)،
   كتب المتابعة والتعديل الصادرة منا لاحقًا (تذكر رقم الكتاب)، والتواريخ. القواعد كاملة في docs/ARCHITECTURE.md «محرك فهم المراسلات».
   الحالات: no_reply under_study approved_full approved_conditional approved_partial not_approved apology needs_completion
            needs_modification postponed referred cancelled reply_no_decision conflicting needs_review
   الثقة نوعية (مؤكد/مرجّح/ضعيف) بقواعد معلنة لا رقم. المشروط والجزئي لا يصيران كاملًا أبدًا.
   الاستهلاك في مسار الموافقات (wqState) تخفيف فقط عبر rxGuard: يحوّل «ok» إلى «بحاجة لمراجعة» ولا يضيف اعتمادًا. */
/*RX-PURE*/
const RX_STATUSES = ["no_reply", "under_study", "approved_full", "approved_conditional", "approved_partial", "not_approved", "apology", "needs_completion",
  "needs_modification", "postponed", "referred", "cancelled", "reply_no_decision", "conflicting", "needs_review"];
const RX_LBL = { no_reply:"لم يصل الرد", under_study:"قيد الدراسة", approved_full:"موافقة", approved_conditional:"موافقة مشروطة", approved_partial:"موافقة جزئية",
  not_approved:"عدم موافقة", apology:"اعتذار", needs_completion:"مطلوب استكمال", needs_modification:"مطلوب تعديل", postponed:"مؤجّل", referred:"أحيل لجهة أخرى",
  cancelled:"أُلغي", reply_no_decision:"رد بلا قرار", conflicting:"قرارات متعارضة", needs_review:"بحاجة لمراجعة" };
const RX_TONE = { approved_full:"ok", approved_conditional:"ok", approved_partial:"warn", not_approved:"bad", apology:"bad", cancelled:"bad", needs_completion:"warn",
  needs_modification:"warn", postponed:"warn", referred:"warn", reply_no_decision:"warn", conflicting:"warn", needs_review:"warn", under_study:"", no_reply:"" };
const RX_POS = ["approved_full", "approved_conditional", "approved_partial"], RX_NEG = ["not_approved", "apology"],
  RX_REQ = ["needs_completion", "needs_modification", "referred", "postponed"], RX_DEC = [...RX_POS, ...RX_NEG, ...RX_REQ, "cancelled"];
const RX_SRC = { actions:"ملاحظة في إجراءات كتابنا", reply_body:"نص كتاب الرد", reply_att:"مرفق كتاب الرد", linked:"كتاب مضمّن في الرد", followup:"كتاب متابعة/تعديل منا" };
const RX_CONF_RULES = {
  "مؤكد":"قرار صريح من الجهة المختصة في نص رد مرتبط ربطًا قويًا أو في ملاحظتها على كتابنا، بلا تعارض ولا غموض",
  "مرجّح":"القرار من مرفق (قد يكون مقروءًا آليًا) أو من كتاب متابعة أو من «لا يوجد تعارض» وحده أو من ربط متوسط؛ أو «لم يصل الرد» (الغياب لا يُثبت قطعًا)",
  "ضعيف":"تعارض، أو ربط بالتشابه وحده، أو رد بلا عبارة قرار، أو مصدر مرفوض الصلة" };
/* توحيد عربي مع خريطة مواضع إلى النص الأصلي (للاقتباس بحروفه) */
function rxNormMap(s){ s = String(s || ""); let o = "", m = [], sp = true;
  for (let i = 0; i < s.length; i++) { let c = s[i];
    if (/[ً-ٰٟـ​-‏‪-‮⁦-⁩]/.test(c)) continue;
    if (/\s/.test(c)) { if (!sp) { o += " "; m.push(i); sp = true; } continue; }
    const d = "٠١٢٣٤٥٦٧٨٩".indexOf(c); if (d >= 0) c = String(d);
    c = c.replace(/[إأآٱ]/, "ا").replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace(/[–—−]/, "-"); o += c; m.push(i); sp = false; }
  while (o.endsWith(" ")) { o = o.slice(0, -1); m.pop(); }
  return { t:o, m, raw:s }; }
const rxNorm = s => rxNormMap(s).t;
const rxIso = s => { const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(s || "")); return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}/.test(String(s || "")) ? String(s).slice(0, 10) : ""; };
const rxDigits = s => String(s || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
/* رقم كتاب وثيقة: YYMM-NNNN بأي ترتيب وبأي فاصل (شرطة، ـ، _، مسافة). YYMM يُتحقق منه (سنة 23-29 وشهر 01-12) فلا تُقرأ «2026-2027» رقمًا */
const RX_YYMM = /^2[3-9](?:0[1-9]|1[0-2])$/;
function rxKey(a, b){ if (b === undefined) { const p = rxDigits(a).match(/\d{4}/g); if (!p || p.length < 2) return ""; [a, b] = p; }
  const A = RX_YYMM.test(a), B = RX_YYMM.test(b); if (!A && !B) return ""; return A && !B ? `${a}-${b}` : !A && B ? `${b}-${a}` : [a, b].sort().join("-"); }
/* كل ذكر لرقم كتاب في نص خام: [{key, at, end}] */
function rxMentions(raw){ const t = rxDigits(raw), out = [], re = /(^|[^\d/])(\d{4})(?:\s*[-–—−ـ_/]+\s*|\s{1,2})(\d{4})(?![\d/])/g; let m;
  while ((m = re.exec(t))) { const k = rxKey(m[2], m[3]); if (k) out.push({ key:k, at:m.index + m[1].length, end:m.index + m[0].length }); re.lastIndex = m.index + m[0].length - 4; }
  return out; }
/* سياق الذكر: «كتابكم/الوارد إلينا/ردًا على» = رد عليه؛ «كتابنا/كتبنا/إلحاقًا» = كتاب المرسل نفسه؛ «كتاب إدارة …» = كتاب جهة ثالثة */
const RX_CUE_REPLY = /(?:كتابكم|كتاب ?كم|كتاب ادارتكم|كتاب اداره العلاقات|كتاب العلاقات|الكتاب الوارد|الوارد (?:الينا|الي)|ردا علي|ردا على|طلبكم|الطلب الوارد|بالاشاره الي كتاب|(?:الي|علي) الوثيقه رقم)/g;
const RX_CUE_OWN = /(?:كتابنا|كتبنا|الحاقا ب|ارقام|كتاب(?:نا)? السابق)/g;
const RX_CUE_THIRD = /(?:كتاب اداره (?!العلاقات)|كتاب (?:الفتوي|لجنه|جمعيه|ديوان|منسق))/g;
function rxCue(raw, at){ const w = rxNorm(String(raw).slice(Math.max(0, at - 90), at)); let best = ["", -1];
  for (const [k, re] of [["reply", RX_CUE_REPLY], ["own", RX_CUE_OWN], ["third", RX_CUE_THIRD]]) { re.lastIndex = 0; let m; while ((m = re.exec(w))) if (m.index >= best[1]) best = [k, m.index]; }
  return best[0] || "plain"; }

/* ---------- العبارات (على النص الموحّد) ---------- */
const RX_P = {
  noconf:/(?:لا ?يوجد|ولا ?يوجد|عدم وجود|لعدم وجود|بدون|دون|اذ لا يوجد) (?:اي )?تعارض/g,
  ok:/(?:لا ?مانع|لا نري (?:ما يمنع|مانع)|لا باس (?:ب|من|في)|لا اعتراض|لا ممانعه|(?:نفيدكم|نعلمكم|نحيطكم علما) بموافقتنا|نوافيكم بالموافقه|الاداره موافقه علي|ليس لدي\S*\s?(?:اي )?مانع|لا ?يوجد (?:لدينا |لديها )?مانع|لا يمنع|(?:نفيدكم|بفيدكم|نحيطكم (?:علما )?|نعلمكم|نود ابلاغكم انه) ?(?:ب)?(?:ال)?موافقه|تمت? الموافقه|نوافق علي|الموافقه علي طلبكم|موافق(?:ه)? مبدئي|ابلاغ المنسق بالموافقه|الرد علي الكتاب (?:من قبل )?بالموافقه|تم الحجز|(?:تاريخ الحجز|التاريخ|الموعد|القاعه|المسرح)(?:[^.،]{0,2}|[^.،]{0,37}(?:[^.،ر]|[^.،ي]ر|[^.،غ]ير)) متاح|نفيدكم بامكانيه)/,
  deny:/(?:(?:لا يسعنا|لا نستطيع|تعذر علينا) (?:ال)?موافق|بعدم (?:ال)?موافق|عدم (?:ال)?موافق|لا نوافق|لم (?:يتم|تتم) (?:ال)?موافق|نرفض|رفض الطلب|تقرر رفض|غير موافق|لا يمكن (?:ال)?(?:موافق|سماح))/,
  apology:/(?:نعتذر|تعتذر|ناسف|يتعذر|بتعذر|تعذر|لا يتحمل|لا يتسع|عدم امكان|لا يمكن (?:ال)?(?:اقام|تنفيذ|حجز)|لا يوجد رصيد|غير متاح|غير متوفر|لعدم جاهزيه)/,
  conflict:/(?:(?:محجوز|محجوزه|مشغول|مشغوله) (?:ل|ب|في )|يوجد تعارض|وجود تعارض|بسبب التعارض|لوجود (?:تعارض|مسابقه|نشاط|فعاليه|حجز|درس))/,
  except:/(?:باستثناء|مع استثناء|واستثناء|استثناء (?:مسجد|المسجد|الدرس|الدروس|يوم|درس)|فيما عدا|ما ?عدا|عدا (?:الدرس|الدروس|مسجد|المسجد|يوم|صلاه)|الا (?:مسجد|الدرس|الدروس)|يسمح [^.،]{0,25}فقط)/,
  cond:/(?:بشرط|شريطه|علي ان |علي الا |مع (?:ضروره|ضروروه|مراعاه)|مع الالتزام|والالتزام ب|بضروره الالتزام|بعد (?:التنسيق|تعديل)|بالتنسيق مع|وذلك بالتنسيق|يرجي الالتزام|يرجي التنبيه|موافق(?:ه)? مبدئي|يعتبر ملغيا اذا|تعديل (?:اسم )?(?:المسجد|مسجد |الموعد|المكان|التوقيت|الوقت|اليوم|التاريخ)|تغيير (?:المسجد|الموعد|المكان|التوقيت|الوقت|اليوم))/,
  proc:/(?:(?:برجاء|يرجي|نرجو) تعبئه|تعبئه (?:المرفقات|النموذج|الاستماره))/,
  more:/(?:استكمال|تزويدنا|بموافاتنا|موافاتنا ب|(?:يرجي|نرجو|برجاء) ارفاق|ارفاق (?:موافقه|المستندات|كشف|صوره)|المستندات المطلوبه|النواقص|استيفاء|تحتاج الي (?:نموذج|مستند|كتاب)|مستوفي التوقيعات|نموذج نقل|طلب معلومات|معلومات تفصيليه|(?:ارسال|ارفاق)[^.،]{0,25}ورقي)/,
  refer:/(?:(?:يرجي|نرجو|برجاء) اعاده مخاطبه|اعاده مخاطبه|ان يتم المخاطبات|عن طريق اداره|من اختصاص اداره|توجيه الكتاب (?:الي|ل)|احاله (?:الطلب|الكتاب|الموضوع|المعامله|المخاطبه) الي|تمت احالته|(?:اعاده )?تحويل (?:المخاطبه|الموضوع|المعامله|الكتاب|الطلب)[^.،]{0,40}(?:المختص|الاختصاص|للاختصاص|اداره|قسم|لجنه|جهه)|يوجه الي (?:اداره|قسم|لجنه))/,
  edit:/(?:(?:يرجي|نرجو|برجاء) تعديل|لا ?يوجد مسجد بهذا الاسم|(?:المسجد|مسجد [^ .،]+(?: [^ .،]+)?) غير موجود|الاسم غير صحيح|تصحيح (?:البيانات|الاسم)|خطا في الكتاب|يوجد خطا)/,
  postpone:/(?:تاجيل|يؤجل|ارجاء|الي وقت لاحق|حتي اشعار اخر|بعد افتتاح|سيتم[^.،]{0,20}بعد (?:افتتاح|انتهاء))/,
  cancel:/(?:الغاء (?:الموافقه|التصريح|الحجز|الدرس|الدروس|النشاط|الزياره|الرحله|الزيارة)|تم الغاء|تقرر الغاء|يعتبر (?:ملغيا|لاغيا)(?! اذا))/,
  study:/(?:قيد الدراسه|جاري الدراسه|تحت الدراسه|للدراسه|لدراسه الطلب|الاتصال (?:علي|ب)[^.]{0,60}للتنسيق|جاري التنسيق|^تم التسجيل$|تم ادخال (?:الدروس|البيانات)|^للافاده$|(?:التواصل|الاتصال) مع[^.،]{0,90}(?:الامام|المؤذن|امكانيه|بمدي امكانيه|المنظمه)|طلب شراء|تقرير (?:مدي )?الحاجه|الاطلاع علي اجراءات)/,
  fwd:/(?:(?:يرجي|نرجو|نامل) (?:من سيادتكم )?التكرم بالموافقه|للاطلاع والاعتماد|نرفع لكم)/,
  supersede:/(?:بدلا من|الغاء كتابنا|تعديل (?:علي )?(?:الموافقه|كتابنا)|اعاده النظر|يلغي ما سبق)/ };
const RX_ROUTE = /^(?:(?:يرجي|نرجو) )?(?:التوجيه الي|للتوجيه|للاطلاع|للتفضل بالاطلاع|لعمل اللازم|للاحاطه|للافاده|للعلم)\b/;
/* اقتباس قصير من النص الأصلي يبدأ عند الموضع المعطى في النص الموحّد وينتهي بنهاية الجملة */
function rxQuote(src, at, max){ if (at < 0 || at == null) return ""; const o0 = src.m[at] ?? 0;
  let s = src.raw.slice(o0, o0 + (max || 160)); const e = s.search(/[.؛\n|]|\s—\s|،\s*(?:وتفضلوا|و?مع خالص|شاكرين)/); if (e > 12) s = s.slice(0, e);
  s = s.replace(/\s+/g, " ").trim(); return s.length >= (max || 160) - 2 ? s.replace(/\s+\S*$/, "") + "…" : s; }
/* بداية الجملة التي فيها الموضع i (للاقتباس الكامل للجزئية) */
const rxSentStart = (t, i) => { for (let j = i - 1; j >= Math.max(0, i - 70); j--) if (/[.؛:]/.test(t[j]) || (t[j] === "،" && j < i - 25)) { i = j + 1; break; } else if (j === Math.max(0, i - 70)) i = j;
  while (t[i] === " ") i++; return i; };

/* ---------- استخراج البنود ---------- */
const RX_GRAB = (src, re, max) => { const out = [], g = new RegExp(re.source, "g"); let m; while ((m = g.exec(src.t)) && out.length < 6) { const q = rxQuote(src, m.index, max || 120).replace(/…$/, ""); if (q && !out.some(p => p.includes(q) || q.includes(p))) out.push(q); } return out; };
function rxItems(src){ const t = src.t, places = new Set(), acts = new Set();
  for (const m of t.matchAll(/(?:مسجد|مسرح|قاعه|صاله|القاعه|المسرح) (?!المذكور|المشار|بهذا|في |بنفس|الكبري ل)([^ .،:()0-9]{2,}(?: [^ .،:()0-9]{2,}){0,2})/g)) {
    const raw = rxQuote(src, m.index, 60).split(/[،.(]/)[0].replace(/\s+(?:في|يوجد|لا|ولا|غير|بعد|يسمح|يوم|منطقه|منطقة|بمنطقة|الواقع|التابع)\b.*$/, "").trim(); if (raw.split(" ").length >= 2) places.add(raw); }
  for (const [re, n] of [[/دروس|درس/, "دروس دينية"], [/محاضر/, "محاضرة"], [/حلق(?:ه|ات)/, "حلقة"], [/دور(?:ه|ات) /, "دورة"], [/ندوه/, "ندوة"], [/خطب(?:ه|ه الجمعه)/, "خطبة"], [/حجز/, "حجز قاعة/مسرح"]]) if (re.test(t)) acts.add(n);
  const dm = /لمده\s*\(?\s*(\d+|سته|سنه|ثلاثه|شهر|شهرين|اسبوع)\s*\)?\s*(اشهر|شهور|شهر|سنه|سنوات|ايام|يوم|اسابيع)?/.exec(t) || /(?:حتي|الي) (?:يوم )?(\d{1,2}\/\d{1,2}\/\d{4})/.exec(t);
  return { places:[...places].slice(0, 8), activities:[...acts], duration:dm ? rxQuote(src, dm.index, 40).replace(/[،,].*$/, "") : "" }; }

/* رفض موصوف بدرسه (مسجد، شيخ، يوم، توقيت) بجوار موافقة: استثناء لا رفض للكتاب. القرار لكل درس في الخادم (permit_read) */
const RX_PIN = /(?:عدم (?:ال)?موافق|لا نوافق|نعتذر عن)[^.؛\n]{0,70}(?:مسجد|الشيخ|يوم|توقيت|موعد|الدرس رقم)/;
/* حكم نص واحد (ملاحظة أو رد أو مرفق) مع ما يُستخرج منه */
function rxClassify(raw){ const src = rxNormMap(raw), t0 = src.t; const R = { status:null, quote:"", flags:[], conditions:[], exceptions:[], denied:[], required:[], reason:"", nos:[] };
  if (!t0) return R;
  const t = t0.replace(RX_P.noconf, s => "#".repeat(s.length)); RX_P.noconf.lastIndex = 0; const nc = RX_P.noconf.test(t0); RX_P.noconf.lastIndex = 0;
  const at = re => { const m = re.exec(t); return m ? m.index + (m[0][0] === " " ? 1 : 0) : -1; };
  const f = {}; for (const k of ["proc", "ok", "deny", "apology", "conflict", "except", "cond", "more", "refer", "edit", "postpone", "cancel", "study", "fwd", "supersede"]) f[k] = at(RX_P[k]);
  const has = k => f[k] >= 0; R.flags = Object.keys(f).filter(has); if (nc) R.flags.push("noconf");
  const q = (k, n) => rxQuote(src, f[k], n);
  const ok = has("ok") || nc, neg = has("deny") || has("apology");
  if (has("cond")) R.conditions = RX_GRAB({ ...src, t }, RX_P.cond, 140);
  if (has("except")) R.exceptions = RX_GRAB({ ...src, t }, RX_P.except, 140);
  if (has("conflict") && ok) R.denied = RX_GRAB({ ...src, t }, RX_P.conflict, 90).map(x => x);
  if (has("edit")) R.denied.push(...RX_GRAB({ ...src, t }, RX_P.edit, 90));
  if (has("more") || has("proc")) R.required = [...(has("more") ? RX_GRAB({ ...src, t }, RX_P.more, 160) : []), ...(has("proc") ? RX_GRAB({ ...src, t }, RX_P.proc, 120) : [])];
  const qp = () => rxQuote(src, rxSentStart(t, Math.min(...["ok", "except", "conflict", "edit"].map(k => f[k]).filter(x => x >= 0))), 200);
  if (has("cancel") && !has("cond")) { R.status = "cancelled"; R.quote = q("cancel"); R.reason = R.quote; }
  else if (neg && !ok) { R.status = has("deny") ? "not_approved" : "apology"; R.quote = q(has("deny") ? "deny" : "apology", 200); R.reason = R.quote; }
  else if (neg && ok) { const pin = RX_PIN.exec(t); if (pin && !R.exceptions.length) R.exceptions = [rxQuote(src, pin.index, 160)];
    if (has("except") || has("conflict") || pin) { R.status = "approved_partial"; R.quote = qp(); } else { R.status = "conflicting"; R.quote = q(has("deny") ? "deny" : "apology"); R.reason = "عبارة موافقة وعبارة رفض في النص نفسه"; } }
  else if (ok) { const exTiming = has("except") && /عدا [^.،]{0,45}(?:في وقت|بوقت|وقته|وقتها|موعده|موعدها)/.test(t0);
    if ((has("except") && !exTiming) || has("conflict") || has("edit")) { R.status = "approved_partial"; R.quote = qp(); }
    else if (has("cond") || has("more") || has("proc") || exTiming) { R.status = "approved_conditional"; R.quote = q(has("ok") ? "ok" : has("cond") ? "cond" : "proc", 200); }
    else { R.status = "approved_full"; R.quote = has("ok") ? q("ok", 160) : rxQuote(src, t0.search(/تعارض/) - 12 > 0 ? t0.search(/تعارض/) - 12 : 0, 120); R.weak = !has("ok"); } }
  else if (has("conflict")) { R.status = "not_approved"; R.quote = q("conflict"); R.reason = R.quote; }
  else if (has("more")) { R.status = "needs_completion"; R.quote = q("more", 200); }
  else if (has("refer")) { R.status = "referred"; R.quote = q("refer", 200); R.reason = R.quote; }
  else if (has("edit")) { R.status = "needs_modification"; R.quote = q("edit"); R.reason = R.quote; }
  else if (has("postpone")) { R.status = "postponed"; R.quote = q("postpone"); }
  else if (has("study")) { R.status = "under_study"; R.quote = q("study"); }
  else if (has("fwd")) { R.status = "forward"; R.quote = q("fwd"); }
  if (R.status && (RX_POS.includes(R.status) || R.status === "conflicting")) Object.assign(R, rxItems(src));
  if (R.status === "approved_partial" && !R.exceptions.length && !R.denied.length) R.exceptions = [R.quote];
  R.nos = rxMentions(raw).map(x => x.key);
  return R; }

/* ---------- الإجراءات: صفوف «الحالة، من، إلى، التأشيرة، التاريخ، الملاحظة» ---------- */
const RX_TS = /\d{4}\/\d{2}\/\d{2}\s+\d{1,2}:\d{2}/g;
const RX_ROW = /\s(?:—|\||قيد المعالجة|قيد المعالجه|جديد|مكتمل|محفوظ|منجز|مغلق|إلغاء تأكيد|الغاء تاكيد|إلغاء)(?=\s|$)/;
const RX_HEAD_STRIP = /^(?:\s|\||—|الحالةمنإلىالتأشيرةالتاريخملاحظات المستندالقراءة|قيد المعالجة|قيد المعالجه|جديد|مكتمل|محفوظ|منجز|مغلق|#\d+)+/;
function rxRows(a){ const t = String(a || "").replace(/\s+/g, " "), ix = []; let m; RX_TS.lastIndex = 0;
  while ((m = RX_TS.exec(t))) ix.push([m.index, m.index + m[0].length, m[0]]);
  if (!ix.length) return t.trim() && !/^(?:—|\s|\||إلغاء تأكيد)*$/.test(t) ? [{ i:0, head:"", state:"", at:"", note:t.trim() }] : [];
  const rows = []; let head = t.slice(0, ix[0][0]);
  for (let i = 0; i < ix.length; i++) { let seg = " " + t.slice(ix[i][1], i + 1 < ix.length ? ix[i + 1][0] : t.length) + " ";
    const k = seg.search(RX_ROW), note = (k >= 0 ? seg.slice(0, k) : seg).replace(/^\s*[—|-]?\s*/, "").trim();
    const st = (/(مكتمل|قيد المعالجة|جديد|محفوظ|منجز)/.exec(head) || [])[1] || "";
    rows.push({ i, head:head.replace(RX_HEAD_STRIP, "").trim(), state:st, at:ix[i][2].replace(/\//g, "-").replace(/\s+/, " "), note:/^(?:—|-)?$/.test(note) ? "" : note });
    head = k >= 0 ? seg.slice(k) : ""; }
  return rows; }
/* أول اسمين من رأس الصف = صاحب الملاحظة (المُرسِل) */
const rxAuthor = head => rxNorm(head).split(" ").filter(w => !/^#?\d+$/.test(w)).slice(0, 2).join(" ");
/* ملاحظاتنا نحن على كتابنا (بيانات المنسق والهاتف والمتابعة) ليست قرارًا */
const RX_OWN_NOTE = /^(?:المنسق|منسق|للتنسيق|لتنسيق|الشيخ|المحاضر|موجه|متابعه للكتب|جمعيه|لجنه)|\b\d{8}\b/;

/* ---------- الفهرس ---------- */
function rxIndex(all){ const byId = new Map(), byKey = new Map(), byParent = new Map(), outs = [];
  const add = (k, v) => { if (!byKey.has(k)) byKey.set(k, []); const L = byKey.get(k); if (!L.some(y => y.x === v.x && y.where === v.where)) L.push(v); };
  for (const x of all || []) { byId.set(String(x.id), x); if (x.dir === "out") outs.push(x);
    if (x.parent) { const p = String(x.parent); if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(x); }
    const own = rxKey(x.no);
    for (const r of x.refs || []) { const k = rxKey(r); if (k && k !== own) add(k, { x, where:"refs" }); }
    for (const [fld, where] of [["subj", "subj"], ["body", "body"], ["att_text", "att"]]) { const raw = fld === "body" && x.body0 !== undefined ? x.body0 : x[fld];
      for (const mm of rxMentions(raw)) if (mm.key !== own) add(mm.key, { x, where, cue:rxCue(raw, mm.at) }); } }
  return { byId, byKey, byParent, outs }; }

/* ---------- الربط ---------- */
const RX_HOW = { human:"قرار موظف", thread:"تسلسل وثيقة", sub:"رقم فرعي من رقم كتابنا", refs:"رقم كتابنا في مراجع الرد", body_reply:"«ردًا على كتابكم رقم…» في نص الرد",
  body_third:"رقم كتابنا ضمن كتاب جهة ثالثة", body_plain:"رقم كتابنا مذكور في النص بلا صيغة رد", att:"رقم كتابنا في مرفق الرد", match:"تشابه فقط (اقتراح)",
  followup:"كتاب متابعة/تعديل منا يذكر رقمه", own_mention:"ذكر عابر لرقمنا ضمن كتب المرسل" };
const RX_GOV = ["حولي", "الاحمدي", "الفروانيه", "العاصمه", "الجهراء", "مبارك الكبير"];
const rxGov = s => { const t = rxNorm(s); return RX_GOV.filter(g => t.includes("محافظه " + g) || t.includes("مساجد " + g)); };
const rxDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
function rxLinks(o, ix){ const k = rxKey(o.no), od = rxIso(o.doc_date), seen = new Map(), why = [];
  const put = (x, how, strength, note) => { if (String(x.id) === String(o.id)) return; const p = seen.get(x.id), rank = { strong:3, medium:2, weak:1, none:0 };
    if (!p || rank[strength] > rank[p.strength]) seen.set(x.id, { x, how, strength, note:note || "" }); };
  for (const x of ix.byParent.get(String(o.id)) || []) { const by = x.parent_by === "wqx_thread" ? "thread" : x.parent_by, sure = ["human", "thread"].includes(by); put(x, sure ? by : "match", sure ? "strong" : "weak"); }
  if (k) { for (const x of ix.byId.values()) if (o.no && String(x.no || "").startsWith(String(o.no) + "-")) put(x, "sub", "strong");
    for (const { x, where, cue } of ix.byKey.get(k) || []) {
      if (x.dir === "out") { if (where !== "att") put(x, "followup", "strong"); continue; }
      if (where === "refs") put(x, "refs", "strong");
      else if (where === "body" || where === "subj") put(x, cue === "reply" ? "body_reply" : cue === "own" ? "own_mention" : cue === "third" ? "body_third" : "body_plain", cue === "reply" ? "strong" : cue === "own" ? "none" : "medium");
      else if (where === "att") put(x, "att", cue === "reply" ? "strong" : "medium"); } }
  const out = [];
  for (const L of seen.values()) { const xd = rxIso(L.x.doc_date);
    if (L.strength === "none") { why.push(`الكتاب ${L.x.no || L.x.id} يذكر رقمنا ضمن كتبه هو، فليس ردًا عليه`); continue; }
    if (xd && od && xd < od && !["human", "thread", "sub"].includes(L.how)) { why.push(`الكتاب ${L.x.no || L.x.id} أقدم من كتابنا فلا يكون ردًا عليه`); continue; }
    if (xd && od && rxDays(od, xd) > 365 && L.strength === "strong" && !["human", "thread"].includes(L.how)) { L.strength = "medium"; L.note = "بعد أكثر من سنة من كتابنا"; }
    if (L.x.dir !== "out") { const g1 = rxGov(o.to_whom || o.subj), g2 = rxGov(`${L.x.subj || ""} ${String(L.x.body0 ?? L.x.body ?? "").slice(0, 400)}`);
      if (g1.length && g2.length && !g2.some(g => g1.includes(g)) && L.strength !== "weak" && !["human", "thread"].includes(L.how)) { L.strength = L.strength === "strong" ? "medium" : "weak"; L.note = `جهة الرد (${g2[0]}) غير الجهة المخاطَبة (${g1[0]})`; } }
    out.push({ id:String(L.x.id), no:L.x.no || "", date:L.x.doc_date || "", how:L.how, strength:L.strength, role:L.x.dir === "out" ? (/تعديل/.test(L.x.subj || "") ? "amendment" : "followup") : "reply", why:RX_HOW[L.how] + (L.note ? ` (${L.note})` : ""), x:L.x }); }
  out.sort((a, b) => (rxIso(a.date) + a.no).localeCompare(rxIso(b.date) + b.no));
  return { links:out, why }; }

/* ---------- التحليل ---------- */
function rxAnalyze(o, ctx){ ctx = ctx || {}; const ix = ctx.ix || rxIndex(ctx.all || [o]), today = ctx.today || "", sla = ctx.sla || 14;
  const own = new Set((ctx.ownNames || []).map(n => rxNorm(n).split(" ").slice(0, 2).join(" ")).filter(Boolean));
  const ev = [], ambiguity = [], conflicts = [];
  const myKeys = new Set([rxKey(o.no)].filter(Boolean));
  const { links, why } = rxLinks(o, ix); ambiguity.push(...why);
  for (const L of links) if (L.role !== "reply") myKeys.add(rxKey(L.no));
  /* 1) ملاحظات الإجراءات على كتاب (كتابنا أو كتاب متابعة منا) */
  const fromActions = (doc, source, linkW) => { const rows = rxRows(doc.actions); if (!rows.length) return;
    const start = /^\s*(?:الحالةمنإلى|جديد\s)/.test(String(doc.actions)), creator = start ? rxAuthor(rows[0].head) : ""; const prev = [];
    rows.forEach((r, i) => { if (!r.note) return; const n = rxNorm(r.note);
      const c = rxClassify(r.note);
      /* صف الإنشاء وملاحظات المنسق/المتابعة: تُهمَل ما لم تحمل حكمًا مصنّفًا */
      if ((i === 0 && start) || RX_OWN_NOTE.test(n)) { if (!c.status) return; }
      if (i === 0 && start && c.status) ambiguity.push("عبارة قرار في أول صف من الإجراءات (صف الإنشاء، قد يكون من جهتنا)");
      const au = rxAuthor(r.head), mine = own.has(au) || (creator && au === creator);
      /* ملاحظة موافقة من جهتنا (منشئ الكتاب أو موظفونا) ليست قرار الجهة المختصة: لا تُعتمد موافقةً.
         أما الملاحظات غير الموافقة (رفض/اعتذار/إلغاء/استكمال/تعديل/إحالة/تأجيل/دراسة) فهي إجراء القسم نفسه على الكتاب ويُحتسب. */
      if (mine && (!c.status || RX_POS.includes(c.status))) { ev.push({ status:null, internal:true, internalDec:RX_DEC.includes(c.status) ? c.status : null, quote:r.note.slice(0, 120), source, doc_id:String(doc.id), doc_no:doc.no || "", date:r.at, why:"ملاحظة من جهتنا (ليست قرار الجهة المختصة)" }); return; }
      if (RX_ROUTE.test(n) && !c.status) return;
      if (!c.status) return;
      const other = c.nos.filter(k => !myKeys.has(k)); if (other.length && !c.nos.some(k => myKeys.has(k))) { ambiguity.push(`ملاحظة تشير إلى كتاب آخر (${other[0]}) فلم تُحتسب`); return; }
      const copy = prev.find(p => p.n === n || (n.length > 20 && p.n.includes(n)) || (p.n.length > 20 && n.includes(p.n)));
      prev.push({ n }); if (copy) { const e = ev.find(e => e.n === copy.n); if (e) e.copies = (e.copies || 0) + 1; return; }
      ev.push({ ...c, n, source, doc_id:String(doc.id), doc_no:doc.no || "", doc_date:doc.doc_date || "", date:r.at, state:r.state, link:linkW, strength:linkW === "strong" && !(i === 0 && start) ? (c.weak ? "مرجّح" : "مؤكد") : "مرجّح" }); }); };
  if (o.dir === "in") {
    /* 1ب) الكتاب الوارد علينا هو نفسه الرد/القرار: صنّف نصه ثم مرفقه (لا إجراءاته، فهي مسار الجهة المرسِلة) */
    const sb = o.body0 !== undefined ? o.body0 : o.body, cs = rxClassify(sb);
    if (cs.status) ev.push({ ...cs, source:"reply_body", doc_id:String(o.id), doc_no:o.no || "", doc_date:o.doc_date || "", date:rxIso(o.doc_date), link:"strong", strength:cs.weak ? "مرجّح" : "مؤكد", self:true });
    else { const ca = rxClassify(o.att_text); if (ca.status) ev.push({ ...ca, source:"reply_att", att:(/«([^»]{1,90})»/.exec(String(o.att_text)) || [])[1] || "مرفق", doc_id:String(o.id), doc_no:o.no || "", doc_date:o.doc_date || "", date:rxIso(o.doc_date), link:"strong", strength:"مرجّح", ocr:rxNoisy(o.att_text), self:true }); }
  } else {
    fromActions(o, "actions", "strong");
    /* إشعار إلغاء صادر منا: نص كتابنا نفسه يحمل الإلغاء (ليس طلبًا بانتظار رد) */
    const cb0 = rxClassify(o.body0 !== undefined ? o.body0 : o.body);
    if (cb0.status === "cancelled") ev.push({ ...cb0, source:"reply_body", doc_id:String(o.id), doc_no:o.no || "", doc_date:o.doc_date || "", date:rxIso(o.doc_date), link:"strong", strength:"مؤكد", self:true });
  }
  /* هل عاد الكتاب الصادر إلى منشئه (اكتملت دورته بلا تدوين قرار)؟ عندها «رد بلا قرار» لا «لم يصل الرد» */
  const retRows = o.dir === "out" ? rxRows(o.actions) : [], retStart = /^\s*(?:الحالةمنإلى|جديد\s)/.test(String(o.actions || ""));
  const retCreator = retStart && retRows.length ? rxAuthor(retRows[0].head) : "";
  const returned = !!retCreator && retRows.slice(1).some(r => rxNorm(r.head).includes(retCreator));
  /* 2) الردود الموثقة: النص ثم المرفق ثم الكتب المضمّنة. وكتب المتابعة منا: إجراءاتها */
  const replies = [], cands = [];
  for (const L of links) { const x = L.x;
    if (L.strength === "weak") { cands.push(L); continue; }
    if (L.role !== "reply") { fromActions(x, "followup", "medium"); continue; }
    replies.push(L); let got = false;
    const body = x.body0 !== undefined ? x.body0 : x.body, cb = rxClassify(body);
    if (cb.status) { got = RX_DEC.includes(cb.status); ev.push({ ...cb, source:"reply_body", doc_id:String(x.id), doc_no:x.no || "", doc_date:x.doc_date || "", date:rxIso(x.doc_date), link:L.strength, strength:L.strength === "strong" && !cb.weak ? "مؤكد" : "مرجّح" }); }
    if (!got) { const ca = rxClassify(x.att_text); if (ca.status) { const noisy = rxNoisy(x.att_text); got = RX_DEC.includes(ca.status);
      ev.push({ ...ca, source:"reply_att", att:(/«([^»]{1,90})»/.exec(String(x.att_text)) || [])[1] || "مرفق", doc_id:String(x.id), doc_no:x.no || "", doc_date:x.doc_date || "", date:rxIso(x.doc_date), link:L.strength, strength:"مرجّح", ocr:noisy });
      if (noisy) ambiguity.push(`نص مرفق ${x.no || ""} مقروء آليًا وفيه تشويش`); } }
    if (!got) for (const l of x.links || []) { const y = ix.byId.get(String(l)); if (!y || y === o || y.dir === "out") continue; const cy = rxClassify(y.body0 !== undefined ? y.body0 : y.body);
      if (RX_DEC.includes(cy.status)) { ev.push({ ...cy, source:"linked", doc_id:String(y.id), doc_no:y.no || "", doc_date:y.doc_date || "", date:rxIso(y.doc_date), via:x.no, link:L.strength, strength:"مرجّح" }); break; } } }
  /* 3) الجمع: لا «الأحدث يغلب» بلا تحقق */
  const dec = ev.filter(e => RX_DEC.includes(e.status)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const pos = dec.filter(e => RX_POS.includes(e.status)), neg = dec.filter(e => RX_NEG.includes(e.status)), req = dec.filter(e => RX_REQ.includes(e.status)), can = dec.filter(e => e.status === "cancelled");
  const inner = ev.filter(e => e.status === "conflicting");
  let status, basis = [];
  const last = a => a[a.length - 1];
  if (inner.length && !dec.length) { status = "conflicting"; conflicts.push(...inner.map(e => e.reason)); basis = inner; }
  else if (can.length && pos.length && last(can).date >= last(pos).date) { status = "cancelled"; basis = [last(can)]; }
  else if (can.length && !pos.length) { status = "cancelled"; basis = [last(can)]; }
  else if (pos.length && neg.length) {
    const lp = last(pos), ln = last(neg), later = ln.date > lp.date ? ln : lp, earlier = later === ln ? lp : ln;
    if (later.flags?.includes("supersede") && later.source !== "actions") { status = later.status; basis = [later]; ambiguity.push(`القرار اللاحق (${later.doc_no}) يصرّح بإعادة النظر فيما سبقه`); }
    else { status = "conflicting"; basis = [earlier, later]; conflicts.push(`«${RX_LBL[earlier.status]}» من ${RX_SRC[earlier.source]} ثم «${RX_LBL[later.status]}» من ${RX_SRC[later.source]}`); } }
  else if (pos.length) {
    status = pos.some(e => e.status === "approved_partial") ? "approved_partial" : pos.some(e => e.status === "approved_conditional") ? "approved_conditional" : "approved_full"; basis = pos;
    const lr = last(req);
    if (lr && lr.date > last(pos).date) { if (lr.status === "needs_completion" && status === "approved_full") status = "approved_conditional";
      else if (lr.status !== "needs_completion") { status = "conflicting"; conflicts.push(`بعد الموافقة جاء «${RX_LBL[lr.status]}» من ${RX_SRC[lr.source]}`); }
      basis = [...pos, lr]; }
    else if (req.some(e => e.status === "needs_modification") && status === "approved_full") { status = "approved_partial"; basis = [...pos, ...req.filter(e => e.status === "needs_modification")]; } }
  else if (neg.length) { status = last(neg).status; basis = [...neg, ...req]; if (neg.some(e => e.status !== status)) ambiguity.push("اعتذار وعدم موافقة معًا"); }
  else if (req.length) { status = last(req).status; basis = [last(req)]; }
  else if (ev.some(e => e.status === "under_study" || e.status === "forward")) { status = replies.length && !ev.some(e => e.status === "under_study") ? "reply_no_decision" : "under_study"; basis = ev.filter(e => ["under_study", "forward"].includes(e.status)); }
  else if (replies.length) { status = "reply_no_decision"; basis = []; }
  else if (ev.some(e => e.internalDec)) { status = "needs_review"; ambiguity.push("القرار مذكور في ملاحظة من جهتنا فقط، لا من الجهة المختصة"); basis = []; }
  else if (cands.length) { status = "needs_review"; ambiguity.push(cands.length > 1 ? `${cands.length} ردود محتملة بالتشابه دون رقم كتابنا` : "رد محتمل بالتشابه دون رقم كتابنا"); }
  else if (returned) { status = "reply_no_decision"; ambiguity.push("عاد الكتاب إلى منشئه بعد تداوله دون تدوين قرار"); basis = []; }
  else status = "no_reply";
  /* البنود: من أساس الحكم فقط */
  const uniq = a => [...new Set(a.filter(Boolean))];
  const B = basis.filter(e => e && e.status);
  const conditions = RX_POS.includes(status) || status === "conflicting" ? uniq(B.flatMap(e => e.conditions || [])) : [];
  const exceptions = uniq(B.flatMap(e => e.exceptions || []));
  const denied_items = uniq([...B.flatMap(e => e.denied || []), ...(RX_NEG.includes(status) ? B.filter(e => RX_NEG.includes(e.status)).map(e => e.quote) : [])]);
  const approved_items = RX_POS.includes(status) ? uniq(B.filter(e => RX_POS.includes(e.status)).flatMap(e => e.places || [])).filter(p => !denied_items.some(d => rxNorm(d).includes(rxNorm(p))) && !exceptions.some(d => rxNorm(d).includes(rxNorm(p)))) : [];
  const required_docs = uniq(B.flatMap(e => e.required || []));
  const places = uniq(B.flatMap(e => e.places || [])), activities = uniq(B.flatMap(e => e.activities || [])), duration = (B.find(e => e.duration) || {}).duration || "";
  /* الثقة */
  let confidence;
  if (["conflicting", "needs_review", "reply_no_decision"].includes(status)) confidence = "ضعيف";
  else if (status === "no_reply" || status === "under_study") confidence = "مرجّح";
  else confidence = B.some(e => e.strength === "مؤكد" && !e.weak) && !conflicts.length && !B.some(e => e.ocr) ? "مؤكد" : "مرجّح";
  const conf_why = confidence === "مؤكد" ? RX_CONF_RULES["مؤكد"] : confidence === "ضعيف" ? RX_CONF_RULES["ضعيف"] : RX_CONF_RULES["مرجّح"];
  const days = rxIso(o.doc_date) && today ? Math.max(0, rxDays(rxIso(o.doc_date), today)) : null;
  const waiting = ["no_reply", "under_study"].includes(status);
  const reason = status === "conflicting" ? (conflicts[0] || "") : B.map(e => e.reason).find(Boolean) || "";
  const evidence = [...B, ...ev.filter(e => e.internal).slice(0, 2)].map(e => ({ status:e.status, quote:e.quote, source:e.source, source_label:RX_SRC[e.source] || "", doc_id:e.doc_id, doc_no:e.doc_no,
    doc_date:e.doc_date || "", at:e.date || "", att:e.att || "", via:e.via || "", strength:e.strength || "", copies:e.copies || 0, internal:!!e.internal, why:e.internal ? e.why : rxWhy(e) }));
  const R = { id:String(o.id), no:o.no || "", direction:o.dir || "", status, label:RX_LBL[status], tone:RX_TONE[status], final:RX_DEC.includes(status) && !RX_REQ.includes(status),
    admin:RX_REQ.includes(status) || ["under_study", "reply_no_decision"].includes(status), confidence, confidence_why:conf_why,
    approved_items, denied_items, conditions, exceptions, duration, places, activities, required_docs, reason,
    evidence, conflicts:uniq(conflicts), ambiguity:uniq(ambiguity),
    links:links.map(({ x, ...l }) => l), linked_reply_ids:replies.map(l => l.id), candidates:cands.map(({ x, ...l }) => l),
    days, overdue:waiting && days != null && days > sla, review:["conflicting", "needs_review", "reply_no_decision"].includes(status) || confidence === "ضعيف" };
  R.next_actions = rxNext(R); R.summary = rxSummary(R);
  return R; }
const rxNoisy = s => { const t = String(s || ""); if (!t) return false; const ar = (t.match(/[ء-ي]/g) || []).length, lat = (t.match(/[A-Za-z^<>?\\|~]/g) || []).length; return lat > ar * 0.6; };
function rxWhy(e){ const k = e.status, f = e.flags || [];
  return k === "approved_full" ? (e.weak ? "«لا يوجد تعارض» دون عبارة موافقة صريحة" : "عبارة موافقة صريحة بلا شرط ولا استثناء")
    : k === "approved_conditional" ? "موافقة مقترنة بشرط أو التزام" : k === "approved_partial" ? "موافقة مع استثناء أو تعارض في بعض البنود"
    : k === "not_approved" ? (f.includes("deny") ? "عبارة عدم موافقة/رفض صريحة" : "تعارض دون موافقة") : k === "apology" ? "عبارة اعتذار أو تعذّر"
    : k === "needs_completion" ? "طلب مستندات أو بيانات" : k === "needs_modification" ? "طلب تصحيح بيانات" : k === "referred" ? "توجيه الطلب لجهة أخرى"
    : k === "postponed" ? "تأجيل" : k === "cancelled" ? "إلغاء صريح" : k === "under_study" ? "إجراء دراسة لا قرار" : k === "forward" ? "رفع الطلب لجهة أعلى (ليس قرارًا)" : ""; }
function rxNext(R){ const s = R.status, c = R.conditions[0], e = R.exceptions[0] || R.denied_items[0];
  return ({ no_reply:[R.overdue ? "تابع الجهة: تجاوز مدة الانتظار المعتمدة" : "بانتظار الرد: تابع الطلب"], under_study:["الطلب قيد الدراسة لدى الجهة: تابعه"],
    approved_full:["راجع الموافقة ثم سجّلها وأصدر التصاريح وأبلغ المنسق"], approved_conditional:["سجّل الموافقة بشرطها", c ? `أبلغ المنسق بالشرط: ${c}` : "أبلغ المنسق بالشرط"],
    approved_partial:[e ? `استبعد المستثنى: ${e}` : "حدّد المستثنى", "سجّل الموافقة على الباقي فقط"], not_approved:["أبلغ المنسق بعدم الموافقة وسببها"], apology:["أبلغ المنسق بالاعتذار وسببه"],
    needs_completion:["جهّز المطلوب وأرسله للجهة"], needs_modification:["صحّح البيانات وأعد الإرسال"], postponed:["تابع بعد الموعد المذكور"], referred:["خاطب الجهة المختصة المذكورة"],
    cancelled:["أوقف ما بُني على الموافقة السابقة بعد مراجعة بشرية"], reply_no_decision:["اقرأ الرد وحدّد النتيجة"], conflicting:["راجع المصادر المتعارضة وحدّد القرار"],
    needs_review:["تأكد أن الرد المحتمل يخص هذا الكتاب ثم اقرأه"] })[s] || []; }
const rxArDays = n => n <= 0 ? "اليوم" : typeof arCount === "function" ? arCount(n, "يوم", { acc:1 }) : n === 1 ? "يوم" : n === 2 ? "يومين" : [n, n <= 10 ? "أيام" : "يومًا"].join(" ");
function rxSummary(R){ const w = R.status === "no_reply" ? (R.days == null ? "لم يصل الرد" : `لم يصل الرد منذ ${rxArDays(R.days)}`) : R.label;
  const d = R.conditions[0] ? `بشرط: ${R.conditions[0]}` : R.exceptions[0] ? `الاستثناء: ${R.exceptions[0]}` : R.reason ? `السبب: ${R.reason}` : R.required_docs[0] ? `المطلوب: ${R.required_docs[0]}` : "";
  return d ? `${w}. ${d}` : w; }
/* السلامة: مسار الموافقات يخفّف فقط. state = [النص، الصنف، الرد] من wqState القائم */
const RX_KEEP_OK = ["approved_full", "approved_conditional", "no_reply"];
function rxGuard(state, R){ if (!state || state[1] !== "ok" || !R) return state;
  if (RX_KEEP_OK.includes(R.status) && !R.review) return state;
  return [`بحاجة لمراجعة: ${R.label}`, "warn", state[2]]; }
/*RX-PURE-END*/
if (typeof module !== "undefined") module.exports = { RX_STATUSES, RX_LBL, RX_TONE, RX_CONF_RULES, rxNorm, rxKey, rxMentions, rxCue, rxRows, rxClassify, rxIndex, rxLinks, rxAnalyze, rxGuard, rxNoisy };

if (typeof window !== "undefined") {
  /* فهرس واحد لكل نسخة من قائمة الكتب */
  let _rxA = null, _rxN = -1, _rxIx = null, _rxC = new Map();
  const rxIx = () => { if (_rxA !== S.wq || _rxN !== S.wq.length) { _rxA = S.wq; _rxN = S.wq.length; _rxIx = rxIndex(S.wq); _rxC = new Map(); } return _rxIx; };
  const rxOwn = () => { try { return [S.me?.name, ...[...(S.users?.values?.() || S.users || [])].map(u => u?.name || u?.full_name)].filter(Boolean); } catch (e) { return []; } };
  window.rxOf = w => { const ix = rxIx(), k = String(w.id); if (_rxC.has(k)) return _rxC.get(k);
    const R = rxAnalyze(w, { ix, today:TODAY, sla:typeof wqxOd === "function" ? wqxOd() : 14, ownNames:rxOwn() }); _rxC.set(k, R); return R; };
  /* wriOf: الحكم نفسه مختصرًا، تقرؤه القائمة والمساعد وصفحة المعاملة */
  const OLDK = { no_reply:"none", under_study:"none", approved_full:"ok", approved_conditional:"cond", approved_partial:"part", not_approved:"no", apology:"no", needs_completion:"more",
    needs_modification:"edit", postponed:"more", referred:"more", cancelled:"no", reply_no_decision:"unclear", conflicting:"unclear", needs_review:"weak" };
  window.wriOf = w => { const R = rxOf(w), rep = R.linked_reply_ids.length ? wqById(R.linked_reply_ids[R.linked_reply_ids.length - 1]) : null;
    const lbl = R.status === "no_reply" ? (R.days == null ? "لم يصل الرد" : `لم يصل الرد (منذ ${rxArDays(R.days)})`) : R.label + ((R.conditions[0] || R.exceptions[0] || R.reason) ? `: ${R.conditions[0] || R.exceptions[0] || R.reason}` : "");
    return { k:OLDK[R.status], label:lbl, cls:R.status === "no_reply" ? (R.overdue ? "warn" : "") : R.tone, next:R.next_actions[0] || "", review:R.review, reply:rep, cand:R.candidates[0] ? wqById(R.candidates[0].id) : null, src:"", how:"" }; };
  /* نافذة الكتاب: لوحة «نتيجة الرد» */
  const fx = (t, v) => v && (Array.isArray(v) ? v.length : true) ? `<div class="rx-f"><dt>${esc(t)}</dt><dd>${Array.isArray(v) ? v.map(x => `<span>${esc(x)}</span>`).join("") : esc(v)}</dd></div>` : "";
  const CONF_T = { "مؤكد":"ok", "مرجّح":"", "ضعيف":"warn" };
  window.rxPanel = w => { const R = rxOf(w), ev = R.evidence.filter(e => !e.internal);
    const head = `<div class="rx-h"><span class="chip ${esc(R.status === "no_reply" && R.overdue ? "warn" : R.tone)} rx-s">${esc(R.status === "no_reply" ? wriOf(w).label : R.label)}</span>
      <span class="chip rx-c ${CONF_T[R.confidence] || ""}" title="${esc(R.confidence_why)}">${esc(R.confidence)}</span>${R.admin ? `<span class="chip rx-k">رد إداري لا قرار نهائي</span>` : R.final ? `<span class="chip rx-k">قرار</span>` : ""}</div>`;
    const facts = [fx("الشرط", R.conditions), fx("الاستثناء", R.exceptions), fx("غير الموافق عليه", R.denied_items.filter(d => !R.exceptions.includes(d))), fx("السبب", RX_POS.includes(R.status) || R.status === "conflicting" ? "" : R.reason),
      fx("المطلوب", R.required_docs), fx("المدة", R.duration), fx("المواقع", R.approved_items.length ? R.approved_items : R.places), fx("الإجراء المطلوب", R.next_actions)].join("");
    const evh = ev.length ? ev.map(e => `<li><q>${esc(e.quote || "—")}</q><span class="s">${esc([e.source_label, e.doc_no ? "كتاب " + e.doc_no : "", e.doc_date || e.at, e.att ? "المرفق: " + e.att : "", e.via ? "عبر " + e.via : "", e.why, e.copies ? `تكررت ${e.copies}` : ""].filter(Boolean).join(" · "))}</span></li>`).join("") : "";
    const notes = [...R.conflicts.map(c => `تعارض: ${c}`), ...R.ambiguity].map(x => `<li>${esc(x)}</li>`).join("");
    const lk = R.links.filter(l => l.strength !== "weak").map(l => `<li><button type="button" class="btn btn-ghost" data-wq="${esc(l.id)}"><bdi dir="ltr" class="num">${esc(l.no)}</bdi></button><span class="s">${esc(l.why)}</span></li>`).join("")
      + R.candidates.map(l => `<li><button type="button" class="btn btn-ghost" data-wq="${esc(l.id)}"><bdi dir="ltr" class="num">${esc(l.no)}</bdi></button><span class="s">رد محتمل بالتشابه، لم يُبنَ عليه حكم</span></li>`).join("");
    const dl = facts ? '<dl class="rx-g">' + facts + "</dl>" : "", body = (evh ? '<ul class="rx-ev">' + evh + "</ul>" : "") + (notes ? '<ul class="rx-n">' + notes + "</ul>" : "") + (lk ? '<ul class="rx-l">' + lk + "</ul>" : "");
    return '<section class="rx" role="status" aria-label="نتيجة الرد">' + head + `<p class="rx-sum">${esc(R.summary)}</p>` + dl
      + (body ? `<details class="rx-d"><summary>الدليل${ev.length ? ` <span class="num">${ev.length}</span>` : ""}</summary>` + body + `<p class="s">الثقة «${esc(R.confidence)}»: ${esc(R.confidence_why)}.</p></details>` : "")
      + `<p class="s rx-foot">تحليل آلي للاطلاع، لا يعتمد ولا يرفض ولا يلغي شيئًا.</p></section>`; };
    hookOn("wqForm", (r, id) => { const w = wqById(id), b = $(".drawer-b"); if (!w || w.dir !== "out" || !b) return r;
    if (!b.querySelector(".rx")) b.insertAdjacentHTML("afterbegin", rxPanel(w)); return r; }, "add316:wqForm");

  /* مركز المراسلات (add300): فلاتر ذكية محسوبة محليًا من المحرك */
  if (!WQX_TONE["جزئية"]) WQX_TONE["جزئية"] = "warn"; if (!WQX_TONE["بحاجة لمراجعة"]) WQX_TONE["بحاجة لمراجعة"] = "warn";
}
/* القائمة: العنوان القصير لنتيجة الرد */
function wqStateView(w, reply){ if (w?.dir !== "out") return wqState(w, reply); const R = rxOf(w);
    let L = R.status === "no_reply" ? wriOf(w).label : R.label + (R.conditions[0] ? `: ${R.conditions[0]}` : R.exceptions[0] ? `: ${R.exceptions[0]}` : R.reason ? `: ${R.reason}` : "");
    if (L.length > 72) L = L.slice(0, 70).replace(/\s+\S*$/, "") + "…"; return [L, R.status === "no_reply" ? (R.overdue ? "warn" : "") : R.tone, R.linked_reply_ids.length ? wqById(R.linked_reply_ids[R.linked_reply_ids.length - 1]) : null]; }
/* مركز المراسلات: النتيجة والفلاتر من محرك الرد */
const RX_OUTC = { approved_full:"موافقة", approved_conditional:"مشروطة", approved_partial:"جزئية", needs_review:"بحاجة لمراجعة", not_approved:"عدم موافقة", apology:"عدم موافقة", needs_completion:"استكمال", needs_modification:"تعديل", referred:"إحالة", cancelled:"إلغاء", postponed:"غير حاسم", reply_no_decision:"غير حاسم", conflicting:"غير حاسم" };
const rxBox = (R, k) => !R ? false : k === "rx_wait" ? ["no_reply", "under_study"].includes(R.status) : k === "rx_ok" ? R.status === "approved_full" : k === "rx_cond" ? R.status === "approved_conditional"
    : k === "rx_part" ? R.status === "approved_partial" : k === "rx_more" ? ["needs_completion", "needs_modification"].includes(R.status) : k === "rx_review" ? R.review : k === "rx_late" ? R.overdue : false;
function wqxLocalRows(wq, actDocs){ const rows = wqxLocalRows0(wq, actDocs), by = new Map(wq.map(w => [String(w.id), w]));
  for (const r of rows) { const w = by.get(r.id); if (w?.dir !== "out") continue; const R = rxOf(w); r.rx = R; r.outcome = RX_OUTC[R.status] || null; r.review = R.review; } return rows; }
function wqxIn(r, box, today, od){ return String(box).startsWith("rx_") ? rxBox(r.rx, box) : wqxIn0(r, box, today, od); }
async function wqxLoad(){ if (!String(WQX.box).startsWith("rx_")) return wqxLoad0();
  const rows = wqxLocalRows(S.wq || [], [...(S.acts?.values?.() || [])].map(a => a?.doc)); WQX.busy = false; WQX.at = Date.now(); WQX.err = "";
  const list = rows.filter(r => rxBox(r.rx, WQX.box)).sort((a, b) => (b.d || "").localeCompare(a.d || "")); WQX.data = { ...(WQX.data || {}), box:WQX.box, rows:list, total:list.length, local:true }; }
/* الإجراء التالي في صفحة المعاملة (اقتراح فقط) */
function wqxNextLocal(chain){ const o = chain && chain[0]; return o && o.dir === "out" && S.wq?.length ? wriOf(o).next : wqxNextLocal0(chain); }
/* نافذة الكتاب الصادر: لا تناقض مع لوحة «نتيجة الرد»؛ «بانتظار رد» و«لا يوجد رد بعد» تُستبدلان بالحكم حين وُجد في الإجراءات أو في رد */
if (typeof window !== "undefined") hookOn("wqForm", (r, id) => { const w = wqById(id), b = $(".drawer-b"); if (w?.dir !== "out" || !b) return r;
  const R = wriOf(w); if (R.k === "none") return r;
  const ws = b.querySelector(".wqs > span"); if (ws && /بانتظار رد/.test(ws.textContent)) ws.textContent = `أُرسل ${fmt(wqDate(w))}، ${R.label}`;
  b.querySelectorAll(".wqk > span.s").forEach(x => { if (/^لا يوجد رد بعد/.test(x.textContent)) x.textContent = `لا يوجد كتاب موافقة مرتبط. ${R.label} (انظر «نتيجة الرد»).`; });
  return r; }, "add316:wqFormText");
const RX_BOXES = [["rx_wait", "تنتظر الرد"], ["rx_ok", "موافق عليها"], ["rx_cond", "بشروط"], ["rx_part", "جزئيًا"], ["rx_more", "تحتاج استكمال"], ["rx_review", "تحتاج مراجعة"], ["rx_late", "تجاوزت مدة الانتظار"]];
/* فلاتر نتيجة الرد فوق صناديق المراسلات (wqxPanel) */
function wqxReplySeg(){ if (!S.wq?.length) return ""; const rows = wqxLocalRows(S.wq, []);
  return `<div class="rx-filters" role="group" aria-label="فلاتر ذكية لنتيجة الرد"><span class="s">نتيجة الرد</span>${RX_BOXES.map(([k, t]) => `<button type="button" class="rx-fb${WQX.box === k ? " on" : ""}" aria-pressed="${WQX.box === k}" data-wqxbox="${esc(k)}">${esc(t)} <span class="num">${rows.filter(r => rxBox(r.rx, k)).length}</span></button>`).join("")}</div>`; }

/* ================= v246: إعدادات المهل المركزية (sla_rules) — قرار المالك 10/12/2026 =================
   - مصدر واحد لكل المهل: الخادم يقرأ sla_rules عبر sla_days/sla_add/sla_warn/sla_esc (docs/migrations/2026-12-10_sla_rules.sql)،
     والواجهة تقرأ القاعدة نفسها عبر slaGet(key) — محرك الإجراءات (PROC_DEFS في add238) والمساعد المحلي (add234) وملاحظات الرادار والالتزامات.
   - SLA_DEFAULTS هي القيم الاحتياطية المطابقة لبذور الجدول (يُختبر تطابقها في tools/tests/sla-rules.test.js)، وتُستعمل إن لم يُحمَّل الجدول.
     هي الموضع الوحيد لأرقام المهل في وحدات الواجهة؛ الاختبار يفشل إن ظهرت مهلة رقمية ثابتة جديدة خارجها.
   - كل القواعد الآن «تشغيلية استرشادية — معتمدة مبدئيًا من المالك 10/12/2026»: الصياغة «تجاوز المدة الاسترشادية» لا «مخالفة».
     لا يُرفض ولا يُلغى ولا يُعتمد شيء آليًا: المهل تُعرض وتُرتّب فقط.
   - شاشة «إعدادات المهل»: عرض للجميع، وتعديل للمدير فقط عبر sla_set (بسبب مكتوب)، مع سجل التعديلات الإلحاقي. */
/*SLA-PURE*/
/*SLA-DEFAULTS*/
/* [المفتاح، نوع الإجراء، الاسم، نقطة البدء، خيارات البدء، المدة، التنبيه المسبق، التصعيد بعد، يُصعَّد إلى، المسؤول، الأولوية] */
const SLA_DEFAULTS = [
  ["req.reply", "طلب منسق", "البت في طلب المنسق (وطلبات تحديث البيانات وحسابات البوابة)", "received", ["received"], 3, null, 4, "رئيس القسم", "موظف الطلبات في القسم", "متوسطة"],
  ["act.letter", "معاملة نشاط", "متابعة الكتاب: إعداد كتاب وثيقة للطلب", "received", ["received"], 7, null, null, "رئيس القسم", "موظف القسم (المراسلات)", "متوسطة"],
  ["act.approval", "معاملة نشاط", "تسجيل الموافقة بعد رد الجهة المختصة", "received", ["received"], 21, null, null, "رئيس القسم", "موظف القسم بعد رد الجهة المختصة", "متوسطة"],
  ["permit.issue", "تصريح", "إصدار التصريح بعد تسجيل الموافقة", "approval_date", ["approval_date"], 3, null, 5, "رئيس القسم", "مُصدر التصاريح", "عالية"],
  ["permit.renew", "تصريح", "تجديد التصريح قبل انتهائه لنشاط مستمر", "permit_end", ["permit_end"], 0, 14, 3, "رئيس القسم", "مُصدر التصاريح", "عالية"],
  ["act.renew", "نشاط", "تجهيز طلب تجديد النشاط قبل انتهاء فترته", "act_end", ["act_end"], 0, 14, null, "", "موظف القسم", "متوسطة"],
  ["act.exec", "معاملة نشاط", "المتابعة الأولية لتنفيذ النشاط", "start", ["start", "end"], 14, null, null, "رئيس القسم", "منسق الجالية وإمام المسجد", "متوسطة"],
  ["act.complete", "معاملة نشاط", "تأكيد اكتمال النشاط (إجراء مستقل مرتبط بانتهائه الفعلي)", "act_end", ["act_end"], 14, null, null, "رئيس القسم", "موظف القسم", "متوسطة"],
  ["act.periodic", "معاملة نشاط", "متابعة دورية للأنشطة الممتدة (كل مدة قابلة للضبط)", "start", ["start"], 30, null, null, "", "موظف القسم", "منخفضة"],
  ["approval.acts", "موافقة", "تسجيل الأنشطة من الموافقة", "approval_date", ["approval_date"], 7, null, null, "", "موظف القسم", "متوسطة"],
  ["wq.in", "كتاب وثيقة", "متابعة الكتاب الوارد", "letter_date", ["letter_date"], 7, null, null, "", "موظف وثيقة في القسم", "متوسطة"],
  ["wq.out", "كتاب وثيقة", "متابعة الرد على الكتاب الصادر", "letter_date", ["letter_date"], 14, null, null, "", "موظف وثيقة في القسم", "متوسطة"],
  ["wq.decision", "كتاب وثيقة", "تسجيل موافقة أو إبلاغ اعتذار وارد", "letter_date", ["letter_date"], 3, null, null, "", "موظف وثيقة في القسم", "عالية"],
  ["wq.archive", "كتاب وثيقة", "حدّ الأرشفة: لا إجراء مطلوب على الكتاب بعده", "letter_date", ["letter_date"], 60, null, null, "", "", "منخفضة"],
  ["booking.decide", "حجز قاعة", "قرار الحجز (تأكيد أو إلغاء)", "booking_day", ["booking_day"], -1, 3, 1, "رئيس القسم", "مسؤول القاعات", "عالية"],
  ["booking.close", "حجز قاعة", "إغلاق حجز مضى موعده دون بت", "booking_day", ["booking_day"], 0, null, 7, "رئيس القسم", "مسؤول القاعات", "متوسطة"],
  ["sc.decide", "تصحيح خطبة", "قرار رئيس القسم أو مدير النظام في طلب تصحيح سجل خطبة", "requested", ["requested"], 3, null, 3, "رئيس القسم أو مدير النظام", "رئيس القسم أو مدير النظام", "عالية"],
  ["rewards.sheet", "مكافآت", "تسجيل خطب الشهر", "month_end", ["month_end"], 3, null, null, "", "موظف الخطب", "متوسطة"],
  ["rewards.approve", "مكافآت", "اعتماد كشف المكافآت (قرار بشري فقط)", "month_end", ["month_end"], 10, null, 14, "رئيس القسم أو مدير النظام", "رئيس القسم أو مدير النظام", "عالية"],
  ["task.due", "مهمة", "إنجاز المهمة في موعدها المحدد", "task_due", ["task_due"], 0, 2, 5, "رئيس القسم", "المكلَّف بالمهمة", "متوسطة"],
  ["friday.khatib", "خطب الجمعة", "تعيين خطيب للجمعة القادمة", "friday", ["friday"], 0, 7, 1, "رئيس القسم", "موظف الخطب", "عالية"],
  ["note.close", "ملاحظات", "مراجعة الملاحظة المفتوحة أو تحويلها إلى مهمة", "note_date", ["note_date"], 14, null, null, "", "صاحب الملاحظة", "منخفضة"],
  ["data.missing", "بيانات", "إكمال البيانات الجوهرية الناقصة", "detected", ["detected"], 0, null, 14, "رئيس القسم", "موظف القسم", "متوسطة"]];
/*SLA-DEFAULTS-END*/
const SLA_PT = { received:"تاريخ ورود الطلب", approval_date:"تاريخ الموافقة", permit_end:"انتهاء التصريح", act_end:"انتهاء النشاط", start:"بدء النشاط", end:"انتهاء النشاط",
  letter_date:"تاريخ الكتاب", booking_day:"موعد الحجز", requested:"تاريخ الطلب", month_end:"نهاية الشهر", task_due:"موعد المهمة", friday:"يوم الجمعة",
  note_date:"تاريخ الملاحظة", detected:"تاريخ الاكتشاف" };
const SLA_KIND_OP = "تشغيلية استرشادية", SLA_APPROVAL0 = "تشغيلية استرشادية — معتمدة مبدئيًا من المالك 10/12/2026";
const SLA_DEF = Object.fromEntries(SLA_DEFAULTS.map(([key, proc, label, start, opts, days, warn, esc, escTo, owner, prio], i) => [key, { key, sort:(i + 1) * 10, proc, label, start,
  opts:opts.map(v => ({ v, l:SLA_PT[v] || v })), days, warn, esc, escTo, owner, prio, cal:"calendar", kind:SLA_KIND_OP, approval:SLA_APPROVAL0, eff:"2026-12-10",
  exceptions:"", holidays:[], source:"القيمة الاحتياطية المطابقة في الواجهة", note:"", src:"default" }]));
let SLA_ROWS = null, SLA_TODAY = "";
/* تحميل صفوف الجدول (sla_list) واليوم الحالي؛ null = القيم الاحتياطية */
function slaUse(rows, today){ SLA_ROWS = Array.isArray(rows) && rows.length ? rows : null; if (today) SLA_TODAY = today; }
const slaFromRow = (r, d) => ({ key:r.key, sort:r.sort ?? d?.sort ?? 0, proc:r.proc || d?.proc || "", label:r.label || d?.label || r.key, start:r.start_point || d?.start,
  opts:Array.isArray(r.start_opts) && r.start_opts.length ? r.start_opts : d?.opts || [], days:Number(r.days), warn:r.warn_days ?? null, esc:r.esc_days ?? null,
  escTo:r.esc_to || "", owner:r.owner_role || "", prio:r.prio || "متوسطة", cal:r.day_kind === "work" ? "work" : "calendar", kind:r.kind || SLA_KIND_OP, approval:r.approval || "",
  eff:r.effective_from || "", exceptions:r.exceptions || "", holidays:Array.isArray(r.holidays) ? r.holidays : [], source:r.source || "", note:r.note || "",
  by:r.updated_by || null, at:r.updated_at || null, src:"db" });
/* القاعدة النافذة: صف الجدول إن وُجد وحلّ تاريخ سريانه، وإلا القيمة الاحتياطية المطابقة */
function slaGet(key){
  const d = SLA_DEF[key], r = SLA_ROWS && SLA_ROWS.find(x => x.key === key);
  if (r && (!SLA_TODAY || !r.effective_from || String(r.effective_from).slice(0, 10) <= SLA_TODAY)) return slaFromRow(r, d);
  if (!d) throw new Error("قاعدة مهلة غير معرّفة: " + key);
  return d; }
/* كل القواعد للعرض: صف الجدول كما هو (ولو لم يحن سريانه) وإلا الاحتياطية */
const slaAll = () => (SLA_ROWS ? SLA_ROWS.map(r => slaFromRow(r, SLA_DEF[r.key])) : Object.values(SLA_DEF)).sort((a, b) => a.sort - b.sort);
/* الموعد = نقطة البدء + المدة؛ «أيام عمل» تتخطى الجمعة والسبت وتواريخ الاستثناء (الأحد–الخميس) */
function slaAddIn(R, base){
  const d = new Date(String(base || "").slice(0, 10) + "T12:00:00Z"); if (!R || isNaN(d)) return "";
  const n = Number(R.days) || 0;
  if (R.cal !== "work") { d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  const H = new Set((R.holidays || []).map(x => String(x).slice(0, 10))), st = n < 0 ? -1 : 1;
  for (let left = Math.abs(n); left > 0; ) { d.setUTCDate(d.getUTCDate() + st); const w = d.getUTCDay(), iso = d.toISOString().slice(0, 10); if (w !== 5 && w !== 6 && !H.has(iso)) left--; }
  return d.toISOString().slice(0, 10); }
const slaAdd = (key, base) => slaAddIn(slaGet(key), base);
const slaWarn = key => { const R = slaGet(key); return R.warn ?? 0; };
/* صياغة العدد مع المعدود عبر arCount المركزية (add241) */
const slaDaysTxt = n => arCount(Math.abs(n), "يوم");
const slaBy = n => { n = Math.abs(n); return n === 1 ? "بيوم" : n === 2 ? "بيومين" : "بـ" + arCount(n, "يوم"); };
const slaIsOp = R => !R || R.kind !== "رسمية";
/* صياغة التجاوز: «تجاوز المدة الاسترشادية» للتشغيلية، ولا «مخالفة» ولا «متأخر عن المهلة الرسمية» لها */
const slaLate = (key, n) => { const R = typeof key === "string" ? slaGet(key) : key; return `${slaIsOp(R) ? "تجاوز المدة الاسترشادية" : "تجاوز المهلة الرسمية"} ${slaBy(n)}`; };
const slaDueWord = key => { const R = typeof key === "string" ? slaGet(key) : key; return slaIsOp(R) ? "المدة الاسترشادية حتى" : "المهلة الرسمية حتى"; };
/* وصف المدة بالكلمات: «3 أيام من تاريخ الموافقة»، «قبل موعد الحجز بيوم واحد»، «تنبيه قبل 14 يومًا من انتهاء التصريح» */
function slaSpan(R){
  const pt = SLA_PT[R.start] || R.start, cal = R.cal === "work" ? " عمل" : "";
  const d = !R.days ? `عند ${pt}` : R.days < 0 ? `قبل ${pt} ${slaBy(R.days)}${cal}` : `${slaDaysTxt(R.days)}${cal} من ${pt}`;
  return d + (R.warn ? `، وتنبيه قبله ${slaBy(R.warn)}` : ""); }
/* ---------- حدود بدء التتبع لكل نوع (tracking_epochs) — القيم الاحتياطية المطابقة لبذور الجدول ---------- */
const TRK_DEFAULTS = { permits:["التصاريح", "2026-10-20", "أول تصريح صادر في النظام"], approvals:["الموافقات", "2026-12-01", "قرار إداري مسجل في إعداد بدء تتبع التصاريح"],
  activities:["الأنشطة", "2026-10-18", "أول سجل نشاط في النظام"], bookings:["الحجوزات", "2026-10-20", "أول حجز أُنشئ في النظام، والأقدم مُدخل بأثر رجعي"],
  correspondence:["المراسلات (كتب وثيقة)", "2026-10-01", "القيمة المعمول بها في الالتزامات، وأول مزامنة لوثيقة 19/10/2026"], rewards:["المكافآت", "2026-10-01", "أول خطبة مسجلة في النظام 2/10/2026"],
  obligations:["الالتزامات", "2026-10-19", "أول مهمة وأول مزامنة لوثيقة"] };
let TRK_ROWS = null;
const trkUse = rows => { TRK_ROWS = Array.isArray(rows) && rows.length ? rows : null; };
const trkAll = () => Object.entries(TRK_DEFAULTS).map(([kind, [label, since, evidence]]) => { const r = TRK_ROWS && TRK_ROWS.find(x => x.kind === kind);
  return r ? { kind, label:r.label || label, since:String(r.since).slice(0, 10), evidence:r.evidence || "", approval:r.approval || "", on:r.approved_on || "", src:"db" } : { kind, label, since, evidence, approval:SLA_APPROVAL0, on:"2026-12-10", src:"default" }; });
const trkSince = kind => (trkAll().find(x => x.kind === kind) || {}).since || "";
/* ---------- التصنيف الموحد بسبع حالات: مطابق لـ tx_class في الخادم (الأسبقية نفسها) ---------- */
const SLA_CLASSES = [["late", "متأخرة فعليًا", "bad"], ["follow", "تحتاج متابعة", "warn"], ["review", "تحتاج مراجعة", "gold"], ["hist", "تاريخية", ""],
  ["snoozed", "مؤجلة", ""], ["closed", "مغلقة إداريًا", ""], ["done", "مكتملة فعليًا", "ok"]];
function slaClass(o, today){ o = o || {};
  if (o.admin === "close") return "closed";
  if (!o.open) return "done";
  if (o.snoozed) return "snoozed";
  if (o.review) return "review";
  if (o.since && o.at && String(o.at).slice(0, 10) < o.since) return "hist";
  if (o.due && String(o.due).slice(0, 10) < (today || SLA_TODAY)) return "late";
  return "follow"; }
/* رموز مركز المعاملات القائمة ← التصنيف الموحد (open = تحتاج متابعة) */
const slaClassOf = c => c === "open" ? "follow" : c === "expired" ? "done" : SLA_CLASSES.some(x => x[0] === c) ? c : "follow";
const slaClassLabel = c => (SLA_CLASSES.find(x => x[0] === slaClassOf(c)) || SLA_CLASSES[1])[1];
/* الالتزامات المالية لا تُخفى بالإغلاق أو التأجيل: تبقى ظاهرة بوسمها */
const SLA_FIN_KINDS = ["finance_gap", "sermon_correction"];
const slaKeepVisible = r => !!r && r.st && r.st !== "open" && SLA_FIN_KINDS.includes(r.kind);
/*SLA-PURE-END*/

/* ---------- التحميل: قواعد القسم الحالي وسجلها ---------- */
const SLA = { loaded:false, busy:false, err:"", log:null, logErr:"", at:0, f:"" };
slaUse(null, typeof TODAY === "string" ? TODAY : "");
async function slaLoad(force){
  if (SLA.busy || (!force && SLA.loaded && Date.now() - SLA.at < 3e5) || typeof sb === "undefined" || !S.me) return; SLA.busy = true;
  try {
    const [a, b, c] = await Promise.all([sb.rpc("sla_list"), sb.rpc("sla_log_list", { p_limit:200 }), sb.rpc("trk_list")]);
    trkUse(c && !c.error ? c.data : null);
    if (a.error || !Array.isArray(a.data) || !a.data.length) { slaUse(null, TODAY); SLA.err = a.error ? "تعذر تحميل جدول المهل، تُعرض القيم الاحتياطية المطابقة" : "جدول المهل غير مفعّل بعد في الخادم، تُعرض القيم الاحتياطية المطابقة"; }
    else { slaUse(a.data, TODAY); SLA.err = ""; }
    SLA.log = b.error || !Array.isArray(b.data) ? [] : b.data; SLA.logErr = b.error ? "تعذر تحميل سجل التعديلات" : "";
  } catch (e) { SLA.err = "تعذر تحميل جدول المهل، تُعرض القيم الاحتياطية المطابقة"; SLA.log = SLA.log || []; }
  SLA.loaded = true; SLA.at = Date.now(); SLA.busy = false;
  if (["sla", "radar", "oblig", "home"].includes(S.view) && $("#drawer").hidden) render(); }
const slaCanEdit = () => !!S.admin;

/* ---------- الشاشة ---------- */
TITLES.sla = "إعدادات المهل";
const SLA_PRIO = { "عالية":"bad", "متوسطة":"warn", "منخفضة":"" };
const slaN = v => v == null || v === "" ? "—" : `<span class="num">${esc(String(v))}</span>`;
function slaRow(R){
  const ed = slaCanEdit(), notYet = R.eff && R.eff > TODAY;
  return `<tr class="sla-r" data-key="${esc(R.key)}">
    <td data-l="الإجراء"><b class="sla-lb">${esc(R.label)}</b><span class="sla-pr">${esc(R.proc)}</span>${R.source ? `<span class="sla-srcl" title="${esc(R.source)}">المصدر: ${esc(R.source)}</span>` : ""}${R.exceptions ? `<span class="sla-srcl">الاستثناءات: ${esc(R.exceptions)}</span>` : ""}${(R.holidays || []).length ? `<span class="sla-srcl">تواريخ مستثناة: ${R.holidays.map(h => esc(fmt(String(h).slice(0, 10)))).join("، ")}</span>` : ""}</td>
    <td data-l="المدة"><b class="sla-d">${esc(slaSpan(R))}</b>${R.cal === "work" ? `<span class="sla-tg">أيام عمل: الأحد إلى الخميس</span>` : `<span class="sla-tg ghost">أيام تقويمية</span>`}</td>
    <td data-l="المسؤول">${esc(R.owner || "—")}</td>
    <td data-l="الأولوية"><span class="chip ${SLA_PRIO[R.prio] || ""}">${esc(R.prio)}</span></td>
    <td data-l="التصعيد">${R.esc == null ? "—" : `بعد ${esc(slaDaysTxt(R.esc))}${R.escTo ? ` إلى ${esc(R.escTo)}` : ""}`}</td>
    <td data-l="النوع والاعتماد"><span class="sla-kd${R.kind === "رسمية" ? " off" : ""}">${esc(R.kind)}</span><span class="sla-ap">${esc(String(R.approval || "—").replace(/^تشغيلية استرشادية — /, ""))}</span></td>
    <td data-l="السريان">${R.eff ? esc(fmt(String(R.eff).slice(0, 10))) : "—"}${notYet ? `<span class="sla-tg warn">لم يحن بعد</span>` : ""}</td>
    <td class="sla-act">${ed ? `<button type="button" class="btn btn-ghost sla-ed" data-slaed="${esc(R.key)}">تعديل</button>` : ""}</td></tr>`; }
const SLA_F = { days:"المدة", day_kind:"نوع الأيام", warn_days:"التنبيه المسبق", esc_days:"التصعيد بعد", esc_to:"يُصعَّد إلى", owner_role:"المسؤول", prio:"الأولوية",
  start_point:"نقطة البدء", kind:"النوع", approval:"حالة الاعتماد", effective_from:"تاريخ السريان", exceptions:"الاستثناءات", holidays:"تواريخ مستثناة", source:"المصدر", note:"ملاحظة" };
const slaVal = (k, v) => v == null || v === "" || (Array.isArray(v) && !v.length) ? "—" : k === "day_kind" ? (v === "work" ? "أيام عمل" : "تقويمية") : k === "start_point" ? (SLA_PT[v] || v)
  : Array.isArray(v) ? v.join("، ") : String(v);
function slaLogHtml(){
  if (SLA.log === null) return `<div class="sla-empty">جارٍ تحميل السجل…</div>`;
  if (SLA.logErr) return `<div class="check warn">${esc(SLA.logErr)}</div>`;
  if (!SLA.log.length) return `<div class="sla-empty">لا تعديلات بعد. كل تعديل يُسجَّل هنا بسببه وقيمته السابقة، ولا يُحذف.</div>`;
  return `<ol class="sla-log">${SLA.log.map(l => { const R = SLA_DEF[l.key];
    return `<li><div class="sla-lh"><b>${esc((l.after && l.after.label) || (R && R.label) || l.key)}</b><span class="num">${esc(typeof fmtTime === "function" ? fmtTime(l.at) : String(l.at || "").slice(0, 16))}</span><span>${esc(l.by_name || "—")}</span></div>
      <ul>${(l.changed || []).map(k => `<li><span>${esc(SLA_F[k] || k)}:</span> <s>${esc(slaVal(k, l.before && l.before[k]))}</s> ← <b>${esc(slaVal(k, l.after && l.after[k]))}</b></li>`).join("")}</ul>
      <p class="sla-why"><span>السبب:</span> ${esc(l.reason || "")}</p></li>`; }).join("")}</ol>`; }
function vSla(){ slaLoad();
  const L = slaAll(), procs = [...new Set(L.map(r => r.proc))], f = SLA.f, V = f ? L.filter(r => r.proc === f) : L, ed = slaCanEdit();
  const nOp = L.filter(r => r.kind !== "رسمية").length;
  return `<div class="sla-page">
    <section class="panel sla-head">
      <div class="sla-ht"><b>إعدادات المهل</b><span class="chip gold">${slaN(L.length)} قاعدة</span><span class="chip">${slaN(nOp)} تشغيلية استرشادية</span></div>
      <p class="s">مرجع واحد لكل المهل في النظام: الرادار والالتزامات ومركز المعاملات ومساعد إكمال المعاملة والمساعد المحلي تقرأ من هذا الجدول، فلا تختلف المهلة بين شاشة وأخرى.</p>
      <p class="sla-gd">المهل الحالية <b>تشغيلية استرشادية</b> معتمدة مبدئيًا من المالك في 10/12/2026، وليست مهلًا رسمية. عند مرورها يُكتب «تجاوز المدة الاسترشادية»، ولا يُرفض ولا يُلغى ولا يُعتمد أي شيء آليًا.</p>
      ${ed ? "" : `<p class="sla-ro">العرض متاح للجميع، والتعديل للمدير فقط.</p>`}
      ${SLA.err ? `<div class="check warn">${esc(SLA.err)}</div>` : ""}
    </section>
    <div class="toolbar sla-bar"><div class="seg" role="group" aria-label="نوع الإجراء"><button type="button" data-slaf="" aria-pressed="${!f}">الكل</button>${procs.map(p => `<button type="button" data-slaf="${esc(p)}" aria-pressed="${f === p}">${esc(p)}</button>`).join("")}</div></div>
    <div class="panel sla-tw"><table class="sla-t"><thead><tr><th>الإجراء</th><th>المدة ونقطة البدء</th><th>المسؤول</th><th>الأولوية</th><th>التصعيد</th><th>النوع والاعتماد</th><th>السريان</th><th><span class="sr">تعديل</span></th></tr></thead>
      <tbody>${V.map(slaRow).join("")}</tbody></table></div>
    <section class="panel sla-ep"><h4>حدود بدء التتبع لكل نوع</h4><p class="s">ما قبل حد النوع يُصنَّف «تاريخيًا» أو «يحتاج مراجعة» ولا يُعدّ متأخرًا؛ ولكل نوع حدّه المستقل بدليله، لا حد عام.</p>
      <div class="sla-eps">${trkAll().map(e => `<div class="sla-epi"><div><b>${esc(e.label)}</b><span class="num">${esc(fmt(e.since))}</span></div><p>${esc(e.evidence)}</p>${ed ? `<button type="button" class="btn btn-ghost sla-ed" data-slaep="${esc(e.kind)}">تعديل</button>` : ""}</div>`).join("")}</div>
      <p class="s sla-cls">التصنيف الموحد للحالات في كل الشاشات: ${SLA_CLASSES.map(([k, l, c]) => `<span class="chip ${c}">${esc(l)}</span>`).join(" ")} — والإغلاق الإداري لا يعني اكتمال الإجراء.</p></section>
    <section class="panel sla-lg"><h4>سجل التعديلات</h4><p class="s">سجل إلحاقي: لا يُعدَّل ولا يُحذف، ويحفظ القيمة السابقة والجديدة وسبب التعديل ومن عدّل.</p>${slaLogHtml()}</section>
  </div>`; }
const _render246 = render;
render = function(){ if (S.view !== "sla") return _render246.apply(this, arguments);
  $("#title").textContent = TITLES.sla; const aa = $("#add-act"); if (aa) aa.hidden = true; $("#view").innerHTML = vSla(); if (typeof afterRender === "function") afterRender("sla"); };

/* ---------- نموذج التعديل (المدير فقط؛ الخادم يرفض غيره) ---------- */
/* دليل نقطة بدء «تأكيد التنفيذ» من الأنشطة المحمّلة: أنشطة مجدولة أطول من المدة نفسها، فالربط بانتهائها يؤخر أول متابعة إلى ما بعد نهايتها */
function slaExecEvidence(){
  const R = slaGet("act.exec"), L = (S.E || []).filter(e => !["ملغى", "مؤجل"].includes(e.status) && e.start && e.end && e.end >= e.start);
  const base = "مصادر التأكيد (تحقق الإمام في كل جلسة وتسجيل الدرس) تبدأ من أول جلسة، فالربط ببدء النشاط يكشف غياب التأكيد مبكرًا، بينما الربط بانتهائه يؤخر أول متابعة إلى ما بعد نهاية النشاط. التوصية: بدء النشاط، وتُختار «انتهاء النشاط» للأنشطة القصيرة ذات الجلسة الواحدة.";
  if (!L.length) return base;
  const dur = L.map(e => Math.round((Date.parse(e.end) - Date.parse(e.start)) / 864e5)).sort((a, b) => a - b), med = dur[Math.floor(dur.length / 2)];
  const longer = dur.filter(d => d > R.days).length;
  return `الأنشطة السارية المسجلة بتاريخي بدء وانتهاء ${arCount(L.length, "نشاط")}، ووسيط مدتها ${slaDaysTxt(med)}، و${arCount(longer, "نشاط")} منها أطول من ${slaDaysTxt(R.days)}؛ فالربط بالانتهاء يؤخر أول متابعة في الوسيط نحو ${slaDaysTxt(med + R.days)}. ` + base; }
function slaForm(key){
  if (!slaCanEdit()) return toast("تعديل المهل للمدير فقط");
  const R = slaGet(key), all = slaAll().find(x => x.key === key) || R, o = (v, l, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? " selected" : ""}>${esc(l)}</option>`;
  const num = (id, l, v, min, max, hint) => `<label class="sla-fl">${l}<input class="f" type="number" inputmode="numeric" id="${id}" min="${min}" max="${max}" value="${v == null ? "" : esc(String(v))}">${hint ? `<small>${hint}</small>` : ""}</label>`;
  const ev = key === "act.exec" ? slaExecEvidence() : "";
  S.form = { kind:"sla", id:key };
  openDrawer(`تعديل مهلة: ${all.label}`, `<div class="sla-form">
    <p class="sla-gd">${esc(all.proc)} · القاعدة الحالية: <b>${esc(slaSpan(all))}</b></p>
    <div class="sla-g">
      ${num("sf-days", "المدة (بالأيام)", all.days, -60, 365, "سالبة = قبل نقطة البدء")}
      <label class="sla-fl">نوع الأيام<select class="f" id="sf-cal">${o("calendar", "أيام تقويمية", all.cal)}${o("work", "أيام عمل (الأحد إلى الخميس)", all.cal)}</select></label>
      <label class="sla-fl">نقطة بدء الاحتساب<select class="f" id="sf-start"${all.opts.length < 2 ? " disabled" : ""}>${all.opts.map(x => o(x.v, x.l, all.start)).join("")}</select></label>
      ${num("sf-warn", "التنبيه المسبق (أيام)", all.warn, 0, 120, "اتركه فارغًا إن لم يلزم")}
      ${num("sf-esc", "التصعيد بعد (أيام)", all.esc, 0, 120, "")}
      <label class="sla-fl">يُصعَّد إلى<input class="f" id="sf-escto" maxlength="80" value="${esc(all.escTo)}"></label>
      <label class="sla-fl">المسؤول (دور)<input class="f" id="sf-owner" maxlength="80" value="${esc(all.owner)}"></label>
      <label class="sla-fl">الأولوية<select class="f" id="sf-prio">${["عالية", "متوسطة", "منخفضة"].map(p => o(p, p, all.prio)).join("")}</select></label>
      <label class="sla-fl">النوع<select class="f" id="sf-kind">${o("تشغيلية استرشادية", "تشغيلية استرشادية", all.kind)}${o("رسمية", "رسمية (بسند نظامي)", all.kind)}</select></label>
      <label class="sla-fl">تاريخ السريان<input class="f" type="date" id="sf-eff" value="${esc(String(all.eff || "").slice(0, 10))}"></label>
    </div>
    ${ev ? `<div class="sla-ev"><b>توصية نقطة البدء مع الدليل</b><p>${esc(ev)}</p></div>` : ""}
    <label class="sla-fl">حالة الاعتماد<input class="f" id="sf-appr" maxlength="160" value="${esc(all.approval)}"></label>
    <label class="sla-fl">الاستثناءات<textarea class="f" id="sf-exc" rows="2" maxlength="500">${esc(all.exceptions)}</textarea></label>
    <label class="sla-fl">تواريخ مستثناة من أيام العمل<input class="f" id="sf-hol" dir="ltr" placeholder="2027-02-25, 2027-02-26" value="${esc((all.holidays || []).map(h => String(h).slice(0, 10)).join(", "))}"><small>تُتخطّى عند احتساب أيام العمل فقط.</small></label>
    <label class="sla-fl">المصدر<textarea class="f" id="sf-src" rows="2" maxlength="600">${esc(all.source)}</textarea></label>
    <label class="sla-fl req">سبب التعديل<textarea class="f" id="sf-why" rows="2" maxlength="300" placeholder="مثال: قرار رئيس القسم في اجتماع ..."></textarea><small>إلزامي، ويُحفظ في سجل التعديلات.</small></label>
    <p class="sla-ro">الحفظ يغيّر القاعدة فقط، ولا يعتمد ولا يرفض ولا يلغي أي معاملة.</p>
  </div>`, `<button type="button" class="btn btn-primary" data-slasave="${esc(key)}">حفظ التعديل</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button>`); }
/* الفرق بين النموذج والقاعدة الحالية فقط */
function slaPatch(R){
  const v = id => ($("#" + id) || {}).value, n = id => { const x = String(v(id) ?? "").trim(); return x === "" ? null : Number(x); };
  const hol = String(v("sf-hol") || "").split(/[\s,،]+/).filter(Boolean);
  if (hol.some(h => !/^\d{4}-\d{2}-\d{2}$/.test(h))) return { err:"اكتب التواريخ المستثناة بصيغة 2027-02-25 مفصولة بفواصل" };
  const P = {}, put = (k, nv, ov) => { if (JSON.stringify(nv ?? null) !== JSON.stringify(ov ?? null)) P[k] = nv; };
  const d = n("sf-days"); if (d == null || !Number.isInteger(d)) return { err:"المدة رقم صحيح" };
  put("days", d, R.days); put("day_kind", v("sf-cal"), R.cal); put("warn_days", n("sf-warn"), R.warn); put("esc_days", n("sf-esc"), R.esc);
  put("esc_to", String(v("sf-escto") || "").trim(), R.escTo); put("owner_role", String(v("sf-owner") || "").trim(), R.owner); put("prio", v("sf-prio"), R.prio);
  if (!$("#sf-start").disabled) put("start_point", v("sf-start"), R.start);
  put("kind", v("sf-kind"), R.kind); put("approval", String(v("sf-appr") || "").trim(), R.approval); put("effective_from", v("sf-eff") || null, String(R.eff || "").slice(0, 10) || null);
  put("exceptions", String(v("sf-exc") || "").trim(), R.exceptions); put("source", String(v("sf-src") || "").trim(), R.source);
  put("holidays", hol, (R.holidays || []).map(h => String(h).slice(0, 10)));
  return { P }; }
async function slaSave(key, btn){
  if (!slaCanEdit()) return toast("تعديل المهل للمدير فقط");
  const R = slaAll().find(x => x.key === key); if (!R) return;
  const why = String(($("#sf-why") || {}).value || "").trim(); if (why.length < 5) { toast("اكتب سبب التعديل (5 أحرف على الأقل)"); $("#sf-why")?.focus(); return; }
  const { P, err } = slaPatch(R); if (err) return toast(err); if (!Object.keys(P).length) return toast("لا تغيير في القيم");
  btn.disabled = true;
  const { error } = await sb.rpc("sla_set", { p_key:key, p_patch:P, p_reason:why });
  btn.disabled = false;
  if (error) return toast(/function|schema cache|does not exist/i.test(error.message || "") ? "جدول المهل غير مفعّل بعد في الخادم" : (error.message || "تعذر الحفظ"));
  toast("حُفظت المهلة وسُجّل التعديل"); closeDrawer(); await slaLoad(true); }

function slaEpForm(kind){
  if (!slaCanEdit()) return toast("تعديل حدود التتبع للمدير فقط");
  const e = trkAll().find(x => x.kind === kind); if (!e) return; S.form = { kind:"slaep", id:kind };
  openDrawer(`حد بدء التتبع: ${e.label}`, `<div class="sla-form"><p class="sla-gd">ما قبل هذا التاريخ لا يُعدّ متأخرًا، ويُصنَّف تاريخيًا أو يحتاج مراجعة بحسب الدليل.</p>
    <label class="sla-fl">تاريخ بدء التتبع<input class="f" type="date" id="se-since" max="${esc(TODAY)}" value="${esc(e.since)}"></label>
    <label class="sla-fl req">الدليل<textarea class="f" id="se-ev" rows="2" maxlength="400">${esc(e.evidence)}</textarea><small>أول سجل أو أول استخدام فعلي للميزة.</small></label>
    <label class="sla-fl req">سبب التعديل<textarea class="f" id="se-why" rows="2" maxlength="300"></textarea></label></div>`,
    `<button type="button" class="btn btn-primary" data-slaepsave="${esc(kind)}">حفظ</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button>`); }
async function slaEpSave(kind, btn){
  const since = ($("#se-since") || {}).value, ev = String(($("#se-ev") || {}).value || "").trim(), why = String(($("#se-why") || {}).value || "").trim();
  if (!since) return toast("اختر التاريخ"); if (ev.length < 5) return toast("اذكر الدليل"); if (why.length < 5) return toast("اكتب سبب التعديل (5 أحرف على الأقل)");
  btn.disabled = true; const { error } = await sb.rpc("epoch_set", { p_kind:kind, p_since:since, p_evidence:ev, p_reason:why }); btn.disabled = false;
  if (error) return toast(/function|schema cache|does not exist/i.test(error.message || "") ? "حدود التتبع غير مفعّلة بعد في الخادم" : (error.message || "تعذر الحفظ"));
  toast("حُفظ الحد وسُجّل التعديل"); closeDrawer(); await slaLoad(true); }

/* ---------- ملاحظات الرادار والالتزامات: النص من القواعد لا من أرقام ثابتة ---------- */
const slaNoteRadar = () => `<p class="rd-note">القواعد من «إعدادات المهل» (تشغيلية استرشادية): تصاريح تنتهي خلال ${slaDaysTxt(slaWarn("permit.renew"))}، موافقات بلا تصريح بعد ${slaDaysTxt(slaGet("permit.issue").days)}، طلبات منسقين بلا بت بعد ${slaDaysTxt(slaGet("req.reply").days)}، مهام تجاوزت موعدها، حجوزات مضى تاريخها دون بت، طلبات إلغاء الخطب، الجمعة القادمة بلا خطيب، فجوات المكافآت، والبيانات الناقصة الجوهرية. <a href="#" data-go="sla">إعدادات المهل</a></p>`;
const slaNoteOblig = () => `<p class="rd-note">المدد من «إعدادات المهل» (تشغيلية استرشادية): تصريح ينتهي ونشاطه مستمر، موافقة مسجلة بلا تصريح (${slaDaysTxt(slaGet("permit.issue").days)} أو بداية النشاط)، شهر فيه خطب بلا كشف مكافآت معتمد (${slaDaysTxt(slaGet("rewards.approve").days)} بعد نهاية الشهر)، طلب بلا رد (${slaDaysTxt(slaGet("req.reply").days)})، كتاب وثيقة وارد بلا رد ولا متابعة ولا تسجيل (${slaDaysTxt(slaGet("wq.in").days)}). مرور الموعد لا يُعدّ تنفيذًا، ويبقى البند قائمًا حتى يظهر دليل تنفيذه. <a href="#" data-go="sla">إعدادات المهل</a></p>`;
if (typeof vRadar === "function") { const _vRadar246 = vRadar; vRadar = function(){ return _vRadar246.apply(this, arguments).replace(/<p class="rd-note">القواعد ثابتة[\s\S]*?<\/p>/, slaNoteRadar); }; }
if (typeof vOblig === "function") { const _vOblig246 = vOblig; vOblig = function(){ return _vOblig246.apply(this, arguments).replace(/<p class="rd-note">قواعد ثابتة[\s\S]*?<\/p>/, slaNoteOblig); }; }

/* ---------- التنقل: زر في القائمة بعد «سجل التعديلات»، ولوحة الأوامر ---------- */
function slaNavBtn(){ const nav = $("#nav"); if (!nav) return; let b = nav.querySelector('[data-nav="sla"]');
  if (!b) { const a = nav.querySelector('button[data-nav="audit"]'); if (!a) return;
    a.insertAdjacentHTML("afterend", `<button data-nav="sla"><svg><use href="#i-log"/></svg>إعدادات المهل</button>`); b = nav.querySelector('[data-nav="sla"]'); }
  b.setAttribute("aria-current", S.view === "sla" ? "page" : "false"); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender246) */
hookOn("afterRender:pre", function(v){ slaNavBtn(); }, "add246:ar1:pre"), hookOn("afterRender:chain", function(v){ if (!SLA.loaded) slaLoad(); }, "add246:ar1");
if (typeof NAV_KW === "object") NAV_KW.sla = "مهل مهلة مدد المدة الاسترشادية التصعيد إعدادات";
hookOn("palAll", A0 => { const A = A0.filter(x => !(x.g === "الصفحات" && x.t === TITLES.sla));
  A.push({ g:"الصفحات", t:TITLES.sla, s:"المهل التشغيلية الاسترشادية وسجل تعديلاتها", ic:"i-log", run:() => go("sla"), txt:"مهل مهلة مدد المدة الاسترشادية التصعيد اعدادات إعدادات sla" }); return A; }, "add246:_palAll246");

document.addEventListener("click", ev => { const t = ev.target.closest("[data-slaf],[data-slaed],[data-slasave],[data-slaep],[data-slaepsave]"); if (!t) return; ev.preventDefault();
  if (t.dataset.slaep !== undefined) return slaEpForm(t.dataset.slaep);
  if (t.dataset.slaepsave !== undefined) return slaEpSave(t.dataset.slaepsave, t);
  if (t.dataset.slaf !== undefined) { SLA.f = t.dataset.slaf; return render(); }
  if (t.dataset.slaed !== undefined) return slaForm(t.dataset.slaed);
  if (t.dataset.slasave !== undefined) return slaSave(t.dataset.slasave, t); });
/* v246c: قاعدة الرادار الجديدة «تصريح قائم لنشاط ملغى» (permit_cancelled_act): تفتح التصريح للمراجعة البشرية، بلا إلغاء تلقائي */
if (typeof RD_K === "object") RD_K.permit_cancelled_act = "تصاريح قائمة لأنشطة ملغاة";
if (typeof RD_OPEN === "object") RD_OPEN.permit_cancelled_act = "permit";
Object.assign(window, { slaGet, slaAdd, slaLate, slaLoad, slaClass, slaClassOf, slaClassLabel, trkSince, slaKeepVisible });

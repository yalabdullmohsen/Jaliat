/* add342 (v355، 15/12/2026): النسخة الاحتياطية الاحترافية.
   - ملف إكسل منسّق: ورقة «الفهرس» أولًا (التاريخ، عدد الجداول والسجلات، روابط لكل ورقة)، ثم ورقة لكل جدول باسم عربي
     ومرتبة حسب القسم، بعناوين أعمدة عربية وقيم مقروءة (لا JSON خام)، وتواريخ بتوقيت الكويت، وعرض أعمدة وتصفية.
   - ملف JSON كامل لكل نسخة (للاسترجاع الكامل).
   - بطاقة حالة واضحة: آخر نسخة، حجمها، عدد المحفوظ، وما تشمله وما لا تشمله.
   الخادم (take_backup v2) يحفظ كل جداول العمل بلا كلمات مرور ولا أرقام سرية ولا جلسات ولا رموز. قراءة فقط هنا، لا كتابة بيانات. */

const BK342_STYLE = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js";
/* [اسم الورقة، القسم] — الترتيب هنا هو ترتيب الأوراق في الملف */
const BK342_T = [
  ["acts", "الأنشطة", "الأنشطة والتصاريح"], ["permits", "التصاريح", "الأنشطة والتصاريح"], ["permit_grants", "منح التصاريح", "الأنشطة والتصاريح"],
  ["bookings", "حجوزات القاعات", "الأنشطة والتصاريح"], ["halls", "القاعات", "الأنشطة والتصاريح"], ["requests", "طلبات المنسقين", "الأنشطة والتصاريح"],
  ["renew_answers", "ردود التجديد", "الأنشطة والتصاريح"], ["renew_reminders", "تذكيرات التجديد", "الأنشطة والتصاريح"], ["attendance", "الحضور", "الأنشطة والتصاريح"],
  ["khatibs", "الخطباء", "الخطباء والخطب"], ["sermons", "الخطب", "الخطباء والخطب"], ["sermon_recs", "تسجيلات الخطب", "الخطباء والخطب"],
  ["sermon_tickets", "تذاكر الخطب", "الخطباء والخطب"], ["khatib_bank", "بيانات صرف الخطباء", "الخطباء والخطب"], ["friday_topics", "موضوعات الجمعة", "الخطباء والخطب"],
  ["reward_history", "سجل المكافآت", "المكافآت"], ["reward_history_baseline", "أساس المكافآت", "المكافآت"], ["reward_month_status", "حالة أشهر المكافآت", "المكافآت"],
  ["reward_month_review", "مراجعة أشهر المكافآت", "المكافآت"], ["finance_month_review", "المراجعة المالية", "المكافآت"],
  ["comms_n", "الجاليات", "الجاليات والمنسقون"], ["coord_links", "روابط المنسقين", "الجاليات والمنسقون"], ["portal_accounts", "حسابات البوابة", "الجاليات والمنسقون"],
  ["portal_signups", "طلبات التسجيل", "الجاليات والمنسقون"], ["persons", "الأشخاص", "الجاليات والمنسقون"], ["person_links", "روابط الأشخاص", "الجاليات والمنسقون"],
  ["mosques_n", "المساجد", "الجاليات والمنسقون"], ["account_requests", "طلبات الحسابات", "الجاليات والمنسقون"], ["portal_sermon_push_log", "إشعارات خطب البوابة", "الجاليات والمنسقون"],
  ["watheqa_docs", "كتب وثيقة", "وثيقة والمراسلات"], ["watheqa_outbox", "كتب قيد الإرسال", "وثيقة والمراسلات"], ["wq_track", "متابعة الكتب", "وثيقة والمراسلات"],
  ["wq_notify", "تنبيهات وثيقة", "وثيقة والمراسلات"], ["wqx_links", "روابط الكتب", "وثيقة والمراسلات"], ["wqx_review", "مراجعة الكتب", "وثيقة والمراسلات"],
  ["wqx_events", "أحداث وثيقة", "وثيقة والمراسلات"], ["watheqa_hall_review", "مراجعة كتب القاعات", "وثيقة والمراسلات"], ["watheqa_sync_requests", "طلبات المزامنة", "وثيقة والمراسلات"],
  ["watheqa_docs_deleted", "كتب محذوفة من العرض", "وثيقة والمراسلات"], ["counter_docs", "عداد علمني الإسلام", "وثيقة والمراسلات"], ["ipc_deliveries", "الإحالات للجنة", "وثيقة والمراسلات"],
  ["tasks", "المهام", "العمل اليومي"], ["task_replies", "ردود المهام", "العمل اليومي"], ["notes", "الملاحظات", "العمل اليومي"], ["chat_messages", "المحادثات", "العمل اليومي"],
  ["questions", "الأسئلة", "العمل اليومي"], ["refs", "القوائم المرجعية", "الإعدادات"],
  ["profiles", "الموظفون", "الإعدادات"], ["depts", "الأقسام", "الإعدادات"], ["dept_heads", "رؤساء الأقسام", "الإعدادات"], ["settings", "الإعدادات", "الإعدادات"],
  ["perm_keys", "الصلاحيات", "الإعدادات"], ["sla_rules", "المهل", "الإعدادات"], ["notif_prefs", "تفضيلات التنبيه", "الإعدادات"], ["tracking_epochs", "فترات المتابعة", "الإعدادات"],
  ["app_files", "ملفات النظام", "الإعدادات"], ["od_saves", "نسخ OneDrive", "الإعدادات"],
  ["audit", "سجل التعديلات", "السجلات"], ["sensitive_audit", "سجل الاطلاع الحساس", "السجلات"], ["assistant_audit", "سجل المساعد", "السجلات"], ["perm_log", "سجل الصلاحيات", "السجلات"]
];
const BK342_C = { id:"المعرّف", name:"الاسم", title:"العنوان", status:"الحالة", state:"الحالة", kind:"النوع", type:"النوع", comm:"الجالية", comms:"الجاليات", dept:"القسم",
  date:"التاريخ", day:"اليوم", time:"الوقت", start:"البداية", end:"النهاية", from_id:"من", to_id:"إلى", at:"الوقت", created_at:"أُنشئ في", updated_at:"عُدّل في",
  created_by:"أنشأه", updated_by:"عدّله", by:"بواسطة", by_user:"بواسطة", phone:"الهاتف", email:"البريد", civil:"الرقم المدني", cid_last4:"آخر 4 من المدني",
  mosque:"المسجد", gov:"المحافظة", area:"المنطقة", place:"المكان", venue:"المكان", hall:"القاعة", khatib:"الخطيب", sheikh:"الشيخ", coord:"المنسق", lang:"اللغة",
  nationality:"الجنسية", gender:"الجنس", role:"الدور", username:"اسم المستخدم", note:"ملاحظة", notes:"ملاحظات", body:"النص", subj:"الموضوع", topic:"الموضوع",
  summary:"الملخص", reason:"السبب", details:"التفاصيل", count:"العدد", total:"الإجمالي", amount:"المبلغ", month:"الشهر", points:"النقاط", score:"الدرجة",
  doc_no:"رقم الكتاب", doc_date:"تاريخ الكتاب", watheqa_no:"رقم وثيقة", wq_ref:"مرجع وثيقة", dir:"الاتجاه", sender:"المرسل", to_whom:"إلى", signer:"الموقّع",
  attach:"المرفقات", files:"الملفات", link:"الرابط", links:"الروابط", active:"فعّال", done:"منجز", done_at:"أُنجز في", due:"الاستحقاق", owner_role:"دور المالك",
  assignee:"المسند إليه", assigned_by:"أسنده", assigned_at:"أُسند في", approval:"الاعتماد", decided_by:"قرّره", decided_at:"قُرّر في", reviewed_by:"راجعه",
  reviewed_at:"روجع في", review_note:"ملاحظة المراجعة", expires:"ينتهي", expires_at:"ينتهي في", until:"حتى", since:"منذ", label:"الوصف", value:"القيمة", key:"المفتاح",
  category:"التصنيف", source:"المصدر", result:"النتيجة", action:"الإجراء", actor:"المنفّذ", actor_role:"دور المنفّذ", tbl:"الجدول", row_id:"السجل", before:"قبل",
  after:"بعد", reply:"الرد", answer:"الإجابة", answered_at:"أُجيب في", requested_by:"طلبه", requested_at:"طُلب في", issued_by:"أصدره", issued_at:"أصدر في",
  last_login:"آخر دخول", last_seen:"آخر ظهور", sent_at:"أُرسل في", sent_by:"أرسله", seq:"التسلسل", no:"الرقم", ord:"الترتيب", prio:"الأولوية", pri:"الأولوية",
  official_no:"الرقم الرسمي", iban_last4:"آخر 4 من الآيبان", bank:"البنك", iban:"الآيبان", religion:"الديانة", head:"الرئيس", team:"الفريق", list:"القائمة",
  data:"بيانات إضافية", n:"الرقم", pri:"الخطيب الأساسي", pid:"مدني الأساسي", pph:"هاتف الأساسي", bak:"الخطيب الاحتياطي", bid:"مدني الاحتياطي",
  bph:"هاتف الاحتياطي", user_id:"المستخدم", doc:"الكتاب", daily:"يومي", rep:"التكرار", code:"رمز التحقق", revoked:"ملغى", act_id:"النشاط", grant_id:"المنحة",
  act_ok:"النشاط معتمد", parent:"الكتاب الأصل", created:"تاريخ الإنشاء", last_action:"آخر إجراء", action_state:"حالة الإجراء", synced_at:"آخر مزامنة",
  fails:"محاولات فاشلة", last_fail:"آخر محاولة فاشلة", act_code_expires:"انتهاء رمز التفعيل", att_text:"نص المرفقات", att_meta:"بيانات المرفقات", t_from:"من الساعة",
  t_to:"إلى الساعة", time_mode:"نوع الوقت", org:"الجهة", src:"المصدر", act_ref:"مرجع النشاط", renew_of:"تجديد للكتاب", ack:"الاستلام", owner:"المسؤول",
  acts:"الأنشطة", added_by:"أضافه", kh_id:"الخطيب", req_id:"الطلب", permit_id:"التصريح", person_id:"الشخص", doc_id:"الكتاب", doc_end:"نهاية الكتاب",
  until_at:"حتى", in_ref:"المرجع الوارد", outcome:"النتيجة", effect:"الأثر", deleted:"محذوف", reopened:"أعيد فتحه", tries:"المحاولات", error:"الخطأ", err:"الخطأ", fri:"الجمعة", prayer:"الصلاة", lect:"المحاضر", dur:"المدة", days:"الأيام", people:"الأشخاص", path:"المسار", bytes:"الحجم (بايت)" };
const BK342_TZ = "Asia/Kuwait";
const bk342Date = s => { const d = new Date(s); if (isNaN(d)) return s;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone:BK342_TZ, year:"numeric", month:"2-digit", day:"2-digit", hour:"numeric", minute:"2-digit", hour12:true })
    .formatToParts(d).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} ${String(p.dayPeriod).toLowerCase() === "am" ? "ص" : "م"}`; };
const BK342_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
let BK342_WHO = new Map(), BK342_DEPT = new Map();
const BK342_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const BK342_REF = { mosques:"المساجد", comms:"الجاليات", coords:"المنسقون", docs:"الكتب" };
/* قيم بحسب العمود: أيام الأسبوع بأسمائها، ورمز القسم باسمه */
function bk342Cell(c, v){
  if (c === "id") return v ?? "";
  const k = c.replace(/^data\./, "");
  if (k === "days" && Array.isArray(v) && v.every(x => Number.isInteger(x) && x >= 0 && x < 7)) return v.map(x => BK342_DAYS[x]).join("، ");
  if ((k === "dept" || k === "view_dept") && typeof v === "string" && BK342_DEPT.has(v)) return BK342_DEPT.get(v);
  return bk342Val(v);
}
const BK342_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function bk342Val(v, depth = 0){
  if (v == null || v === "") return "";
  if (typeof v === "boolean") return v ? "نعم" : "لا";
  if (typeof v === "number") return v;
  if (typeof v === "string") return BK342_ISO.test(v) ? bk342Date(v) : BK342_UUID.test(v) && BK342_WHO.has(v) ? BK342_WHO.get(v) : v;
  if (Array.isArray(v)) return v.map(x => bk342Val(x, depth + 1)).filter(x => x !== "").join(depth ? "، " : " | ");
  if (typeof v === "object") return Object.entries(v).filter(([, x]) => x != null && x !== "").map(([k, x]) => `${BK342_C[k] || k}: ${bk342Val(x, depth + 1)}`).join("؛ ");
  return String(v);
}
function bk342Rows(L){
  return (L || []).map(r => { const o = {};
    const src = r && typeof r === "object" ? r : { value:r };
    for (const [k, v] of Object.entries(src)) if (k !== "data") o[k] = v;
    if (src.data && typeof src.data === "object" && !Array.isArray(src.data)) for (const [k, v] of Object.entries(src.data)) if (!(k in o)) o[k] = v; else o["data." + k] = v;
    else if (src.data != null) o.data = src.data;
    return o; });
}
function bk342SheetName(n, used){ let s = String(n).replace(/[\[\]:*?/\\]/g, " ").slice(0, 31).trim() || "ورقة"; let i = 2; const b = s;
  while (used.has(s)) s = (b.slice(0, 27) + " " + i++); used.add(s); return s; }
function bk342Book(D, at){
  const X = window.XLSX, wb = X.utils.book_new(); wb.Workbook = { Views:[{ RTL:true }] };
  const F = "Arial", Bd = { style:"thin", color:{ rgb:"C9D2CD" } }, BOX = { top:Bd, bottom:Bd, left:Bd, right:Bd };
  const HEAD = { font:{ name:F, sz:11, bold:true, color:{ rgb:"FFFFFF" } }, fill:{ patternType:"solid", fgColor:{ rgb:"0F5440" } }, alignment:{ horizontal:"center", vertical:"center", wrapText:true, readingOrder:2 }, border:BOX };
  const CELL = z => ({ font:{ name:F, sz:10 }, alignment:{ horizontal:"right", vertical:"top", wrapText:true, readingOrder:2 }, border:BOX, ...(z ? { fill:{ patternType:"solid", fgColor:{ rgb:"FAF7EF" } } } : {}) });
  BK342_WHO = new Map((D?.profiles || []).map(p => [p.id, p.name || p.full_name || p.data?.name || p.username]).filter(x => x[1]));
  BK342_DEPT = new Map((D?.depts || []).map(d => [d.code, d.name]).filter(x => x[0] && x[1])); BK342_DEPT.set("all", "كل الأقسام");
  const used = new Set(["الفهرس"]), idx = [], known = new Map(BK342_T.map(([k, n, g], i) => [k, { n, g, i }]));
  const tabs = Object.keys(D || {}).filter(k => !k.startsWith("_") && Array.isArray(D[k]) && D[k].length)
    .sort((a, b) => (known.get(a)?.i ?? 999) - (known.get(b)?.i ?? 999) || a.localeCompare(b));
  const add = (key, title, group, rows) => {
    const R = bk342Rows(rows); if (!R.length) return;
    const cols = [...new Set(R.flatMap(o => Object.keys(o)))];
    cols.sort((a, b) => (a === "id" ? -1 : b === "id" ? 1 : 0));
    const aoa = [cols.map(c => BK342_C[c] || BK342_C[c.replace(/^data\./, "")] || c)];
    for (const o of R) aoa.push(cols.map(c => { const v = bk342Cell(c, o[c]); return typeof v === "string" && v.length > 32000 ? v.slice(0, 32000) + "…" : v; }));
    const ws = X.utils.aoa_to_sheet(aoa);
    const W = cols.map((_, j) => Math.min(60, Math.max(10, ...aoa.slice(0, 300).map(r => String(r[j] ?? "").length + 2))));
    ws["!cols"] = W.map(wch => ({ wch }));
    for (let i = 0; i < aoa.length; i++) for (let j = 0; j < cols.length; j++) { const a = X.utils.encode_cell({ r:i, c:j }); if (ws[a]) ws[a].s = i ? CELL(i % 2 === 0) : HEAD; }
    ws["!autofilter"] = { ref:X.utils.encode_range({ s:{ r:0, c:0 }, e:{ r:aoa.length - 1, c:cols.length - 1 } }) };
    ws["!rows"] = [{ hpt:28 }];
    const nm = bk342SheetName(title, used); X.utils.book_append_sheet(wb, ws, nm); idx.push([nm, group, R.length, key]);
  };
  for (const k of tabs) {
    if (k === "refs") { for (const r of D.refs) { const L = r?.data?.list; if (Array.isArray(L) && L.length) { const [a, b] = String(r.id).includes(":") ? String(r.id).split(":") : ["", String(r.id)];
        add("refs:" + r.id, "قائمة " + (BK342_REF[b] || b) + (a ? " " + (BK342_DEPT.get(a) || a) : ""), "القوائم المرجعية", L.map(x => typeof x === "object" ? x : { value:x })); } } continue; }
    const m = known.get(k); add(k, m?.n || k, m?.g || "أخرى", D[k]);
  }
  /* الفهرس */
  const total = idx.reduce((s, x) => s + x[2], 0), when = bk342Date(at || D?._meta?.at || new Date().toISOString());
  const top = [["نظام إنجاز | نسخة احتياطية شاملة"], [], ["تاريخ النسخة", when], ["الجهة", "قسم الجاليات"], ["عدد الأوراق", idx.length], ["عدد السجلات", total],
    ["ملاحظة", "لا تتضمن كلمات المرور ولا الأرقام السرية ولا الجلسات ولا الرموز. البيانات شخصية: تُحفظ في مكان آمن ولا تُرسل."], [],
    ["م", "الورقة", "القسم", "عدد السجلات"]];
  const aoa = top.concat(idx.map((x, i) => [i + 1, x[0], x[1], x[2]]));
  const ws = X.utils.aoa_to_sheet(aoa); const H0 = top.length - 1;
  ws["!merges"] = [{ s:{ r:0, c:0 }, e:{ r:0, c:3 } }, { s:{ r:6, c:1 }, e:{ r:6, c:3 } }];
  ws["!cols"] = [{ wch:16 }, { wch:30 }, { wch:24 }, { wch:14 }];
  ws["!rows"] = [{ hpt:34 }];
  ws.A1.s = { font:{ name:F, sz:16, bold:true, color:{ rgb:"0F5440" } }, alignment:{ horizontal:"center", vertical:"center", readingOrder:2 } };
  for (let i = 2; i <= 6; i++) { const a = "A" + (i + 1), b = "B" + (i + 1);
    if (ws[a]) ws[a].s = { font:{ name:F, sz:11, bold:true }, fill:{ patternType:"solid", fgColor:{ rgb:"EEF3F0" } }, alignment:{ horizontal:"right", readingOrder:2 }, border:BOX };
    if (ws[b]) ws[b].s = { font:{ name:F, sz:11, ...(i === 6 ? { color:{ rgb:"A63F33" } } : {}) }, alignment:{ horizontal:"right", wrapText:true, readingOrder:2 }, border:BOX }; }
  ws["!rows"][6] = { hpt:32 };
  for (let j = 0; j < 4; j++) { const a = X.utils.encode_cell({ r:H0, c:j }); ws[a].s = HEAD; }
  for (let i = H0 + 1; i < aoa.length; i++) for (let j = 0; j < 4; j++) { const a = X.utils.encode_cell({ r:i, c:j }); if (!ws[a]) continue; ws[a].s = { ...CELL(i % 2 === 0), alignment:{ horizontal:j === 1 || j === 2 ? "right" : "center", vertical:"center", readingOrder:2 } };
    if (j === 1) { ws[a].l = { Target:`#'${aoa[i][1]}'!A1`, Tooltip:"فتح الورقة" }; ws[a].s.font = { name:F, sz:10, color:{ rgb:"0F5440" }, underline:true }; } }
  wb.SheetNames.unshift("الفهرس"); wb.Sheets["الفهرس"] = ws;
  return { wb, total, sheets:idx.length };
}
const bk342Name = (at, ext) => `إنجاز - نسخة احتياطية - ${String(at || TODAY).slice(0, 10)}.${ext}`;
async function bk342Styled(){ if (!window.XLSX?.__styled) { await loadScript(BK342_STYLE); window.XLSX.__styled = true; } }
/* يستبدل الملف الخام القديم بالملف المنسّق، في التنزيل وفي OneDrive معًا */
bkBook = function(D){ return bk342Book(D, D?._meta?.at).wb; };
bkXlsx = async function(id){
  toast("جارٍ تجهيز ملف النسخة…");
  try { await bk342Styled(); } catch (_) { return toast("تعذّر تحميل مكتبة الإكسل، أعد المحاولة"); }
  const { data, error } = await bkGet(id); if (error) return writeFail(error);
  const r = bk342Book(data.data, data.at);
  window.XLSX.writeFile(r.wb, bk342Name(data.at, "xlsx"));
  toast(`نُزّلت النسخة: ${arCount(r.sheets, { one:"ورقة واحدة", two:"ورقتان", few:"أوراق", many:"ورقة", f:1 })}، ${arCount(r.total, { one:"سجل واحد", two:"سجلان", few:"سجلات", many:"سجلًا" })}`);
};
async function bk342Json(id){
  const { data, error } = await bkGet(id); if (error) return writeFail(error);
  const D = data.data || {}, counts = {};
  for (const [k, v] of Object.entries(D)) if (Array.isArray(v)) counts[k] = v.length;
  const blob = new Blob([JSON.stringify({ system:"إنجاز", dept:"قسم الجاليات", at:data.at, format:2, counts, data:D }, null, 1)], { type:"application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = bk342Name(data.at, "json"); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("نُزّل ملف الاسترجاع الكامل");
}
const bk342Size = b => !b ? "" : b >= 1048576 ? (b / 1048576).toFixed(1) + " م.ب" : Math.max(1, Math.round(b / 1024)) + " ك.ب";
const BK342_IN = ["الأنشطة والتصاريح والحجوزات", "الخطباء والخطب والمكافآت", "الجاليات والمنسقون والمساجد وحسابات البوابة", "كتب وثيقة ومتابعتها", "المهام والملاحظات", "الإعدادات والصلاحيات وسجل التعديلات"];
const _vBackups342 = vBackups;
vBackups = function(){
  let h = _vBackups342();
  if (!S.bk) return h;
  const L = S.bk, last = L[0], fresh = last && (Date.now() - new Date(last.at)) < 36e5 * 30;
  const card = `<div class="panel bk342"><div class="bk342-top"><div class="bk342-st ${fresh ? "ok" : "warn"}"><b>${last ? (fresh ? "النسخ تعمل بانتظام" : "آخر نسخة قديمة") : "لا توجد نسخ بعد"}</b>
      <span>${last ? `آخر نسخة: <span class="num">${esc(fmtTime(last.at))}</span>${last.bytes ? ` · <span class="bk342-nw">الحجم ${esc(bk342Size(last.bytes))}</span>` : ""}` : "اضغط «نسخة احتياطية الآن»"}</span></div>
    <div class="bk342-n"><b class="num">${L.length}</b><span>نسخة محفوظة</span></div></div>
    <div class="bk342-in"><b>تشمل كل بيانات العمل:</b> ${BK342_IN.map(x => `<span class="chip">${x}</span>`).join("")}</div>
    <p class="bk342-out">لا تشمل كلمات المرور ولا الأرقام السرية ولا الجلسات. ملف الإكسل مرتّب بفهرس وأوراق بأسماء عربية، وملف JSON للاسترجاع الكامل.</p></div>`;
  h = h.replace(`<div class="toolbar"><span class="count">نسخة احتياطية تلقائية`, card + `<div class="toolbar"><span class="count">نسخة احتياطية تلقائية`);
  h = h.replace(/(<button type="button" class="btn" data-bkxl="(\d+)">)[\s\S]*?<\/button>/g, (m, a, id) => `<span class="bk342-acts"><button type="button" class="btn" data-bkxl="${+id}">${icon("i-down")} إكسل مرتّب</button><button type="button" class="btn btn-ghost" data-bkjs="${+id}">JSON كامل</button></span>`);
  h = h.replace(/(<span class="t num">)([^<]*)(<\/span>)/g, (m, a, t, c) => { const b = L.find(x => fmtTime(x.at) === t); return b?.bytes ? `<span class="t num">${esc(t)}</span> <span class="muted bk342-sz">${esc(bk342Size(b.bytes))}</span>` : m; });
  /* الترتيب: الحالة والنسخ أولًا، والأدوات الإضافية (OneDrive، نسختي، المفاتيح، صحة النظام) في قسم مطوي تحتها */
  const t = document.createElement("div"); t.innerHTML = h;
  const c342 = t.querySelector(".bk342"); if (!c342) return h;
  const kids = [...t.children], i = kids.indexOf(c342), main = kids.slice(i), more = kids.slice(0, i);
  return main.map(e => e.outerHTML).join("") + (more.length ? `<details class="bk342-more"${S.bk342More ? " open" : ""}><summary>أدوات إضافية: OneDrive، نسخة بياناتي، صحة النظام</summary>${more.map(e => e.outerHTML).join("")}</details>` : "");
};
document.addEventListener("click", ev => { const b = ev.target.closest("[data-bkjs]"); if (b) { ev.preventDefault(); bk342Json(+b.dataset.bkjs); } });
document.addEventListener("toggle", ev => { if (ev.target?.classList?.contains("bk342-more")) S.bk342More = ev.target.open; }, true);

/* add400 (COH-1، 11/12/2026): مصدر واحد مشترك للقيم المكرَّرة في الواجهة — قاعدة عامة لا ترقيع.
   تعديل القيمة هنا يسري تلقائيًا على كل الشاشات التي تستهلكها.
   لا يكتب ولا يعتمد ولا يغيّر أي بيانات؛ عرض فقط. */

/* ---- أفعال سجل التدقيق: المصدر الوحيد للتسمية واللون (ok/gold/bad) في كل الشاشات ----
   كانت مكرَّرة في النواة (vAudit)، والرئيسية (add)، وملخص التدقيق (add59)، والخط الزمني (add234)
   باختلاف في التسمية (INSERT: «إضافة» مقابل «إنشاء»)؛ وُحِّدت هنا. */
const AX_LABEL = { INSERT: ["إضافة", "ok"], UPDATE: ["تعديل", "gold"], DELETE: ["حذف", "bad"] };
const AX_TXT = Object.fromEntries(Object.entries(AX_LABEL).map(([k, v]) => [k, v[0]]));
const axLabel = a => (AX_LABEL[a] || [a, ""])[0];
const axColor = a => (AX_LABEL[a] || ["", ""])[1];

/* ---- الوقت بتوقيت الكويت، نظام 12 ساعة، أرقام لاتينية وص/م ----
   مصدر واحد لتفضيل المالك (Asia/Kuwait، 12 ساعة). يقبل Date أو نصًّا زمنيًّا أو مللي-ثانية.
   كانت صيغة toLocaleTimeString نفسها مكرَّرة حرفيًّا في add25/26/57/59/220. */
const kwClock = v => {
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d) ? "" : d.toLocaleTimeString("ar-KW-u-nu-latn", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kuwait" });
};

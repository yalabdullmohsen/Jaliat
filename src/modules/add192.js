/* ================= v192 (JL-COMM-DUP): منع تكرار الجالية باسم شبه مطابق (طلب يوسف 1/12/2026)
   كانت «نيبالية - محفوظ الرحمن» مكررة عن «النيبالية - محفوظ الرحمن» فانقسمت أنشطتها ومنسقها بين بطاقتين.
   عند حفظ قائمة الجاليات: إن ظهر اسم جديد يطابق اسمًا موجودًا بعد تجاهل «ال» والمسافات والشرطات وصور الألف، يُرفض الحفظ برسالة واضحة. ================= */
const commKey192 = s => norm(String(s || "")).replace(/[\s\-–—_ـ.]/g, "").replace(/^ال/, "");
const _ref192 = T.ref;
T.ref = async function(r, list){
  if (r === "comms" && Array.isArray(list)) { const old = new Set((S.comms || []).map(c => c.name)), seen = new Map();
    for (const c of list) { const k = commKey192(c?.name); if (!k) continue; const o = seen.get(k);
      if (o && o !== c.name && (!old.has(c.name) || !old.has(o))) throw new Error(`الجالية «${c.name}» موجودة باسم «${o}»، عدّل الموجودة بدل إضافة جديدة`);
      if (!o) seen.set(k, c.name); } }
  return _ref192.call(this, r, list); };

/* ================= v203 (JL-COURSE، طلب يوسف 07/12/2026): «عند إصدار تصاريح لأكثر من شيخ في نفس المكان يظهر تعارض،
   وخلِّ التصريح فيه أكثر من 5 أسماء عادي، لأنهم كلهم في الدورة».
   الدورة = أكثر من شيخ في المسجد نفسه وبالوقت نفسه، من الجالية نفسها أو بكتاب الموافقة نفسه. هذه ليست تعارضًا.
   1) قاعدة التعارض: أنشطة الدورة الواحدة لا تتعارض مع بعضها (التعارض الحقيقي: جالية أخرى في المسجد نفسه بالوقت نفسه).
   2) تصريح واحد للدورة: فتح «إصدار تصريح» لأي شيخ فيها يكتب أسماء كل مشايخها في التصريح نفسه (بلا حد لعدد الأسماء)،
      وبقية أنشطة الدورة تُحسب «صدر لها تصريح» فلا تبقى في «تحتاج تصريح»، والإصدار الجماعي يصدر تصريحًا واحدًا لكل دورة.
   3) قراءة الكتاب: صفوف الكتاب لنفس المسجد والوقت تُجمع في تصريح واحد بكل الأسماء.
   4) نص التصريح: «لأصحاب الفضيلة المشايخ» حين يكون فيه أكثر من اسم. ================= */
const crsSame = (a, b) => !!(a && b && a.id !== b.id && a.mosque && a.mosque === b.mosque && ((a.doc && a.doc === b.doc) || (a.comm && a.comm === b.comm)));
const crsOverlap = (a, b) => !(a.start && b.end && a.start > b.end) && !(b.start && a.end && b.start > a.end)
  && (a.daily || b.daily || (a.days || []).some(d => (b.days || []).includes(d))) && (!a.sl || !b.sl || (a.sl[0] < b.sl[1] && b.sl[0] < a.sl[1]));
const crsLive = e => e && !["ملغى", "مكتمل"].includes(e.status);
/* 1) التعارض */
/* v786: تعارض حسمه موظف («المسجد يتسع» أو «مسجدان مختلفان») لا يعود، إلا إن تغيّر مسجد أحد النشاطين أو يومه أو وقته */
const cfSide = e => [e.id, e.mosque, e.daily ? "يوميًا" : [...(e.days || [])].sort().join(), e.time || ""].join("|"), cfSig = (a, b) => [cfSide(a), cfSide(b)].sort().join("~");
const cfDone = (a, b) => [...(a.cfok || []), ...(b.cfok || [])].some(x => x.k === cfSig(a, b));
function clash(a, b){ if (!a || !b || !mosKin(a.mosque, b.mosque)) return null; if (crsOverlap(a, b) && (crsSame(a, b) || a.mosque !== b.mosque && (a.comm && a.comm === b.comm || a.doc && a.doc === b.doc))) return null; const k = clashBase(a, b); return k && (a.cfok || b.cfok) && cfDone(a, b) ? null : k; }
/* أنشطة الدورة نفسها (مع النشاط نفسه)، مرتبة برقمها */
function crsGroup(e){ if (!e?.mosque) return e ? [e] : []; return [e, ...S.E.filter(o => crsLive(o) && crsSame(e, o) && crsOverlap(e, o))].sort((a, b) => (+a.n || 0) - (+b.n || 0)); }
const crsNames = L => [...new Set(L.flatMap(e => String(e.lect || "").split(/\s*\/\s*|\s+و\s+(?=\S)/).map(x => x.trim()).filter(Boolean)))];
/* التصاريح السارية بحسب مسجد نشاطها: تُبنى مرة لكل قائمة، بدل المرور على كل التصاريح لكل نشاط */
let CRSP = null; function crsPermits(){ if (CRSP?.L === S.permits && CRSP.E === S.byId && CRSP.n === S.permits.length && CRSP.d === TODAY) return CRSP.m; const m = new Map();
  for (const p of S.permits) { if (p.revoked || (p.until && p.until < TODAY) || !p.act_id) continue; const k = S.byId?.get?.(p.act_id)?.mosque; if (k) m.has(k) ? m.get(k).push(p) : m.set(k, [p]); } CRSP = { L:S.permits, E:S.byId, n:S.permits.length, d:TODAY, m }; return m; }
/* نشاط مغطّى بتصريح صدر لدورته ويذكر اسم شيخه */
function crsCovered(e){ const keys = (e.names || []).length ? e.names : lectNames(e.lect || ""); if (!keys.length) return false;
  return (crsPermits().get(e.mosque) || []).some(p => { if (p.revoked || p.act_id === e.id) return false; const a = S.byId?.get?.(p.act_id);
    if (!a || !crsSame(a, e) || !crsOverlap(a, e)) return false; const sk = nkey(p.data?.sheikh || ""); return keys.some(k => k && sk.includes(k)); }); }
/* 2) تصريح واحد بكل أسماء الدورة */
hookOn("permitForm", (r, p, g) => {
  try { const e = S.form?.kind === "permit" && !S.form.edit && S.form.act ? S.byId.get(S.form.act) : null; if (!e || apprOf(e).k === "no") return r;
    /* الكتاب هو الأصل: لا يُكتب مع زملائه من استثنته الجهة، ولا من لم تصل موافقته أو انتهت */
    const crsWhy = o => { const a = apprOf(o); return a.k === "no" ? "استثنته الجهة" : o.id === e.id || o.doc && o.doc === e.doc ? "" : a.k !== "ok" ? "لم تصل موافقته" : pauHeldOf(o.id, o.doc) ? "لم ترجع موافقته رسميًا" : a.end && a.end < TODAY ? "انتهت موافقته" : ""; };
    const all = crsGroup(e).filter(o => o.id === e.id || !crsCovered(o)), G = all.filter(o => !crsWhy(o));
    S.form.held = { act:e.id, t:all.filter(crsWhy).map(o => `${o.lect || "#" + o.n} (${crsWhy(o)})`).join("، ") };   /* يظهر في بطاقة المراجعة (add91) */
    if (G.length < 2) return r;
    const names = crsNames(G), f = $("#p-sheikh"); if (f && !f.readOnly && names.length > 1) { f.value = names.join(" و "); f.classList.add("pr-filled"); f.dispatchEvent(new Event("input", { bubbles:true })); }
    f?.closest(".fld")?.insertAdjacentHTML("afterend", `<div class="check crs-note"><b>دورة واحدة: ${esc(arCount(names.length, "محاضر"))} في تصريح واحد</b><span>أنشطة الدورة نفسها (المسجد والوقت نفساهما${e.doc ? "، الموافقة " + esc(e.doc) : ""}): ${G.map(o => "#" + o.n).join("، ")}. ليست تعارضًا، وتُحسب كلها صدر لها تصريح.</span></div>`); } catch (e) { logErr("add203:29", e); }
  return r; }, "add203:permitForm");
/* الإصدار الجماعي: تصريح واحد لكل دورة */
const crsDedupe = ids => { const seen = new Set(); return ids.filter(id => { const e = S.byId.get(id); if (!e) return true; const k = crsGroup(e)[0].id; if (seen.has(k)) return false; seen.add(k); return true; }); };
function piBulkRun(ids){ return piBulkRun0.call(this, crsDedupe(ids || [])); }
function piBulkPreview(ids){ return piBulkPreview0.call(this, crsDedupe(ids || [])); }
if (typeof pWqItems === "function") {  }
/* دروس الدورة الواحدة في المسجد نفسه تصريح واحد (pWqItems) */
function crsMerge(L, w){ const seen = new Set(), out = [];
  for (const it of L) { if (it.e) { const k = crsGroup(it.e)[0].id; if (seen.has(k)) continue; seen.add(k); out.push(it); continue; }
    const a = it.a, k = [it.w?.no, a?.mosque || a?.mosRaw, (a?.days || []).join(","), a?.time].join("|"), prev = out.find(x => x.k === k);
    if (prev && a?.lect) { prev.a = { ...prev.a, lect:[...new Set([...String(prev.a.lect || "").split(" / "), ...String(a.lect).split(" / ")].filter(Boolean))].join(" / ") }; continue; }
    out.push({ ...it, k }); }
  return out; }

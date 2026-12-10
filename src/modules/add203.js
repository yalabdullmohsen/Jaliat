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
const _clash203 = clash;
clash = function(a, b){ if (crsSame(a, b) && crsOverlap(a, b)) return null; return _clash203(a, b); };
/* أنشطة الدورة نفسها (مع النشاط نفسه)، مرتبة برقمها */
function crsGroup(e){ if (!e?.mosque) return e ? [e] : []; return [e, ...S.E.filter(o => crsLive(o) && crsSame(e, o) && crsOverlap(e, o))].sort((a, b) => (+a.n || 0) - (+b.n || 0)); }
const crsNames = L => [...new Set(L.flatMap(e => String(e.lect || "").split(/\s*\/\s*|\s+و\s+(?=\S)/).map(x => x.trim()).filter(Boolean)))];
/* نشاط مغطّى بتصريح صدر لدورته ويذكر اسم شيخه */
function crsCovered(e){ const keys = (e.names || []).length ? e.names : lectNames(e.lect || ""); if (!keys.length) return false;
  return S.permits.some(p => { if (p.revoked || (p.until && p.until < TODAY) || !p.act_id || p.act_id === e.id) return false; const a = S.byId?.get?.(p.act_id);
    if (!a || !crsSame(a, e) || !crsOverlap(a, e)) return false; const sk = nkey(p.data?.sheikh || ""); return keys.some(k => k && sk.includes(k)); }); }
/* 2) تصريح واحد بكل أسماء الدورة */
const _permitForm203 = permitForm;
permitForm = function(p, g){ const r = _permitForm203.apply(this, arguments);
  try { const e = S.form?.kind === "permit" && !S.form.edit && S.form.act ? S.byId.get(S.form.act) : null; if (!e) return r;
    const G = crsGroup(e).filter(o => o.id === e.id || !crsCovered(o)); if (G.length < 2) return r;
    const names = crsNames(G), f = $("#p-sheikh"); if (f && !f.readOnly && names.length > 1) { f.value = names.join(" و "); f.classList.add("pr-filled"); f.dispatchEvent(new Event("input", { bubbles:true })); }
    f?.closest(".fld")?.insertAdjacentHTML("afterend", `<div class="check crs-note"><b>دورة واحدة: ${names.length} مشايخ في تصريح واحد</b><span>أنشطة الدورة نفسها (المسجد والوقت نفساهما${e.doc ? "، الموافقة " + esc(e.doc) : ""}): ${G.map(o => "#" + o.n).join("، ")}. ليست تعارضًا، وتُحسب كلها صدر لها تصريح.</span></div>`); } catch (e) { logErr("add203:29", e); }
  return r; };
const _permitNeeds203 = permitNeeds;
permitNeeds = function(){ const L = _permitNeeds203.apply(this, arguments), seen = new Set();
  return L.filter(x => { if (crsCovered(x.e)) return false; const G = crsGroup(x.e); if (G.length < 2) return true; const k = G[0].id; if (seen.has(k)) return false; seen.add(k); return true; }); };
/* الإصدار الجماعي: تصريح واحد لكل دورة */
const crsDedupe = ids => { const seen = new Set(); return ids.filter(id => { const e = S.byId.get(id); if (!e) return true; const k = crsGroup(e)[0].id; if (seen.has(k)) return false; seen.add(k); return true; }); };
if (typeof piBulkRun === "function") { const _pbr203 = piBulkRun; piBulkRun = function(ids){ return _pbr203.call(this, crsDedupe(ids || [])); }; }
if (typeof piBulkPreview === "function") { const _pbp203 = piBulkPreview; piBulkPreview = function(ids){ return _pbp203.call(this, crsDedupe(ids || [])); }; }
if (typeof pWqItems === "function") { const _pwi203 = pWqItems; pWqItems = function(w){ const L = _pwi203.apply(this, arguments), seen = new Set(), out = [];
  for (const it of L) { if (it.e) { const k = crsGroup(it.e)[0].id; if (seen.has(k)) continue; seen.add(k); out.push(it); continue; }
    const a = it.a, k = [it.w?.no, a?.mosque || a?.mosRaw, (a?.days || []).join(","), a?.time].join("|"), prev = out.find(x => x.k === k);
    if (prev && a?.lect) { prev.a = { ...prev.a, lect:[...new Set([...String(prev.a.lect || "").split(" / "), ...String(a.lect).split(" / ")].filter(Boolean))].join(" / ") }; continue; }
    out.push({ ...it, k }); }
  return out; }; }
/* 3) قراءة الكتاب بالذكاء الاصطناعي: صفوف المسجد والوقت نفسيهما تُجمع (اسم واحد يحمل كل المشايخ) */
if (typeof prRead === "function") { const _prRead203 = prRead; prRead = async function(){ await _prRead203.apply(this, arguments);
  if ((PR.items || []).length < 2) return; const key = x => [nkey(x.mosque || ""), nkey(x.area || ""), String(x.days || ""), x.from || "", nkey(x.prayer || ""), x.date || x.start || ""].join("|"), M = [];
  for (const x of PR.items) { const m = M.find(y => key(y) === key(x)); if (m) { const n = [...new Set([...String(m.sheikh || "").split(/\s+و\s+/), ...String(x.sheikh || "").split(/\s+و\s+/)].map(s => s.trim()).filter(Boolean))]; m.sheikh = n.join(" و "); } else M.push({ ...x }); }
  if (M.length === PR.items.length) return; PR.items = M; prFill(0); const box = $("#pr-items");
  if (box) { box.hidden = M.length < 2; box.innerHTML = M.length < 2 ? "" : `<span class="s">في الكتاب ${arCount(M.length, "درس")}، اختر الدرس:</span>${M.map((x, i) => `<button type="button" class="pr-i${i ? "" : " on"}" data-pri="${i}"><b>${esc(x.sheikh || "—")}</b><span>${esc(x.mosque || "")}${x.days ? " · " + esc(x.days) : ""}</span></button>`).join("")}`; }
  const st = $("#pr-st"); if (st) st.insertAdjacentHTML("beforeend", `<br><span class="s">جُمع مشايخ المسجد والوقت نفسيهما في تصريح واحد (دورة).</span>`); }; }

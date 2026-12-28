/* ================= بدائل التعارض: تُحسب هنا من بيانات المنصة بقاعدة التعارض نفسها (clash) =================
   وقت آخر في المسجد نفسه، أو مسجد آخر في المنطقة نفسها بالوقت نفسه. للعرض فقط: لا يتغير النشاط إلا بتعديل الموظف. */
function cfAlts(e){ const raw = S.acts.get(e.id); if (!raw) return [];
  const free = d => { const x = effAct("__alt", { ...raw, ...d }); return !S.E.some(o => o.id !== e.id && clash(x, o)); };
  const out = [];
  for (const t of TIMES) { if (t === raw.time || (t.includes("الجمعة") && !(raw.days || []).every(d => d === 5))) continue; if (free({ time:t })) out.push({ kind:"time", label:`الوقت: ${t} في المسجد نفسه`, v:{ time:t } }); if (out.length >= 3) break; }
  const m = mosBy[raw.mosque];
  if (m) for (const o of S.mosques) { if (o.id === m.id || o.area !== m.area) continue; if (free({ mosque:o.id })) out.push({ kind:"mosque", label:`المسجد: ${o.name} (${o.area}) بالوقت نفسه`, v:{ mosque:o.id } }); if (out.length >= 6) break; }
  return out; }
const cfAltBtn = id => `<div class="cf-alt"><button type="button" class="btn btn-ghost" data-cfalt="${esc(id)}">${ei("spark")}اعرض بدائل بلا تعارض</button><div class="cf-alt-o" hidden></div></div>`;
document.addEventListener("click", ev => { const t = ev.target.closest("[data-cfalt]"), e = t && S.byId.get(t.dataset.cfalt); if (!e) return; const L = cfAlts(e), o = t.nextElementSibling; o.hidden = false;
  o.innerHTML = L.length ? `<ul>${L.map(a => `<li>${esc(a.label)}</li>`).join("")}</ul>` : "لا وقت ولا مسجد قريب خالٍ من التعارض لهذا النشاط. راجع المنسق."; });

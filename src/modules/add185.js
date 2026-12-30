/* JL-HALLS (طلب يوسف 2026-11-28): كتب وثيقة عن حجز القاعات تُسجَّل تلقائيًا في «حجز القاعات» (wq_hall_sync في قاعدة البيانات).
   هنا لوحة «يحتاج مراجعة» في صفحة القاعات: ما لم يُفهم بثقة من الكتاب (قاعة خارج القائمة، لا وقت صريح، أكثر من قاعة…)،
   والتعارض مع حجز قائم (لم يُكتب فوقه). لكل بند: فتح الكتاب، وفتح الحجز المتعارض، و«تجاهل». */
const HREV = {
  /* البنود الظاهرة: غير المتجاهلة، التعارض أولًا ثم الأحدث (دالة صرفة تُختبر) */
  view(rows){ return (rows || []).filter(r => !r.dismissed)
    .sort((a, b) => (b.conflict_ids?.length ? 1 : 0) - (a.conflict_ids?.length ? 1 : 0) || String(b.no || "").localeCompare(String(a.no || ""))); },
  isConflict(r){ return !!(r && r.conflict_ids && r.conflict_ids.length); },
  /* JL-HALLS-3: حجوزات وثيقة مرتبة زمنيًا بالتاريخ ثم الوقت، وعلى كلٍّ علامة إن كان طرفًا في تعارض معروض للمراجعة */
  /* JL-HALLS-4: من اليوم وقادمًا فقط، والحجز من موافقة («مؤكد») فقط؛ «طلب بلا موافقة» و«منتهٍ» خارجها */
  timeline(bks, rows, today){ const conf = new Set((rows || []).filter(r => !r.dismissed).flatMap(r => r.conflict_ids || []));
    return (bks || []).filter(b => b.data && b.data.src === "watheqa" && !["طلب بلا موافقة", "منتهٍ"].includes(b.status) && (!today || String(b.day) >= today))
      .map(b => ({ ...b, conflict: conf.has(b.id) }))
      .sort((a, b) => String(a.day).localeCompare(String(b.day)) || String(a.t_from).localeCompare(String(b.t_from))); }
};
if (typeof module !== "undefined") module.exports = HREV;

let hrevLoad;   /* يعيد add468 القراءة بعد قرار لم يُسجَّل */
if (typeof window !== "undefined") {
  S.hrev = [];
  hrevLoad = async () => { if (!S.canWrite) return; const { data, error } = await sb.from("watheqa_hall_review").select("*").eq("dismissed", false); if (!error) S.hrev = data || S.hrev || []; };
    hookOn("vHalls", h => { const L = HREV.view(S.hrev); if (!S.canWrite) return h; if (!L.length) return hrevTimeline() + h;
    const row = r => `<div class="hl-i hrev-i"><span class="hl-t"><b>${esc(r.subj || "")}</b><span class="s">${esc(r.no || "")} · ${esc(r.reason)}</span></span>
      <span class="br-acts"><button type="button" class="btn btn-ghost" data-wq="${esc(r.doc_id)}">الكتاب</button>${(r.conflict_ids || []).map((id, i, all) => `<button type="button" class="btn btn-ghost" data-bk="${esc(id)}">الحجز المتعارض${all.length > 1 ? " " + (i + 1) : ""}</button>`).join("")}<button type="button" class="btn btn-ghost" data-hrev-x="${esc(r.doc_id)}">تجاهل</button></span></div>`;
    const nConf = L.filter(HREV.isConflict).length;
    return `<div class="panel hl-w hrev"><div class="panel-b"><div class="hl-h"><b>${ei("mail")}من وثيقة: يحتاج مراجعة</b><span class="chip warn">${L.length}${nConf ? ` · ${arCount(nConf, "تعارض")}` : ""}</span></div>
      <span class="s">موافقات لم يُسجَّل حجزها تلقائيًا لنقص في الوقت أو القاعة أو التاريخ، أو لتعارضها مع حجز مؤكد. سجّلها يدويًا أو تجاهلها.</span>
      <div class="hl-l">${capRows(L.map(row), 12)}</div></div></div>` + hrevTimeline() + h; }, "add185:vHalls");
  function hrevTimeline(){ const T = HREV.timeline(S.bks, S.hrev, TODAY); if (!T.length) return "";
    const st = b => b.status === "مؤكد" ? `<span class="chip ok">مؤكد</span>` : b.status === "ملغى" ? `<span class="chip">ملغى</span>` : `<span class="chip warn">مبدئي</span>`;
    return `<details class="panel hl-w"><summary class="panel-b"><span class="hl-h"><b>${ei("mail")}حجوزات من موافقات وثيقة (من اليوم وقادمًا)</b><span class="chip">${T.length}</span></span></summary><div class="hl-l">${T.map(b => `<button type="button" class="hl-i" data-bk="${esc(b.id)}"><span class="hl-t"><b>${esc(fmt(b.day))} · ${esc(bkSpan(b))} · ${esc(hallName(b.hall))}</b><span class="s">${esc(b.data.title || "")} · ${esc((b.data.watheqa_docs || []).join("، "))}</span></span>${st(b)}${b.conflict ? `<span class="chip warn">تعارض</span>` : ""}</button>`).join("")}</div></details>`; }
  hookOn("boot9", bootLate(() => { hrevLoad().then(() => { if (S.view === "halls" && $("#drawer").hidden) render(); }); }), "add185:_boot9h185");
  document.addEventListener("click", async ev => { const b = ev.target.closest("[data-hrev-x]"); if (!b) return; ev.preventDefault();
    const id = b.dataset.hrevX; const { error } = await dbHit(sb.from("watheqa_hall_review").update({ dismissed:true, updated_at:new Date().toISOString() }).eq("doc_id", id));
    if (error) return writeFail(error);
    S.hrev = S.hrev.filter(r => r.doc_id !== id); render(); toast("تُجوهل البند"); });
}

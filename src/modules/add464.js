/* ================= v786 (طلب يوسف 28/12/2026): «حلقات التحفيظ» =================
   صفحة واحدة لحلقات تحفيظ القرآن: الحالية منها، وما ينقصه تصريح أو يقترب انتهاؤه، وكتبها التي تنتظر الرد.
   المصدر الأنشطة والكتب نفسها (العنوان فيه «تحفيظ»)، فلا سجل ثانٍ يتأخر عن الأصل. */
TITLES.halaqat = "حلقات التحفيظ";
const HLQ_RX = /تحفيظ/, isHalaqa = e => HLQ_RX.test(`${e.type || ""} ${e.title || ""}`);
const hlqLetters = () => { const rep = wqIndex(); return (S.wq || []).filter(w => wqDir(w) === "out" && HLQ_RX.test(w.subj || "") && !/مسابق/.test(w.subj)).map(w => ({ w, st:wqState(w, rep) })).sort((a, b) => wqDate(b.w).localeCompare(wqDate(a.w))); };
const HLQ_F = [["", "الحالية", e => e.now], ["noperm", "بلا تصريح", e => e.now && !hlqPermit(e)], ["soon", "تنتهي قريبًا", e => e.now && e.end && diffDays(TODAY, e.end) <= 45], ["off", "المنتهية والملغاة", e => !e.now]];
const hlqPermit = e => S.permits.find(p => p.act_id === e.id && !p.revoked && (!p.until || p.until >= TODAY));
function hlqRow(e){ const p = hlqPermit(e);
  return `<button type="button" class="li" data-open="act:${esc(e.id)}"><span class="li-m"><span class="t">${esc(e.mosName || "مسجد غير محدد")}</span>${e.area ? `<span class="s nw"> · ${esc(e.area)}</span>` : ""}<span class="s hlq-s">${esc([daysText(e), e.time, e.lect, e.comm].filter(x => x && x !== "—").join(" · "))}</span><span class="s hlq-s">${e.end ? `الموافقة حتى ${esc(fmt(e.end))}` : "بلا تاريخ انتهاء"}${p ? ` · تصريح ${esc(p.no)}` : ""}</span></span>` + (p || !e.now ? stChip(e.st) : `<span class="chip warn">بلا تصريح</span>`) + `</button>`; }
function vHalaqat(){
  const A = S.E.filter(isHalaqa), cur = HLQ_F.some(x => x[0] === S.f.hlq) ? S.f.hlq : "", L = A.filter(HLQ_F.find(x => x[0] === cur)[2]), W = hlqLetters(), wait = W.filter(x => !x.st[2]);
  return `<div class="av-bar" role="group" aria-label="حلقات التحفيظ">${HLQ_F.map(([k, t, f]) => `<button type="button" class="av-f${k === cur ? " on" : ""}" data-avst="hlq:${k}" aria-pressed="${k === cur}">${esc(t)} <b class="num">${A.filter(f).length}</b></button>`).join("")}</div>
    <div class="toolbar">${S.canWrite ? `<button type="button" class="btn btn-primary" data-hlqnew>${icon("i-plus")}إضافة حلقة</button>` : ""}<span class="count">${arCount(L.length, "حلقة")}</span></div>
    <div class="panel"><div class="panel-b list hlq">${L.map(hlqRow).join("") || `<div class="empty">لا توجد حلقات هنا.</div>`}</div></div>
    ${W.length ? `<div class="panel"><div class="panel-h"><h3>كتب حلقات التحفيظ</h3><span class="chip${wait.length ? " gold" : ""}">${wait.length ? `${wait.length} بانتظار الرد` : "وصل رد الكل"}</span></div><div class="panel-b list hlq">${W.map(({ w, st }) => `<button type="button" class="li" data-open="wq:${esc(w.id)}"><span class="li-m"><span class="t">${esc(w.subj)}</span><span class="s hlq-s">${esc(w.no || "بلا رقم")} · ${esc(fmt(wqDate(w)))}</span></span><span class="chip ${esc(st[1])}">${esc(st[0])}</span></button>`).join("")}</div></div>` : ""}`; }
pageOn("halaqat", { when:() => !dpOnly(), ready:true, draw:() => vHalaqat() });
document.addEventListener("click", ev => { if (ev.target.closest("[data-hlqnew]")) actForm(undefined, { type:"درس ديني", title:"حلقة تحفيظ القرآن الكريم", status:"مجدول" }); });
hookOn("palAll", A => { A.unshift({ g:"إجراءات", t:"حلقات التحفيظ", s:"", ic:"i-book", run:() => go("halaqat"), txt:"حلقات تحفيظ القرآن حلقة" }); return A; }, "add464:pal");

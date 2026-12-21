/* ================= v28: «تذكير التجديد»، approvals ending soon → the coordinator, a ready WhatsApp message, one tap ================= */
Object.assign(TITLES, { renew:"تذكير التجديد" });
S.renewLog = []; S.renewDays = WARN_DAYS;
async function loadRenew(){ const { data } = await sbAll("renew_reminders", { order:[["sent_at", false]] }); S.renewLog = data || []; }
const renewSent = no => S.renewLog.find(r => r.doc_no === no);
function renewList(){
  const lim = addDays(TODAY, +S.renewDays);
  return S.docs.filter(d => d.end && d.end >= addDays(TODAY, -7) && d.end <= lim).map(d => {
    const acts = S.E.filter(e => e.doc === d.no && !["ملغى", "مكتمل"].includes(e.status));
    const comm = d.comm || acts[0]?.comm || "";
    const coords = coFor(comm, acts);
    return { d, acts, comm, coords, left:diffDays(TODAY, d.end) };
  }).filter(x => x.acts.length || x.coords.length).sort((a, b) => a.d.end.localeCompare(b.d.end));
}
function renewMsg(x, c){
  const actsTxt = x.acts.slice(0, 12).map((e, i) => `${i + 1}) ${e.type || "درس"}، ${e.mosName || ""}${e.area ? " (" + e.area + ")" : ""}، ${daysText(e)} ${e.time || ""}${e.lect ? "، " + e.lect : ""}`).join("\n");
  const when = x.left < 0 ? `انتهت بتاريخ ${fmt(x.d.end)}` : x.left === 0 ? `تنتهي اليوم ${fmt(x.d.end)}` : `تنتهي بتاريخ ${fmt(x.d.end)} (${arIn(x.left)})`;
  let m = `السلام عليكم ورحمة الله وبركاته\n${c ? `الأخ الفاضل / ${c.name}${c.role ? "، " + c.role : ""} الجالية ${commBase(x.comm)}` : `منسق الجالية ${commBase(x.comm)}`}\n\nنود إفادتكم بأن موافقة الأنشطة الدينية رقم (${x.d.no}) ${when}${x.acts.length ? `، وتشمل:\n${actsTxt}` : "."}\n\nللاستمرار في إقامة الأنشطة دون انقطاع، نأمل التكرم بإرسال طلب التجديد قبل تاريخ الانتهاء، مع بيان أي تعديل على المساجد أو المحاضرين أو الأوقات.\n\nوجزاكم الله خيرًا${SIGN}`;
  const u = portalURL(x.comm); if (u) m = m.replace(/\n\nوجزاكم الله خيرًا/, `\n\nلتقديم طلب التجديد مباشرة:\n${u}\n\nوجزاكم الله خيرًا`);
  return u ? `${m}\n\nللرد بضغطة واحدة (نستمر أو لا نستمر):\n${u}` : m;
}
var vRenew;
async function renewSend(no, i, copyOnly){
  const x = renewList().find(y => y.d.no === no); if (!x) return; const c = x.coords[+i]; const msg = renewMsg(x, c);
  if (copyOnly) { const ok = await cpCopy(msg); return toast(ok ? "نُسخت الرسالة" : "تعذّر النسخ"); }
  waOpen(c?.phone || "", msg);
  const { data } = await sb.from("renew_reminders").insert({ doc_no:no, doc_end:x.d.end, phone:c?.phone || "", coord:c?.name || "", sent_by:S.me.id }).select().single();
  if (data) { S.renewLog = [data, ...S.renewLog]; if (S.view === "renew" && $("#drawer").hidden) render(); }
}
let rnCh = null;
hookOn("boot9", () => { loadRenew().then(() => { if (rnCh) sb.removeChannel(rnCh); rnCh = sb.channel("rn").on("postgres_changes", { event:"INSERT", schema:"public", table:"renew_reminders" }, p => { if (!S.renewLog.some(r => r.id === p.new.id)) S.renewLog = [p.new, ...S.renewLog]; if (S.view === "renew" && $("#drawer").hidden) render(); }).subscribe(); if (S.view === "renew") render(); }); }, "add28:_boot9r28");
hookOn("priorities", P0 => { const P = P0; const L = renewList().filter(x => !renewSent(x.d.no) && x.left <= 14 && x.coords.length); if (L.length) P.push({ w:93, k:"warn", t:`${arCount(L.length, "موافقة")} تنتهي قريبًا ولم يُذكَّر منسقها`, s:L.slice(0, 3).map(x => x.comm).join("، "), act:{ go:"renew", l:"تذكير بالواتساب" } }); return P.sort((a, b) => b.w - a.w); }, "add28:_prio28");
const _answer28 = answer;
answer = function(q){ const t = norm(q); if (/تجديد|تنتهي|ينتهي|انتهاء/.test(t) && /تذكير|منسق|ارسل|رساله|رسالة|واتس/.test(t)) { const L = renewList(); return { title:`موافقات تنتهي قريبًا (${L.length})`, items:L.map(x => ({ t:`${x.comm}، ${x.d.no}`, s:`تنتهي ${fmt(x.d.end)}${renewSent(x.d.no) ? " · ذُكِّر ✓" : " · لم يُذكَّر"}`, go:"renew" })), extra:"افتح «تذكير التجديد» وأرسل لكل منسق بضغطة." }; } return _answer28(q); };
hookOn("palAll", A0 => { const A = A0; A.unshift({ g:"إجراءات", t:"تذكير المنسقين بانتهاء الموافقات (واتساب)", s:"", ic:"i-wa", run:() => go("renew"), txt:"تذكير تجديد انتهاء موافقة منسق واتساب" }); return A; }, "add28:_palAll28");
document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t || S.view !== "renew") return; const D = t.dataset;
  if (D.rndays) { S.renewDays = +D.rndays; return render(); }
  if (D.rnsend) return renewSend(D.rnsend, D.rni);
  if (D.rncopy) return renewSend(D.rncopy, D.rni, true);
});

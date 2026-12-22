/* ================= v26: every release becomes «جديد» automatically + «سجل التحديثات» ================= */
/* CHANGELOG is injected at build time from the release history: [id, iso date, title] */
Object.assign(TITLES, { changes:"سجل التحديثات" });
const chDate = iso => String(iso).slice(0, 10);
/* v258: لا تُعلَّم أزرار القائمة بـ«جديد» عند كل تحديث؛ التحديثات في «سجل التحديثات» فقط */
/* رقم النسخة للمطورين؛ الموظف يقرأ ما تغيّر */
const clTitle = t => String(t).replace(/^(إنجاز )?v\d+: ?/, "");
function vChanges(){
  const L = (typeof CHANGELOG !== "undefined" ? CHANGELOG : []).filter(c => !/^(Merge|wip)/i.test(c[2]));
  const days = []; for (const c of L) { const d = chDate(c[1]); let g = days.find(x => x.d === d); if (!g) days.push(g = { d, items:[] }); g.items.push(c); }
  return `<div class="panel"><div class="panel-h"><h3>كل تحديثات «إنجاز»</h3><span class="s">${arCount(L.length, "تحديث")}</span></div><div class="panel-b cl">${days.map(g => `<div class="cl-d"><b>${g.d === TODAY ? "اليوم" : g.d === addDays(TODAY, -1) ? "أمس" : fmt(g.d)}</b>${g.items.map(c => { const k = "c-" + c[0], fresh = S.seen && !S.seen.has(k) && chDate(c[1]) >= addDays(TODAY, -21);
    return `<div class="cl-i"><i class="cl-dot"></i><span>${esc(clTitle(c[2]))}</span><time>${kwClock(c[1])}</time>${fresh ? `<span class="nf-b">جديد</span>` : ""}</div>`; }).join("")}</div>`).join("") || `<div class="empty">لا توجد تحديثات</div>`}</div></div>`;
}
const _render26 = render;
render = function(){ const r = _render26.apply(this, arguments); if (S.view === "changes" && S.seen) { const ks = (typeof CHANGELOG !== "undefined" ? CHANGELOG : []).map(c => "c-" + c[0]).filter(k => !S.seen.has(k)); if (ks.length) setTimeout(() => markSeen(ks), 1500); } return r; };
function nfCard(){ const h = nfCardBase(); return h ? h.replace('<button type="button" class="btn btn-ghost" data-nfall>', '<button type="button" class="btn btn-ghost" data-go="changes">كل التحديثات</button><button type="button" class="btn btn-ghost" data-nfall>') : h; };
hookOn("palAll", A0 => { const A = A0; A.push({ g:"إجراءات", t:"سجل التحديثات", s:"كل ما أُضيف وعُدّل في النظام", ic:"i-log", run:() => go("changes"), txt:"تحديثات جديد ما الجديد سجل" }); return A; }, "add26:_palAll26");
/* assistant knows the newest parts too */
const _answer26 = answer;
answer = function(q){ const t = norm(q); const R = (title, items, extra) => ({ title, items:items || [], extra:extra || "" });
  if (/رسائل|محادث|دردش/.test(t)) { const convs = [...new Set(S.chat.map(m => m.conv))].map(c => ({ c, n:chatUnread(c), last:S.chat.find(m => m.conv === c) })).filter(x => x.last);
    return R(`المحادثات (${chatUnreadAll()} غير مقروءة)`, convs.sort((a, b) => b.n - a.n).slice(0, 12).map(x => ({ t:`${chatName(peerOfConv(x.c))}${x.n ? `، ${x.n} جديدة` : ""}`, s:x.last.deleted ? "رسالة محذوفة" : x.last.body.slice(0, 80), open:`chat:${peerOfConv(x.c)}` }))); }
  if (/تحديث|جديد في|ما الجديد/.test(t)) return R("آخر تحديثات النظام", (typeof CHANGELOG !== "undefined" ? CHANGELOG : []).slice(0, 10).map(c => ({ t:clTitle(c[2]), s:fmt(String(c[1]).slice(0, 10)), go:"changes" })));
  return _answer26(q); };

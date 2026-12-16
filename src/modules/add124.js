/* ================= v102 (JL-AI 5): «✨ اسأل عن البيانات» — المساعد يختار استعلامًا معرّفًا مسبقًا، والجواب يُحسب هنا ================= */
/* لا SQL حر ولا وصول للقاعدة من المساعد: يرى أسماء الاستعلامات ومعاملاتها فقط، والحساب على بيانات الصفحة التي سمحت بها الصلاحيات. */

var qaBox;
const _vStats102 = vStats;
vStats = function(){ return (S.canWrite || S.me ? qaBox() : "") + _vStats102(); };
var qaAsk;
document.addEventListener("click", ev => { const t = ev.target.closest("[data-aiqa],[data-aiqago]"); if (!t) return;
  if (t.dataset.aiqa !== undefined) return qaAsk(t);
  const a = S.qaLast; if (!a) return; if (a.comm) { S.comm = a.comm; return go("comm"); } if (a.f) Object.assign(S.f, a.f); go(a.go); });
document.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target?.id === "ai-q" && !ev.isComposing) { ev.preventDefault(); qaAsk($("[data-aiqa]")); } });

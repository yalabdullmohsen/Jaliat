/* ================= v102 (JL-AI 5): «✨ اسأل عن البيانات» — المساعد يختار استعلامًا معرّفًا مسبقًا، والجواب يُحسب هنا ================= */
/* لا SQL حر ولا وصول للقاعدة من المساعد: يرى أسماء الاستعلامات ومعاملاتها فقط، والحساب على بيانات الصفحة التي سمحت بها الصلاحيات. */

var qaBox;
var qaAsk;
document.addEventListener("click", ev => { const t = ev.target.closest("[data-aiqa]"); if (!t) return; qaAsk(t); });
document.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target?.id === "ai-q" && !ev.isComposing) { ev.preventDefault(); qaAsk($("[data-aiqa]")); } });

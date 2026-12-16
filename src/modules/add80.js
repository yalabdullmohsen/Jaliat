/* ================= v80: إرفاق ملف (PDF أو صورة أو نص) في صفحة Copilot عبر الجسر ================= */
const CPA = { file:null, max:10 * 1024 * 1024 };
const _vCopilot80 = vCopilot;
vCopilot = function(){
  const h = _vCopilot80();
  if (!hasBridge() || brV() < 1.1) return h;
  const nm = CPA.file ? `${ei("paperclip")}${esc(CPA.file.name)} <button type="button" class="btn btn-ghost" data-cpa-x title="إزالة المرفق">✕</button>` : "";
  return h.replace('<span data-attslot></span>', `<label class="btn" title="أرفق ملفًا لـ Copilot (PDF أو صورة أو نص)">${icon("i-down")} ملف<input type="file" id="br-att" accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.md,.csv,image/*" hidden></label>`)
    .replace('<span class="s" id="br-st">', `<span class="s" id="br-attn">${nm}</span><span class="s" id="br-st">`);
};
document.addEventListener("change", ev => {
  const i = ev.target; if (!i || i.id !== "br-att") return;
  const f = i.files && i.files[0]; i.value = "";
  if (!f) return;
  if (f.size > CPA.max) return toast("الملف أكبر من 10 ميغابايت");
  CPA.file = f; if (S.view === "copilot") render();
});
document.addEventListener("click", ev => {
  if (!ev.target.closest("[data-cpa-x]")) return;
  CPA.file = null; if (S.view === "copilot") render();
});


/* ================= v327: حذف الجاليات المشتركة القديمة من القائمة (قرار يوسف 14/12/2026) =================
   الأسماء الست (السريلانكية، الغربية، الهندية الأوردية والتاميلية والتلغو والمليبارية) حُذفت من قائمة الجاليات
   ونُقلت إلى settings «comms_retired» وتُقرأ بالدالة comms_retired() (والنسخة الاحتياطية backup:comms:2026-12-14)، فلا تظهر في أي قائمة أو اختيار.
   ما بقي مسجّلًا عليها (أنشطة وموافقات وخطب) يوزَّع من «البيانات الناقصة ← توزيع على المنسقين» كما كان،
   والقائمة هنا في الذاكرة فقط (S.retired)، ولا تُحفظ أبدًا ضمن قائمة الجاليات. */
S.retired = null;
async function retiredLoad(){ if (S.retired) return; S.retired = [];
  try { const { data, error } = await sb.rpc("comms_retired"); if (error) throw error; S.retired = (Array.isArray(data) ? data : []).filter(c => c && c.name); } catch (e) { logErr("add327:load", e); }
  if (S.retired.length) render(); }
const retiredGroups = () => { if (!S.retired) { retiredLoad(); return []; } return S.retired; };
splitItems = function(){ const out = [];
  for (const g of retiredGroups()) {
    const docs = S.docs.filter(d => d.comm === g.name).map(d => ({ kind:"doc", key:d.no, g, title:`موافقة ${d.no}`, sub:d.subj || "", acts:S.E.filter(e => e.doc === d.no) }));
    const docActs = new Set(docs.flatMap(d => d.acts.map(e => e.id)));
    const loose = S.E.filter(e => e.comm === g.name && !docActs.has(e.id)).map(e => ({ kind:"act", key:e.id, g, title:`النشاط #${e.n}`, sub:`${e.type || ""} · ${e.mosName || ""}`, acts:[e] }));
    const kh = [...S.khatibs.entries()].filter(([, k]) => k.comm === g.name).map(([id, k]) => ({ kind:"kh", key:id, g, title:`خطبة جمعة، ${k.mosque || k.label || ""}`, sub:k.area || "", acts:[] }));
    out.push(...docs, ...loose, ...kh);
  } return out; };
/* حرية التوزيع (طلب يوسف 14/12/2026): بجانب أزرار المنسقين المقترحين، قائمة بكل الجاليات المعتمدة لاختيار أي جالية */
hookOn("afterRender:chain", function(){ if (!S.canWrite) return;
  document.querySelectorAll(".sp-b,.sp2-q").forEach(box => { if (box.querySelector(".sp-any")) return; const b0 = box.querySelector("[data-spk]"); if (!b0) return;
    const names = (S.comms || []).filter(c => !c.pending && c.name).map(c => c.name).sort((a, b) => a.localeCompare(b, "ar"));
    box.insertAdjacentHTML("beforeend", `<span class="sp-any"><select class="f" aria-label="اختر أي جالية معتمدة"><option value="">جالية أخرى…</option>${names.map(n => `<option>${esc(n)}</option>`).join("")}</select><button type="button" class="btn btn-primary" data-spk="${esc(b0.dataset.spk)}" data-spkey="${esc(b0.dataset.spkey)}" data-spc="" disabled>نقل</button></span>`); }); }, "add327:any");
document.addEventListener("change", ev => { const s = ev.target.closest && ev.target.closest(".sp-any select"); if (!s) return; const b = s.parentElement.querySelector("[data-spk]"); b.dataset.spc = s.value; b.disabled = !s.value; });

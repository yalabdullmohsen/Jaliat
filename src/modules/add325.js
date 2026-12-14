/* ================= v325: تصحيح الجالية الناقصة من «البيانات الناقصة» مباشرة (طلب يوسف 14/12/2026) =================
   - صف النشاط الذي ينقصه «الجالية» يعرض قائمة الجاليات المعتمدة فقط وزر «حفظ»، فيُصحَّح من مكانه بلا فتح النموذج.
   - الحفظ عبر assign_comm (يرفض أي جالية غير معتمدة في الخادم، ويسجّل المعدِّل).
   - قوائم اختيار الجالية في نموذج النشاط ونموذج المنسق تعرض الجاليات المعتمدة فقط؛ الجاليات المشتركة القديمة
     (pending) لا تظهر إلا إن كانت قيمة السجل الحالية، حتى لا يُعاد التسجيل عليها. */
const fxApproved = () => (S.comms || []).filter(c => !c.pending && c.name).map(c => c.name);
const fxCommSel = (id) => `<span class="fx2-q"><select class="f" data-fxc="${esc(id)}" aria-label="اختر الجالية المعتمدة"><option value="">اختر الجالية المعتمدة</option>${fxApproved().map(n => `<option>${esc(n)}</option>`).join("")}</select><button type="button" class="btn btn-primary" data-fxcs="${esc(id)}" disabled>حفظ</button></span>`;
const _vFix325 = vFix;
vFix = function(){ let h = _vFix325(); if (!S.canWrite || S.f.fixt === "split") return h;
  const need = new Set(fixRows().filter(r => r.kind === "act" && r.k.includes("comm")).map(r => String(r.key)));
  return h.replace(/<button type="button" class="btn[^"]*fx2-e" data-fxe="act" data-fxkey="([^"]+)"/g, (m, id) => need.has(id.replace(/&quot;/g, '"')) ? fxCommSel(id) + m : m); };
document.addEventListener("change", ev => { const s = ev.target.closest && ev.target.closest("[data-fxc]"); if (!s) return;
  const b = s.parentElement.querySelector("[data-fxcs]"); if (b) b.disabled = !s.value; });
document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest("[data-fxcs]"); if (!b) return;
  const id = b.dataset.fxcs, s = b.parentElement.querySelector("[data-fxc]"), comm = s && s.value; if (!comm) return;
  b.disabled = true; s.disabled = true;
  const { error } = await sb.rpc("assign_comm", { p_kind:"act", p_key:id, p_comm:comm });
  if (error) { b.disabled = false; s.disabled = false; return writeFail(error); }
  const a = S.acts.get(id); if (a) a.comm = comm; derive(); render(); toast(`✓ سُجّل النشاط على ${comm}`); });
/* قوائم الجالية في النماذج: المعتمدة فقط (مع إبقاء القيمة الحالية إن كانت قديمة) */
function fxPruneComm(sel){ const el = $(sel); if (!el) return; const pend = new Set((S.comms || []).filter(c => c.pending).map(c => c.name));
  [...el.options].forEach(o => { if (o.value && pend.has(o.value) && o.value !== el.value) o.remove(); }); }
const _actForm325 = actForm;
actForm = function(){ const r = _actForm325.apply(this, arguments); fxPruneComm("#f-comm"); return r; };
const _listForm325 = listForm;
listForm = function(){ const r = _listForm325.apply(this, arguments); fxPruneComm("#l-comm"); return r; };

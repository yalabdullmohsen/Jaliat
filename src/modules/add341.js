/* v352 (طلب يوسف 14/12/2026): زر «تم طلب التجديد» بجانب «فتح» و«نسخ كتاب» و«لا يرغب بالتجديد»
   في «طلبات البوابة» (تجديد موافقة وطلبات تجديد) وفي «تذكيرات المنسقين». للموظفين فقط: لا يصل المنسق ولا تراه البوابة.
   بعد الضغط يختفي البند من الشاشة. السجل في صف داخلي واحد بجدول الملاحظات (للموظفين فقط)، لا يظهر في شاشة الملاحظات. */
const RRM_ID = "sys:renew-requested";
const RRM = { marks:{} };
const rrmHas = k => !!RRM.marks[k];
const _putRow341 = putRow;
putRow = function(tbl, row){ if (tbl === "notes" && row && row.id === RRM_ID) { RRM.marks = { ...(row.data?.marks || {}) }; S.notes.delete(RRM_ID); return; } return _putRow341.apply(this, arguments); };
const rrmBtn = (k, label) => `<button type="button" class="btn btn-ghost rrm-b" data-rrm="${esc(k)}" data-rrmc="${esc(label || "")}" title="تم تأكيد الطلب، بانتظار موافقة إدارة المساجد">تم تأكيد الطلب</button>`;
/* kind: سبب إخفاء البند (الافتراضي «تم طلب التجديد»، وadd343 يستعمل «حذف من القائمة») */
async function rrmMark(k, comm, kind){
  const marks = { ...RRM.marks, [k]:{ at:new Date().toISOString(), by:S.me?.id || null, comm:comm || "", ...(kind ? { kind } : {}) } };
  const body = { title:"سجل داخلي: تم طلب التجديد (للموظفين فقط)", status:"مغلقة", sys:true, marks };
  await T.put("notes", RRM_ID, body); RRM.marks = marks; S.notes.delete(RRM_ID); if (!kind) await sent346Coord(k, true); }
/* تذكيرات المنسقين */
{ const _items = rtItems; rtItems = function(kind){ const L = _items(kind); return kind === "update" ? L : L.filter(x => !rrmHas("doc:" + x.d.no)); }; }
{ const _card = rtCard; rtCard = function(kind, x){ const h = _card(kind, x); if (kind === "update" || !S.canWrite) return h;
  return h.replace(/<div class="rt-more">/, m => m + rrmBtn("doc:" + x.d.no, x.d.comm)); }; }
/* طلبات البوابة: صفوف «تجديد موافقة» وطلبات «تجديد» */
function rrmKey(k, id){ if (k === "renew") return "doc:" + id; const r = (S.reqs || []).find(x => x.id === id); return r && r.data?.kind === "تجديد" ? "req:" + id : ""; }
hookOn("afterRender:chain", function(){
  const view=pinRenewView();
  pinRenewButtons().forEach(el => { const [k, id] = el.dataset.pin.split("|"), key = rrmKey(k, id); if (!key || !pinRenewRow(el,k,id,view)) return;
    const row = el.closest(".pin-r"); if (rrmHas(key)) { row?.remove(); return; }
    const box = el.parentElement; if (!box || box.querySelector("[data-rrm]") || !S.canWrite) return;
    const comm = (S.pin || []).find(x => x.k === k && String(x.id) === id)?.comm || "";
    const no = box.querySelector("[data-pinno]"); if (no) no.insertAdjacentHTML("beforebegin", rrmBtn(key, comm)); else box.insertAdjacentHTML("beforeend", rrmBtn(key, comm)); });
  if (S.pin && Object.keys(RRM.marks).length) { const n = S.pin.length; S.pin = S.pin.filter(x => !rrmHas(rrmKey(x.k, String(x.id)) || "_")); if (S.pin.length !== n && typeof pinBadge === "function") pinBadge(); }
}, "add341:rrm");
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-rrm]"); if (!t) return; ev.stopImmediatePropagation(); ev.preventDefault();
  if (!S.canWrite || t.disabled) return;
  const pin = t.closest(".pin-r")?.dataset.pin;
  if (pin) { const [k,id]=pin.split("|"); if (!pinRenewRow(t,k,id) || rrmKey(k,id)!==t.dataset.rrm) return; }
  else if (!t.closest(".rt-c")) return;
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; t.classList.add("rt-arm"); setTimeout(() => { if (t.isConnected && !t.disabled) { delete t.dataset.armed; t.textContent = "تم تأكيد الطلب"; t.classList.remove("rt-arm"); } }, 4000); return; }
  t.disabled = true; const key = t.dataset.rrm;
  try { await rrmMark(key, t.dataset.rrmc); } catch (e) { t.disabled = false; return writeFail(e); }
  t.closest(".pin-r")?.remove(); t.closest(".rt-c")?.remove();
  if (S.pin) { S.pin = S.pin.filter(x => rrmKey(x.k, String(x.id)) !== key); if (typeof pinBadge === "function") pinBadge(); }
  toast("تم تأكيد الطلب: انتقل إلى «المعاملات المؤكدة»، ويظهر للمنسق «جاري عمل اللازم»"); if ($("#drawer").hidden) render(); }, true);

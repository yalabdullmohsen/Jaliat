/* v352 (طلب يوسف 14/12/2026): زر «تم طلب التجديد» بجانب «فتح» و«نسخ كتاب» و«لا يرغب بالتجديد»
   في «طلبات البوابة» (تجديد موافقة وطلبات تجديد). للموظفين فقط: لا يصل المنسق ولا تراه البوابة.
   بعد الضغط يختفي البند من الشاشة. السجل في صف داخلي واحد بجدول الملاحظات (للموظفين فقط)، لا يظهر في شاشة الملاحظات. */
const RRM_ID = "sys:renew-requested";
const RRM = { marks:{} };
const rrmHas = k => !!RRM.marks[k];
const rrmBtn = (k, label) => `<button type="button" class="btn btn-ghost rrm-b" data-rrm="${esc(k)}" data-rrmc="${esc(label || "")}" title="استلمه القسم ورفعه للإدارة: ينتقل إلى «بانتظار الموافقة»">تم استلام الطلب</button>`;
/* kind: سبب إخفاء البند (الافتراضي «تم طلب التجديد»، وadd343 يستعمل «حذف من القائمة») */
/* سطر واحد لكل الموظفين: إن سبق زميل بعلامة أخرى يُعاد التطبيق فوق علامته، فلا تضيع */
async function rrmPut(change){
  for (let i = 0; ; i++) { const was = RRM.marks, marks = { ...was }; change(marks);
    try { await T.save("notes", RRM_ID, { marks:was }, { marks }); RRM.marks = marks; return; }
    catch (e) { if (e.gone) { const { error } = await sb.from("notes").insert({ id:RRM_ID, data:{ title:"سجل داخلي: تم طلب التجديد (للموظفين فقط)", status:"مغلقة", sys:true, marks } }); if (error) throw error; RRM.marks = marks; return; } if (e.code !== "ENJ409" || i > 3) throw e; } } }
async function rrmMark(k, comm, kind){
  await rrmPut(m => { m[k] = { at:new Date().toISOString(), by:S.me?.id || null, comm:comm || "", ...(kind ? { kind } : {}) }; }); if (!kind) await sent346Coord(k, true); }
hookOn("rtItems", (L, kind) => kind === "update" ? L : L.filter(x => !rrmHas("doc:" + x.d.no)), "add341:rtItems");
/* طلبات البوابة: صفوف «تجديد موافقة» وطلبات «تجديد» */
function rrmKey(k, id){ if (k === "renew") return "doc:" + id; const r = (S.reqs || []).find(x => x.id === id); return r && r.data?.kind === "تجديد" ? "req:" + id : ""; }
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-rrm]"); if (!t) return; ev.stopImmediatePropagation(); ev.preventDefault();
  if (!S.canWrite || t.disabled) return;
  const pin = t.closest(".pin-r")?.dataset.pin;
  if (pin) { const [k,id]=pin.split("|"); if (!pinRenewRow(t,k,id) || rrmKey(k,id)!==t.dataset.rrm) return; }
  else return;
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; t.classList.add("rt-arm"); setTimeout(() => { if (t.isConnected && !t.disabled) { delete t.dataset.armed; t.textContent = "تم استلام الطلب"; t.classList.remove("rt-arm"); } }, 4000); return; }
  t.disabled = true; const key = t.dataset.rrm;
  try { await rrmMark(key, t.dataset.rrmc); } catch (e) { t.disabled = false; return writeFail(e); }
  t.closest(".pin-r")?.remove();
  pinBadge();
  toast("تم استلام الطلب: انتقل إلى «بانتظار الموافقة»، ويظهر للمنسق «جاري عمل اللازم»"); if ($("#drawer").hidden) render(); }, true);

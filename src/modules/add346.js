/* add346 (v362): زر «تم استلام الطلب» على التجديد يُحفظ في السجل الداخلي (add341) وينقله إلى «بانتظار الموافقة» في «طلبات المنسقين» (add359)،
   ويرى المنسق في البوابة «جارٍ عمل اللازم» (renew_answers.staff_state). شاشة «المعاملات المؤكدة» كانت تكرر القسم نفسه فأُلغيت (v807). */
const SENT346_COORD = "جاري عمل اللازم";
/* صدرت تصاريح كتاب التجديد كلها: اكتمل. وما بقي منه درس يُراجع لا يُعد مكتملًا */
const sent346Done = k => { if (!k.startsWith("doc:")) return false; const w = sent443Letter(k, null); return !!w && S.permits.some(p => !p.revoked && p.data?.book?.no === w.no) && !(PAU.L || []).some(x => x.letter_id === w.id && ["review", "waiting"].includes(x.state)); };
/* حالة يراها المنسق: على رد «نعم» للموافقة نفسها */
async function sent346Coord(key, on){ if (!key.startsWith("doc:")) return;
  const { error } = await sb.from("renew_answers").update(on ? { staff_state:SENT346_COORD, staff_at:new Date().toISOString() } : { staff_state:null, staff_at:null }).eq("doc_no", key.slice(4)).eq("answer", "نعم");
  if (error) logErr("add346", error); }
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-sent346back]"); if (!t) return; ev.preventDefault();
  if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "اضغط مرة ثانية"; setTimeout(() => { if (t.isConnected && !t.disabled) { delete t.dataset.armed; t.textContent = "إرجاع"; } }, 4000); return; }
  t.disabled = true; const key = t.dataset.sent346back;
  try { await rrmPut(m => { delete m[key]; }); await sent346Coord(key, false); }
  catch (e) { t.disabled = false; return writeFail(e); }
  toast("أُرجع إلى «لم يُرد عليها»"); if (typeof pinLoad === "function") await pinLoad(); render(); });
/* الروابط والمفضلات القديمة إلى «المعاملات المؤكدة» تفتح «بانتظار الموافقة» (v807) */
pageOn("sent", { draw:() => { S.view = "inbox"; S.f.rqt = "بانتظار الموافقة"; queueMicrotask(render); return ""; } });

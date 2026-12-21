/* ================= v329: «إبلاغ المنسق» بخطوتين واضحتين ثم يختفي (طلب يوسف 14/12/2026) =================
   في كل مكان فيه إبلاغ المنسق (تأكيد استلام طلب البوابة، ورد وثيقة في الكتاب، وزر «أبلغ المنسق» في «المطلوب منك الآن»):
   1) زر الإبلاغ يفتح واتساب برسالة جاهزة ولا يعلّم شيئًا وحده.
   2) يظهر بعده زر واضح «✓ تم الإبلاغ»؛ الضغط عليه يسجّل الإبلاغ، ويختفي الصندوق نهائيًا ولا يظهر بعدها. */
/* 1) تأكيد استلام طلب البوابة */
const _reqForm329 = reqForm;
reqForm = async function(id){ await _reqForm329(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id) return;
  const box = document.querySelector(".drawer-b .rq-ack"), done = [...document.querySelectorAll(".drawer-b .check.ok")].find(x => /تم تأكيد استلام الطلب/.test(x.textContent));
  if (r.data?.ack) { done?.remove(); return; }
  if (box) box.innerHTML = `<b>بلّغ المنسق باستلام طلبه ${esc(rqNo(r))}</b><span>اضغط «إبلاغ المنسق» فتفتح رسالة واتساب جاهزة، وبعد الإرسال اضغط «تم الإبلاغ».</span>
    <span class="br-acts"><button type="button" class="btn btn-ok" data-rq2wa>${icon("i-wa")} إبلاغ المنسق</button><button type="button" class="btn btn-primary nt-done" data-rq2done hidden>✓ تم الإبلاغ</button><button type="button" class="btn btn-ghost" data-rq2done="other">أُبلغ بطريقة أخرى</button></span>`; };
async function rq2Wa(){ const r = await rqSave(true); if (!r) return; const f = rqRead(), list = f.phone ? [{ name:f.coord, phone:f.phone }] : coFor(f.comm);
  const reachable = list.filter(x => waNum(x.phone));
  if (!reachable.length) { const ok = await cpCopy(receiptText(r)); toast(ok ? "تعذّر فتح واتساب؛ نُسخ نص الإبلاغ" : "تعذّر فتح واتساب؛ أبْلغ المنسق داخل إنجاز"); return; }
  waPick(reachable, () => receiptText(r));
  ntShowDone(document.querySelector("[data-rq2done]:not([data-rq2done=other])")); }
async function rq2Done(via){ const r = S.reqs.find(x => x.id === S.form?.id); if (!r) return; const saved = await rqSave(true); if (!saved) return;
  const ack = { at:new Date().toISOString(), by:S.me.id, via }, data = { ...saved.data, ack }, st = saved.status === "جديد" ? "قيد المراجعة" : saved.status;
  const { error } = await sb.from("requests").update({ data, status:st }).eq("id", saved.id); if (error) return writeFail(error);
  Object.assign(saved, { data, status:st }); toast(`✓ تم إبلاغ المنسق باستلام الطلب ${rqNo(saved)}`); document.querySelector(".drawer-b .rq-ack")?.remove(); render(); }
/* زر «تم الإبلاغ» يظهر واضحًا بعد فتح واتساب */
function ntShowDone(b){ if (!b) return; b.hidden = false; b.classList.add("nt-pulse"); b.scrollIntoView({ block:"center", behavior:"smooth" }); }
/* 2) رد وثيقة داخل الكتاب: بعد الإبلاغ يختفي الصندوق كله */
const _wqNotifyBox329 = wqNotifyBox;
wqNotifyBox = function(w){ if (S.wqn.has(w.id)) return ""; return _wqNotifyBox329(w)
  .replace(/<button type="button" class="btn" data-wnmark="([^"]+)">✓ تم الإبلاغ \(أعلّمها أنا\)<\/button>/, `<button type="button" class="btn btn-primary nt-done" data-wnmark="$1">✓ تم الإبلاغ</button>`); };
/* 3) «المطلوب منك الآن»: بعد «أبلغ المنسق» يحل محله «✓ تم الإبلاغ»، والضغط عليه يُخفي الكتاب من القائمة */
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-wnq],[data-wnsend],[data-rq2wa],[data-rq2done]"); if (!t) return; const D = t.dataset;
  if (D.rq2wa !== undefined) return rq2Wa();
  if (D.rq2done !== undefined) { t.disabled = true; return rq2Done(D.rq2done === "other" ? "other" : "wa"); }
  if (D.wnsend !== undefined) return setTimeout(() => ntShowDone(document.querySelector("#wn [data-wnmark]")), 0);
  if (D.wnq) setTimeout(() => { if (!t.isConnected) return; t.outerHTML = `<button type="button" class="btn btn-primary nt-done nt-pulse" data-wnmk="${esc(D.wnq)}">✓ تم الإبلاغ</button>`; }, 0); }, true);

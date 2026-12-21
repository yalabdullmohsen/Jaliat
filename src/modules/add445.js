/* add445 (21/12/2026، ملاحظة يوسف على طلب استبدال الخطيب): صفحة الطلب أهدأ وأزرارها مفهومة، بلا تغيير في الصلاحيات أو الحفظ.
   1) الطلب المعاد بعد رفض: سطر واحد مطوي تحت الملخص بدل صندوق كامل فوقه.
   2) بطاقة قرار (استبدال، حجز، إيقاف) تكفي للإنهاء: لا يتكرر معها صندوق «تم عمل اللازم»، ولا صفوف مكررة (المنسق، الحالة، وتفاصيل الاستبدال في «ما يطلبه المنسق»)،
      والتنبيهات فيها أسطر قصيرة بدل صناديق.
   3) الأزرار بأسماء تقول ما تفعله، و«حفظ التعديلات» لا يظهر إلا عند فتح «تعديل بيانات الطلب». */
function rq445(b){ const box = b.querySelector(".rd5"); if (!box) return; const head = box.querySelector(".rd5-h");
  const qa = b.querySelector(".rqa"); if (qa && head) { const t = qa.querySelector(".sg-bh b")?.textContent || "", c = qa.querySelector(".sg-bh .chip"), d = document.createElement("details");
    d.className = "rd5-s rq445-prev"; d.innerHTML = `<summary><b>${esc(t)}</b>${c ? `<span class="chip ${esc([...c.classList].filter(x => x !== "chip").join(" "))}">${esc(c.textContent)}</span>` : ""}</summary>`;
    [...qa.children].filter(x => !x.matches(".sg-bh")).forEach(x => d.appendChild(x)); qa.remove(); head.after(d); }
  const dec = box.querySelector(".rd5-go .rn2,.rd5-go .ae354"); if (dec) { box.querySelectorAll(".rd5-go .rq-done").forEach(x => x.remove());
    dec.querySelectorAll(".rn2-dl > div").forEach(x => { if (/^(المنسق|الحالة)$/.test(x.querySelector("dt")?.textContent.trim() || "")) x.remove(); });
    dec.querySelectorAll(":scope > .check").forEach(x => { const t = [x.querySelector("b")?.textContent, x.querySelector("span")?.textContent].filter(Boolean).join(": "), ok = x.classList.contains("ok");
      if (ok && !x.querySelector("span")) { dec.querySelector(".rn2-h")?.insertAdjacentHTML("beforeend", `<span class="chip ok">${esc(x.textContent.trim())}</span>`); x.remove(); return; }
      const p = document.createElement("p"); p.className = "rq445-n" + (ok ? " ok" : x.classList.contains("bad") ? " bad" : " warn"); p.textContent = t; x.replaceWith(p); });
    /* بطاقة الاستبدال فيها المسجد والبديل وهاتفه والسبب: لا تتكرر في «ما يطلبه المنسق» (تبقى ملاحظاته) */
    if (dec.matches(".sb353")) { const w = box.querySelector('[data-rd5="what"]'); w?.querySelector(".rd5-acts")?.remove(); if (w && !w.querySelector(".rk-note,.btn,.tc340")) w.remove(); } }
  const ack = head?.querySelector('[data-rf340="ack"]'); if (ack) { ack.textContent = "إبلاغ المنسق بالاستلام"; if (dec) ack.classList.replace("btn-primary", "btn-ghost"); }
  box.querySelectorAll(".rq-done [data-rqdone],.rq-done .btn").forEach(x => { if (/^✓?\s*تم عمل اللازم$/.test(x.textContent.trim())) x.textContent = "إبلاغ المنسق: جارٍ العمل على طلبه"; });
  const ed = box.querySelector(".rd5-e"), sv = $(".drawer-f [data-rqsave]");
  if (sv) { sv.textContent = "حفظ التعديلات"; const sync = () => { sv.hidden = !ed?.open; }; sync(); ed?.addEventListener("toggle", sync); } }
const _reqForm445 = reqForm;
reqForm = async function(id){ const out = await _reqForm445.apply(this, arguments), b = $(".drawer-b"); if (b && S.form?.id === id) try { rq445(b); } catch (e) { logErr("add445", e); } return out; };

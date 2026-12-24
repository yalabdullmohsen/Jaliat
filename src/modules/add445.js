/* add445 (21/12/2026، ملاحظة يوسف على طلب استبدال الخطيب): صفحة الطلب أهدأ وأزرارها مفهومة، بلا تغيير في الصلاحيات أو الحفظ.
   1) الطلب المعاد بعد رفض: سطر واحد مطوي تحت الملخص بدل صندوق كامل فوقه.
   2) بطاقة قرار (استبدال، حجز، إيقاف) تكفي للإنهاء: لا يتكرر معها صندوق «تم عمل اللازم»، ولا صفوف مكررة (المنسق، الحالة، وتفاصيل الاستبدال في «ما يطلبه المنسق»)،
      والتنبيهات فيها أسطر قصيرة بدل صناديق.
   3) الأزرار بأسماء تقول ما تفعله، و«حفظ التعديلات» لا يظهر إلا عند فتح «تعديل بيانات الطلب».
   4) السجل والإسناد مطويان، والمرفقات الفارغة لا تظهر. */
function rq445(b){ const box = b.querySelector(".rd5"); if (!box) return; const head = box.querySelector(".rd5-h");
  const qa = b.querySelector(".rqa"); if (qa && head) { const t = qa.querySelector(".sg-bh b")?.textContent || "", c = qa.querySelector(".sg-bh .chip"), d = document.createElement("details");
    d.className = "rd5-s rq445-prev"; d.innerHTML = `<summary><b>${esc(t)}</b>${c ? `<span class="chip ${esc([...c.classList].filter(x => x !== "chip").join(" "))}">${esc(c.textContent)}</span>` : ""}</summary>`;
    [...qa.children].filter(x => !x.matches(".sg-bh")).forEach(x => d.appendChild(x)); qa.remove(); head.after(d); }
  const dec = box.querySelector(".rd5-go .rn2,.rd5-go .ae354"); if (dec) { box.querySelectorAll(".rd5-go .rq-done").forEach(x => x.remove());
    dec.querySelectorAll(".rn2-dl > div").forEach(x => { if (/^(المنسق|الحالة)$/.test(x.querySelector("dt")?.textContent.trim() || "")) x.remove(); });
    dec.querySelectorAll(":scope > .check").forEach(x => { const t = [x.querySelector("b")?.textContent, x.querySelector("span")?.textContent].filter(Boolean).join(": "), ok = x.classList.contains("ok");
      if (ok && !x.querySelector("span")) { dec.querySelector(".rn2-h")?.insertAdjacentHTML("beforeend", `<span class="chip ok">${esc(x.textContent.trim())}</span>`); x.remove(); return; }
      const p = document.createElement("p"); p.className = "rq445-n" + (ok ? " ok" : x.classList.contains("bad") ? " bad" : " warn"); p.textContent = t; if (/^يلزم قبل الاعتماد/.test(t)) p.dataset.must = "1"; x.replaceWith(p); });
    /* بطاقة الاستبدال فيها المسجد والبديل وهاتفه والسبب: لا تتكرر في «ما يطلبه المنسق» (تبقى ملاحظاته) */
    if (dec.matches(".sb353")) { const w = box.querySelector('[data-rd5="what"]'); w?.querySelector(".rd5-acts")?.remove(); if (w && !w.querySelector(".rk-note,.btn,.tc340")) w.remove(); } }
  const ack = head?.querySelector('[data-rf340="ack"]'); if (ack) ack.textContent = "إبلاغ المنسق داخل إنجاز";
  if (dec?.matches(".sb353")) sb445(box, dec, head, ack);
  /* قسم المرفقات الفارغ لا يُعرض */
  const fs = box.querySelector('[data-rd5="files"]'); if (fs && !fs.querySelector("a,button,img,#rq-files")) fs.remove();
  /* السجل والمسار والإسناد: مطوي تحت عنوان واحد (يُفتح عند الحاجة) */
  const lg = box.querySelector('[data-rd5="log"]'); if (lg && lg.tagName !== "DETAILS") { const d = document.createElement("details"); d.className = lg.className + " rq445-fold"; d.dataset.rd5 = "log";
    d.innerHTML = `<summary>سجل المعاملة والإسناد</summary>`; [...lg.children].filter(x => x.tagName !== "H3").forEach(x => d.appendChild(x)); lg.replaceWith(d); }
  box.querySelectorAll(".rq-done [data-rqdone],.rq-done .btn").forEach(x => { if (/^✓?\s*تم عمل اللازم$/.test(x.textContent.trim())) x.textContent = "إبلاغ المنسق: جارٍ العمل على طلبه"; });
  const ed = box.querySelector(".rd5-e"), sv = $(".drawer-f [data-rqsave]");
  if (sv) { sv.textContent = "حفظ التعديلات"; const sync = () => { sv.hidden = !ed?.open; }; sync(); ed?.addEventListener("toggle", sync); } }
/* الاستبدال: قرار واحد واضح. البيانات مطابقة ← زر واحد «استلام واعتماد الاستبدال» (الاعتماد يبلّغ المنسق بنفسه).
   غير مطابقة ← خانات «أكمل قبل الاعتماد» ظاهرة، وبجانب الرفض زر الاستلام وحده لإبلاغ المنسق أن طلبه قيد المراجعة. */
function sb445(box, dec, head, ack){ head?.querySelector(".rd5-n")?.remove(); dec.querySelector(".rn2-h .chip:not(.ok)")?.remove();
  const h = dec.querySelector(".rn2-h b"); if (h) h.textContent = "قرار الاستبدال";
  const fix = dec.querySelector(".sb353-fix"), fields = !!fix?.querySelector("select,input"), must = dec.querySelector("[data-must]"), need = fields || !!must, ok = dec.querySelector('[data-sb353="ok"]'), act = dec.querySelector(".rn2-act");
  if (must) must.textContent = must.textContent.replace(/^يلزم قبل الاعتماد:\s*/, fields ? "السبب: " : "لا يمكن الاعتماد بهذا البديل: ");
  if (fields) fix.insertAdjacentHTML("beforebegin", `<p class="rq445-t">أكمل هذه الخانات ثم اعتمد</p>`);
  if (ok && must && !fields) ok.remove(); else if (ok) ok.textContent = need ? "اعتماد الاستبدال" : "استلام واعتماد الاستبدال";
  box.querySelectorAll('[data-rf340="ack"]').forEach(x => { if (x !== ack) x.remove(); });   // زر الاستلام المكرر في مسار الطلب
  if (ack && need && act) { ack.classList.replace("btn-primary", "btn-ghost"); act.appendChild(ack); } else ack?.remove();
  const note = dec.querySelector(":scope > .s"); if (note) note.textContent = must && !fields ? "ارفض الطلب ليرسل المنسق بديلًا آخر، أو غيّر البديل من «تعديل بيانات الطلب» بعد الاتفاق معه." : "بعد الاعتماد يصل المنسق القرار، ويظهر البديل في جدول الجمعة.";
  box.querySelector('[data-rd5="who"] .rd5-who-list > div:last-child dt')?.textContent === "الموضوع" && box.querySelector('[data-rd5="who"] .rd5-who-list > div:last-child').remove();
  const rp = box.querySelector('[data-rd5="reply"]'); if (rp && rp.tagName !== "DETAILS") { const d = document.createElement("details"); d.className = rp.className + " rq445-fold"; d.dataset.rd5 = "reply";
    d.innerHTML = `<summary>رد نصي للمنسق (اختياري)</summary>`; [...rp.children].filter(x => x.tagName !== "H3").forEach(x => d.appendChild(x)); rp.replaceWith(d); }
  const ed = box.querySelector(".rd5-e > summary"); if (ed) ed.textContent = "تعديل بيانات الطلب"; }
hookOn("reqForm", async id => { const b = $(".drawer-b"); if (b && S.form?.id === id) try { rq445(b); } catch (e) { logErr("add445", e); } }, "add445");
/* حساب «اطلاع فقط»: الخادم يرفض كتابته، فلا تُعرض له أزرار تغيّر الطلب ولا تفعل شيئًا */
hookOn("reqForm", id => { if (S.canWrite || S.form?.id !== id) return; $("#drawer").querySelectorAll("[data-rqadd],[data-rqedit],[data-rqrm],[data-rq2wa],[data-rq2done],[data-rqdone]").forEach(x => { x.hidden = true; x.style.display = "none"; }); }, "add445:ro");

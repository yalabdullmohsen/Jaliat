/* ================= v328: معاملات البوابة في جانب الموظفين (طلب يوسف 14/12/2026) =================
   1) طلب «تجديد» من البوابة: نص كتاب التجديد جاهز للنسخ بالتاريخ الجديد (كتاب لكل محافظة)، مع زر مسودة كتاب وثيقة.
      التاريخ الجديد: يوم بعد نهاية الموافقة الحالية (أو اليوم إن كانت انتهت)، والمدة 6 أشهر.
   2) طلب «حجز قاعة»: تفاصيل الحجز وحالة القاعة، وزرّا «تأكيد الحجز» و«اعتذار» بقرار الموظف (لا تأكيد تلقائي).
   3) صندوق البوابة: زر «نسخ كتاب التجديد» لموافقات ردّ منسقها «نعم». */
function rnDates(no){ const d = S.docs.find(x => x.no === no); if (!d) return null;
  let start = d.end ? addDays(d.end, 1) : TODAY; if (start < TODAY) start = TODAY;
  return { d, start, end:addDays(addMonths(start, 6), -1) }; }
function rnLetters0(no){ const x = rnDates(no); if (!x) return [];
  const acts = S.E.filter(e => e.doc === no && !["ملغى", "مكتمل"].includes(e.status)), comm = commBase(x.d.comm) || x.d.comm || "";
  const by = {}; for (const e of acts) { const g = e.gov || mosBy[e.mosque]?.gov || "غير محددة"; (by[g] = by[g] || []).push(e); }
  const D = { comm, start:x.start, end:x.end, renewOf:no, renewEnd:x.d.end || "" };   /* v386: صيغة كتب وثيقة نفسها (add339) */
  return Object.entries(by).map(([g, L]) => ({ g, n:L.length, to:ISNAD_TO, subj:lt339Subj(D, g, L), html:letterHTML(D, g, L) })); }
/* سطر تنبيه داخل بطاقة القرار */
const rnNote = t => `<p class="rq445-n warn">${esc(t)}</p>`;
function rnBlock(no){ return rnClosedBox(no) + rnBlock0(no); }
function rnBlock0(no){ const x = rnDates(no);
  if (!x) return `<div class="check warn"><b>طلب تجديد الموافقة ${esc(no || "")}</b><span>الموافقة غير مسجلة في «الموافقات»؛ سجّلها أولًا ليُجهَّز كتاب التجديد.</span></div>`;
  const L = rnLetters(no);
  return `<div class="rn2"><div class="rn2-h"><b>كتاب التجديد جاهز للنسخ</b><span class="s">الموافقة ${esc(no)} · المدة الجديدة من ${fmt(x.start)} إلى ${fmt(x.end)}</span></div>
    ${L.length ? L.map((t, i) => `<div class="rn2-l"><div class="rn2-m"><span><b>إلى:</b> ${esc(t.to)}</span><span><b>الموضوع:</b> ${esc(t.subj)}</span></div>
      <div class="lt-b">${t.html}</div>
      <div class="br-acts"><button type="button" class="btn btn-primary" data-rn2c="${i}" data-rn2d="${esc(no)}">نسخ نص الكتاب</button><button type="button" class="btn" data-rn2s="${esc(t.subj)}">نسخ العنوان</button></div></div>`).join("")
      : `<div class="s">لا أنشطة جارية على هذه الموافقة؛ راجع أنشطتها قبل التجديد.</div>`}
    <button type="button" class="btn btn-ghost" data-letter="renew:${esc(no)}">${icon("i-doc")} مسودة كتاب وثيقة منسّقة</button></div>`; }
/* حجز قاعة من البوابة */
const bkOfReq = r => (S.bks || []).find(b => b.data?.src === "portal" && String(b.data?.req) === String(r.no));
let hall328Policy = null;
async function hall328ReadPolicy(){
  const { data, error } = await sb.rpc("injaz_approval_policy");
  hall328Policy = !error && data && typeof data.can_approve === "boolean" ? data : null;
  return hall328Policy;
}
hookOn("boot9", bootLate(() => hall328ReadPolicy()), "add328:approvalPolicy");
function hall328CanConfirm(r) {
  return !!hall328Policy && hall328Policy.dept === (r.dept || bkOfReq(r)?.dept) && hall328Policy.can_approve === true;
}
/* كتاب الحجز الرسمي لليوم نفسه والقاعة نفسها ورده: الموظف يقرر والجواب أمامه، ولا يبقى الطلب معلقًا وقد وصل رده (ط-66، 28/12/2026) */
function hallLettersOn(hall, day){ const h = HALLS.find(x => x.id === hall), [y, m, d] = String(day || "").split("-").map(Number); if (!h || !d) return [];
  const at = new RegExp(`(^|[^0-9])0?${d}\\s*/\\s*0?${m}\\s*/\\s*${y}(?![0-9])`), here = t => hall === "thunayan" ? /ثنيان/.test(t) : nkey(t).includes(nkey(h.name));
  return hallLetters().filter(({ w }) => { const t = `${w.subj || ""} ${w.body0 ?? w.body ?? ""}`; return at.test(t) && here(t); }).map(({ w, r }) => ({ w, rep:r || (S.wq || []).find(z => z.parent === w.id && z.dir === "in") })); }   /* القائمة من add39، والرد برقم المرجع أو بالربط المباشر */
const hallSaid = z => { const t = z.body0 ?? z.body ?? ""; return /غير متاح|نعتذر|لا يمكن|يتعذر|محجوز/.test(t) ? "اعتذرت الجهة أو القاعة محجوزة" : /متاح|لا ?مانع|موافق/.test(t) ? "القاعة متاحة في هذا اليوم" : "وصل الرد"; };
/* كتاب أُرسل قبل وصول الطلب ليس كتابه، بل حجز سابق لجهة أخرى (28/12/2026: ظهر رد «متاح» لمركز آخر كأنه لطلب ط-66) */
const hallPrior = (r, x) => !!r.created_at && wqDate(x.w) < kwIso(r.created_at) && !(x.rep && /اعتذرت/.test(hallSaid(x.rep)));
const hallLetterRow = ({ w, rep }, r) => r && hallPrior(r, { w, rep }) ? `<div class="rn2-lt prior"><span><b>سبق طلب هذا الموعد قبل هذا الطلب</b><small>كتابنا <bdi dir="ltr">${esc(w.no || "")}</bdi> في ${fmt(wqDate(w))}${rep ? `، ورد الجهة: ${esc(hallSaid(rep))}` : "، ولم يصل رده"}. افتحه وتأكد لأي جالية هو قبل الاعتماد.</small></span><button type="button" class="btn btn-ghost" data-flow="wq:${esc((rep || w).id)}">${rep ? "فتح الرد" : "فتح الكتاب"}</button></div>` : `<div class="rn2-lt"><span><b>كتابنا <bdi dir="ltr">${esc(w.no || "")}</bdi></b> للقاعة نفسها في اليوم نفسه${w.subj ? `: ${esc(w.subj)}` : ""}<small>${rep ? `${esc(hallSaid(rep))}، بكتاب <bdi dir="ltr">${esc(rep.no || "")}</bdi> في ${fmt(wqDate(rep))}` : "لم يصل رده بعد"}</small></span><button type="button" class="btn btn-ghost" data-flow="wq:${esc((rep || w).id)}">${rep ? "فتح الرد" : "فتح الكتاب"}</button></div>`;
function hallBlock(r){ const h = r.data?.hall || {}, b = bkOfReq(r), st = b?.status || "طلب بلا موافقة";
  const clash = b && (S.bks || []).filter(x => x.id !== b.id && x.hall === b.hall && x.day === b.day && ["مؤكد", "مبدئي"].includes(x.status) && hm(x.t_from) < hm(b.t_to) && hm(x.t_to) > hm(b.t_from));
  const d = r.data || {}, open = b && st === "طلب بلا موافقة", paused = bkPaused(b?.hall || h.id), LT = open ? hallLettersOn(b.hall, b.day) : [], dt = h.day ? DAYS[dOf(h.day).getDay()] + " " + fmt(h.day) : "—";
  /* ما كتبه المنسق من تجهيزات، بلا الأسطر التي تكرر العنوان والموعد والعدد */
  const need = String(d.notes || "").split("\n").map(x => x.trim()).filter(x => x && !x.startsWith(`${h.title} (`) && !x.startsWith(`${h.day} من`) && !x.startsWith("الحضور المتوقع"));
  const rows = [["وقت الطلب", rqAt(r)], ["مقدم الطلب", d.coord || d.by?.name], ["الجالية", d.comm], ["القاعة", h.name], ["الموعد", dt], ["الوقت", h.from ? `من ${t12(h.from)} إلى ${t12(h.to)}` : ""], ["نوع النشاط", h.type], ["الحضور المتوقع", h.people ? arCount(h.people, "شخص") : ""], ["الهاتف", d.phone === "-" ? "" : d.phone], ["سبب الإلغاء", st === "ملغى" ? b?.data?.off_reason : ""]].filter(x => x[1]);
  return `<div class="rn2 rn2-hall"><div class="rn2-h"><b>طلب حجز قاعة: ${esc(h.title || "")}</b><span class="chip ${st === "مؤكد" ? "ok" : st === "ملغى" ? "bad" : "warn"}">${esc(open ? r.status === "بانتظار الموافقة" ? "بانتظار الموافقة" : "بانتظار قرارك" : st)}</span>${open && !paused && !clash?.length && !LT.some(x => hallPrior(r, x)) ? `<span class="chip ok">القاعة متاحة في هذا الوقت</span>` : ""}</div>
    ${LT.map(x => hallLetterRow(x, r)).join("")}
    <dl class="rn2-dl">${rows.map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>
    ${need.length ? `<div class="rn2-need"><b>التجهيزات التي طلبها</b><ul>${need.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    ${open && RQ340_DONE.includes(r.status) ? rnNote(`سبق تسجيل الطلب «${r.status}»، والقاعة لم يُحسم أمرها: قرارك هنا هو النهائي، ويصل إلى المنسق`) : ""}
    ${paused ? rnNote(BK_PAUSE) : clash?.length ? rnNote("تعارض: القاعة محجوزة لنشاط آخر في الوقت نفسه") : ""}
    ${d.hall_approval_stage && st === "مؤكد" ? `<span class="s">مرحلة الاعتماد: ${esc(d.hall_approval_stage)}</span>` : ""}
    ${open && S.canWrite ? `<div data-hobox></div><div class="rn2-act">${!paused && hall328CanConfirm(r) ? `<button type="button" class="btn btn-ok" data-hlok="${esc(r.id)}">اعتماد وتأكيد الحجز</button>` : ""}<button type="button" class="btn btn-ghost bad-t" data-hlno="${esc(r.id)}">إلغاء الحجز والاعتذار</button></div><span class="s">${!paused && (!hall328Policy || hall328Policy.dept !== (r.dept || b?.dept)) ? "تعذّر التحقق من صلاحية التأكيد. أعد فتح الطلب." : !paused && !hall328CanConfirm(r) ? "اعتماد الحجز لرئيس القسم المعيّن أو مدير النظام فقط." : !paused ? "تأكيد الحجز يعتمد الطلب ويبلّغ المنسق." : "الإلغاء يترك القاعة متاحة ويبلّغ المنسق بالاعتذار."}</span>` : !b ? r.bkErr ? `<span class="s">تعذّر تحميل الحجز، أعد فتح الطلب</span>` : `<span class="s">لم يُعثر على سجل الحجز</span>` : ""}</div>`; }
/* ما يلزم بطاقة الحجز من الخادم قبل رسمها: سجل الحجز إن لم يكن محمّلًا، وصلاحية التأكيد */
const hallRead = r => Promise.all([bkOfReq(r) ? 0 : sb.from("bookings").select("*").eq("data->>req", String(r.no)).limit(1).then(({ data, error }) => { r.bkErr = !!error; if (error) logErr("add328:booking", error); if (data?.[0]) S.bks = [...(S.bks || []).filter(x => x.id !== data[0].id), data[0]]; }), S.canWrite ? hall328ReadPolicy() : 0]);
/* طلب البوابة ينتظر الحجز الفعلي. يُكتب القرار مرة واحدة على سجل القاعة، ويحدّث الخادم الطلب في نفس المعاملة. */
async function hallDecide(id, ok, t){ const shut = drawerNow(); const r = S.reqs.find(x => x.id === id), b = r && bkOfReq(r); if (!b) return;
  if (!ok) { const box = t.closest(".rn2-hall").querySelector("[data-hobox]");
    if (!box.firstElementChild) { box.innerHTML = hoPanel(b); t.textContent = "تأكيد الاعتذار"; t.classList.add("btn-danger"); t.scrollIntoView({ block:"end" }); t.disabled = false; return; }
    if (!await hallOff(b, hoRead(box), "طلب بلا موافقة")) { t.disabled = false; return; }
    toast("سُجّل الاعتذار وأُبلغ المنسق"); shut(); return render(); }
  if (bkPaused(b.hall || r.data?.hall?.id)) return toast(BK_PAUSE);
  if (!hall328CanConfirm(r)) return toast("تأكيد الحجز يتطلب الصلاحية المحددة للقسم");
  const { data, error } = await sb.from("bookings").update({ status:"مؤكد", updated_at:new Date().toISOString() })
    .eq("id", b.id).eq("status", "طلب بلا موافقة").select("status").maybeSingle();
  if (error) return bkErr(error);
  if (!data) return toast("تغيّرت حالة الحجز. أعد فتح الطلب للاطلاع.");
  b.status = data.status; await bkReqSync(b); toast("✓ أُكّد الحجز وأُبلغ المنسق في البوابة"); shut(); render(); }
/* بعد تغيير الحالة من نموذج الحجز: الخادم يحدّث الطلب، فنقرأه هنا */
async function bkReqSync(b){ const r = b?.data?.src === "portal" && (S.reqs || []).find(x => String(x.no) === String(b.data.req)); if (!r) return;
  const { data } = await sb.from("requests").select("*").eq("id", r.id).limit(1); if (data?.[0]) Object.assign(r, data[0]); }
async function rn2Copy(text){ const done = () => toast("نُسخ ✓"); if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => cpFallback(text, done)); else cpFallback(text, done); }
function pinRenewScope(k,id,view){
  if(!id || !S.me || !["renew","request"].includes(k))return null;
  const v=view || pinView(), item=v.open.find(x=>x.k===k && String(x.id)===id);
  if(!item)return null;
  if(k==="renew")return S.docs.some(d=>String(d.no)===id) ? {item} : null;
  const request=v.R.get(id);
  return request?.data?.kind==="تجديد" ? {item,request} : null;
}
function pinRenewRow(button,k,id,view){
  return button.closest(".pin-r")?.dataset.pin===k+"|"+id && pinRenewScope(k,id,view);
}
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rn2c],[data-rn2s],[data-hlok],[data-hlno],[data-rn2no]"); if (!t) return; const D = t.dataset;
  if (D.rn2c) { const x = rnLetters(D.rn2d)[+D.rn2c]; return x ? void lt339Copy(x.html, lt339Plain(x.html)) : toast("تعذّر النسخ"); }
  if (D.rn2s) return rn2Copy(D.rn2s);
  if (D.rn2no) { if (!pinRenewRow(t,"renew",D.rn2no)) return; const L = rnLetters(D.rn2no); if (!L.length) return toast("الموافقة غير مسجلة أو بلا أنشطة جارية"); return L.length > 1 ? void letterOpen("renew:" + D.rn2no) : void lt339Copy(L[0].html, lt339Plain(L[0].html)); }
  if (t.disabled) return; t.disabled = true;
  if (D.hlok) return hallDecide(D.hlok, true, t); if (D.hlno) return hallDecide(D.hlno, false, t); });

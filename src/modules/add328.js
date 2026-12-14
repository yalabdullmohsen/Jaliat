/* ================= v328: معاملات البوابة في جانب الموظفين (طلب يوسف 14/12/2026) =================
   1) طلب «تجديد» من البوابة: نص كتاب التجديد جاهز للنسخ بالتاريخ الجديد (كتاب لكل محافظة)، مع زر مسودة كتاب وثيقة.
      التاريخ الجديد: يوم بعد نهاية الموافقة الحالية (أو اليوم إن كانت انتهت)، والمدة 6 أشهر.
   2) طلب «حجز قاعة»: تفاصيل الحجز وحالة القاعة، وزرّا «تأكيد الحجز» و«اعتذار» بقرار الموظف (لا تأكيد تلقائي).
   3) صندوق البوابة: زر «نسخ كتاب التجديد» لموافقات ردّ منسقها «نعم». */
function rnDates(no){ const d = S.docs.find(x => x.no === no); if (!d) return null;
  let start = d.end ? addDays(d.end, 1) : TODAY; if (start < TODAY) start = TODAY;
  return { d, start, end:addDays(addMonths(start, 6), -1) }; }
const _letterData328 = letterData;
letterData = function(src){ const L = _letterData328(src); if (L && String(src).startsWith("renew:")) { const x = rnDates(src.slice(6)); if (x) { L.start = x.start; L.end = x.end; } } return L; };
function rnLetters(no){ const x = rnDates(no); if (!x) return [];
  const acts = S.E.filter(e => e.doc === no && !["ملغى", "مكتمل"].includes(e.status)), comm = commBase(x.d.comm) || x.d.comm || "";
  const by = {}; for (const e of acts) { const g = e.gov || mosBy[e.mosque]?.gov || "غير محددة"; (by[g] = by[g] || []).push(e); }
  return Object.entries(by).map(([g, L]) => { const types = [...new Set(L.map(e => e.type).filter(Boolean))].join(" و") || "الأنشطة الدينية";
    const lines = L.map((e, i) => `${i + 1}. مسجد ${String(e.mosName || "—").replace(/^مسجد\s+/, "")}${mosBy[e.mosque]?.area ? ` (${mosBy[e.mosque].area})` : ""}، ${e.daily ? "يوميًا" : (e.days || []).map(d => DAYS[d]).join(" و")}، ${e.time || "—"}، المحاضر: ${e.lect || "—"}، ${e.type || ""}${e.people ? `، الحضور المتوقع: ${e.people}` : ""}`);
    return { g, n:L.length, subj:`طلب تجديد الموافقة على إقامة ${types}، الجالية ${comm}، محافظة ${g}`, to:`مدير إدارة مساجد محافظة ${g}`,
      text:`يرجى التكرم بالموافقة على تجديد إقامة ${types} للجالية ${comm} في مساجد محافظة ${g}، وذلك من ${fmt(x.start)} م إلى ${fmt(x.end)} م، تجديدًا للموافقة رقم ${no}${x.d.end ? ` المنتهية في ${fmt(x.d.end)} م` : ""}، وفق البيانات التالية:\n${lines.join("\n")}\n\nوتفضلوا بقبول فائق التقدير والاحترام` }; }); }
function rnBlock(no){ const x = rnDates(no);
  if (!x) return `<div class="check warn"><b>طلب تجديد الموافقة ${esc(no || "")}</b><span>الموافقة غير مسجلة في «الموافقات»؛ سجّلها أولًا ليُجهَّز كتاب التجديد.</span></div>`;
  const L = rnLetters(no);
  return `<div class="rn2"><div class="rn2-h"><b>كتاب التجديد جاهز للنسخ</b><span class="s">الموافقة ${esc(no)} · المدة الجديدة من ${fmt(x.start)} إلى ${fmt(x.end)}</span></div>
    ${L.length ? L.map((t, i) => `<div class="rn2-l"><div class="rn2-m"><span><b>إلى:</b> ${esc(t.to)}</span><span><b>الموضوع:</b> ${esc(t.subj)}</span></div>
      <textarea class="f rn2-t" id="rn2-t${i}" rows="${Math.min(12, 4 + t.n)}" readonly>${esc(t.text)}</textarea>
      <div class="br-acts"><button type="button" class="btn btn-primary" data-rn2c="rn2-t${i}">نسخ نص الكتاب</button><button type="button" class="btn" data-rn2s="${esc(t.subj)}">نسخ الموضوع</button></div></div>`).join("")
      : `<div class="s">لا أنشطة جارية على هذه الموافقة؛ راجع أنشطتها قبل التجديد.</div>`}
    <button type="button" class="btn btn-ghost" data-letter="renew:${esc(no)}">${icon("i-doc")} مسودة كتاب وثيقة منسّقة</button></div>`; }
/* حجز قاعة من البوابة */
const bkOfReq = r => (S.bks || []).find(b => b.data?.src === "portal" && String(b.data?.req) === String(r.no));
function hallBlock(r){ const h = r.data?.hall || {}, b = bkOfReq(r), st = b?.status || "طلب بلا موافقة";
  const clash = b && (S.bks || []).filter(x => x.id !== b.id && x.hall === b.hall && x.day === b.day && ["مؤكد", "مبدئي"].includes(x.status) && hm(x.t_from) < hm(b.t_to) && hm(x.t_to) > hm(b.t_from));
  return `<div class="rn2"><div class="rn2-h"><b>طلب حجز قاعة: ${esc(h.name || "")}</b><span class="chip ${st === "مؤكد" ? "ok" : st === "ملغى" ? "bad" : "warn"}">${esc(st === "طلب بلا موافقة" ? "بانتظار قرارك" : st)}</span></div>
    <div class="rn2-m"><span><b>النشاط:</b> ${esc(h.title || "")} (${esc(h.type || "")})</span><span><b>الموعد:</b> ${fmt(h.day)}، من ${esc(t12(h.from))} إلى ${esc(t12(h.to))}</span>${h.people ? `<span><b>الحضور المتوقع:</b> ${esc(String(h.people))}</span>` : ""}</div>
    ${clash?.length ? `<div class="check warn"><b>تعارض</b><span>القاعة مؤكدة لحجز آخر في الوقت نفسه</span></div>` : ""}
    ${b && S.canWrite && st === "طلب بلا موافقة" ? `<div class="br-acts"><button type="button" class="btn btn-ok" data-hlok="${esc(r.id)}">تأكيد الحجز</button><button type="button" class="btn btn-ghost" data-hlno="${esc(r.id)}">اعتذار</button></div>` : !b ? `<span class="s">لم يُعثر على سجل الحجز</span>` : ""}</div>`; }
const _reqForm328 = reqForm;
reqForm = async function(id){ await _reqForm328(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id) return; const d = r.data || {};
  if (d.kind === "حجز قاعة" && !bkOfReq(r)) { const { data } = await sb.from("bookings").select("*").eq("data->>req", String(r.no)).limit(1); if (data?.[0]) { S.bks = [...(S.bks || []).filter(x => x.id !== data[0].id), data[0]]; } if (S.form?.id !== id) return; }
  const html = d.kind === "تجديد" && d.renew_of ? rnBlock(d.renew_of) : d.kind === "حجز قاعة" ? hallBlock(r) : ""; if (!html) return;
  const b = $(".drawer-b"); if (b) b.insertAdjacentHTML("afterbegin", html); };
async function hallDecide(id, ok){ const r = S.reqs.find(x => x.id === id), b = r && bkOfReq(r); if (!b) return;
  const h = r.data?.hall || {};
  const { error } = await sb.from("bookings").update({ status:ok ? "مؤكد" : "ملغى", updated_at:new Date().toISOString() }).eq("id", b.id); if (error) return writeFail(error);
  b.status = ok ? "مؤكد" : "ملغى";
  const reply = ok ? `تم تأكيد حجز ${h.name} بتاريخ ${fmt(h.day)} من ${t12(h.from)} إلى ${t12(h.to)}.` : `نعتذر عن حجز ${h.name} في الموعد المطلوب. يمكنكم اختيار موعد آخر.`;
  const data = { ...r.data, reply }, status = ok ? "معتمد" : "مرفوض";
  const { error:e2 } = await sb.from("requests").update({ data, status, updated_at:new Date().toISOString() }).eq("id", r.id); if (e2) return writeFail(e2);
  Object.assign(r, { data, status }); toast(ok ? "✓ أُكّد الحجز وأُبلغ المنسق في البوابة" : "سُجّل الاعتذار وأُبلغ المنسق"); closeDrawer(); render(); }
async function rn2Copy(text){ const done = () => toast("نُسخ ✓"); if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => cpFallback(text, done)); else cpFallback(text, done); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rn2c],[data-rn2s],[data-hlok],[data-hlno],[data-rn2no]"); if (!t) return; const D = t.dataset;
  if (D.rn2c) return rn2Copy($("#" + D.rn2c)?.value || "");
  if (D.rn2s) return rn2Copy(D.rn2s);
  if (D.rn2no) { const L = rnLetters(D.rn2no); if (!L.length) return toast("الموافقة غير مسجلة أو بلا أنشطة جارية"); return rn2Copy(L.map(x => `إلى: ${x.to}\nالموضوع: ${x.subj}\n\n${x.text}`).join("\n\n────────\n\n")); }
  if (t.disabled) return; t.disabled = true;
  if (D.hlok) return hallDecide(D.hlok, true); if (D.hlno) return hallDecide(D.hlno, false); });
/* صندوق البوابة: نسخ كتاب التجديد مباشرة لموافقة ردّ منسقها «نعم» */
hookOn("afterRender:chain", function(){ document.querySelectorAll('[data-pin^="renew|"]').forEach(el => { if (el.parentElement.querySelector("[data-rn2no]")) return;
  const no = el.dataset.pin.split("|")[1]; if (!S.docs.some(d => d.no === no)) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.dataset.rn2no = no; b.textContent = "نسخ كتاب التجديد"; el.insertAdjacentElement("afterend", b); }); }, "add328:pin");

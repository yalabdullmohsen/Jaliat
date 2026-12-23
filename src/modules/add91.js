/* ================= v91: تسهيل إصدار التصاريح (طلب يوسف «سهّل إصدار التصاريح») ================= */
/* 1) إصدار مباشر من «المطلوب منك الآن» ومن بطاقة النشاط. 2) إصدار جماعي لأنشطة منسق واحد بمعاينة قبل الإصدار ثم إرسالها PDF بضغطة.
   3) معاينة حيّة لما سيُطبع أعلى النموذج. 4) رسالة نقص تسمّي الحقل بالضبط وتنقل المؤشر إليه.
   كل الإصدار يمر بالمسار نفسه (permitForm ثم permitIssue) فتبقى التعبئة التلقائية من الموافقة ووثيقة وحرّاسها كما هي. */

/* رابط عميق لنموذج تصريح نشاط معيّن: #pact:<id> */
linkOn("pact", id => { closeDrawer(); return setTimeout(() => permitForm({ act_id:id }), 60); });

/* «المطلوب منك الآن»: موافقة واحدة تحتاج تصريحًا تفتح نموذجها مباشرة بدل صفحة التصاريح */
hookOn("priorities", P0 => { const P = P0; if (!canPermit()) return P; const L = permitNeeds();
  if (L.length === 1) { const it = P.find(p => p.act?.go === "permits" && /تحتاج تصريح/.test(p.t)); if (it) { const e = L[0].e; it.s = `${e.lect || "—"} · ${e.mosName || ""}`; it.act = { open:"#pact:" + e.id, l:"إصدار التصريح" }; } }
  return P; }, "add91:_prio91");

/* بطاقة النشاط: إن وصلت موافقته ولم يصدر تصريحه يظهر زر الإصدار أعلاها */
const _actForm91 = actForm;
actForm = function(id){ const r = _actForm91.apply(this, arguments);
  if (id && canPermit() && S.form?.kind === "act" && permitNeeds().some(x => x.e.id === id)) $("#drawer .drawer-b")?.insertAdjacentHTML("afterbegin",
    `<div class="check ok pi-act"><b>تمت الموافقة على هذا النشاط ولم يصدر تصريحه</b><span>البيانات تتعبّأ من الموافقة تلقائيًا.</span><button type="button" class="btn btn-primary" data-pact="${esc(id)}">إصدار تصريح</button></div>`);
  return r; };

/* الحقول المطلوبة بأسمائها كما يراها المستخدم */
const PI_REQ = [["p-sheikh", "اسم المحاضر"], ["p-mosque", "المسجد"], ["p-date", "تاريخ الدرس"]];
const piMissing = () => PI_REQ.filter(([id]) => $("#" + id) && !$("#" + id).value.trim());
const _permitIssue91 = permitIssue;
permitIssue = async function(){
  const miss = piMissing(); document.querySelectorAll("#drawer .pi-err").forEach(x => x.classList.remove("pi-err"));
  if (miss.length) { miss.forEach(([id]) => $("#" + id)?.closest(".fld")?.classList.add("pi-err")); $("#" + miss[0][0])?.focus();
    if (!window.PBULK) toast("ناقص: " + miss.map(x => x[1]).join("، ") + ". اكتبه ثم اضغط «إصدار التصريح»"); return null; }
  /* حارس التدقيق (add66) كان يعرض أول خطأ فقط مع «(+n)»: هنا تُعرض كلها */
  const G = !window.PBULK && typeof pGate === "function" ? pGate() : []; if (G.length > 1) return toast("دقّق قبل الإصدار: " + G.join("؛ "));
  return _permitIssue91.apply(this, arguments); };

/* v692: التصريح يُراجع في بطاقة واحدة، والحقول مطوية تحت «تعديل البيانات»: تُفتح وحدها إن نقص شيء أو خالف. وما يمنع الإصدار يُكتب بسببه ويُوقف الزر */
function piPreview(){ const b = $("#drawer .drawer-b"); if (!b || S.form?.kind !== "permit" || S.form.edit) return; const v = id => $("#" + id)?.value.trim() || "", F = S.form, days = pdGet(), rep = v("p-rep") || "weekly", bk = F.book, co = coFor(S.byId.get(F.act)?.comm || $("#p-lang")?.value || "").find(c => c.role === "منسق")?.name || "";
  if (!$("#pi-more")) { const box = document.createElement("details"); box.id = "pi-more"; box.innerHTML = "<summary>تعديل البيانات</summary>"; box.append(...b.childNodes); b.append(box); b.insertAdjacentHTML("afterbegin", `<div class="pi-prev" id="pi-prev" aria-live="polite"></div>`); }
  const stop = [...piMissing().map(x => x[1] + " ناقص"), ...(v("p-date") ? pGate() : [])], when = [v("p-date") && pRepText(rep, days, v("p-date")), v("p-pray") === "clock" ? v("p-from") && `من ${t12(v("p-from"))}${v("p-to") ? " إلى " + t12(v("p-to")) : ""}` : PRAYERS.includes(v("p-pray")) ? v("p-pray") : ""].filter(Boolean).join("، ");
  const rows = [["المحاضر", v("p-sheikh")], ["المسجد", v("p-mosque")], ["الموعد", when], ["المدة", v("p-date") && (rep === "once" ? fmt(v("p-date")) : `من ${fmt(v("p-date"))} إلى ${fmt(v("p-date2") || v("p-date"))}`)], ["الموافقة", bk?.no || pDocNo()], ["المنسق", co]].filter(r => r[1]);
  $("#pi-prev").innerHTML = (rows.length > 1 ? `<dl>${rows.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${k === "الموافقة" ? `<bdi dir="ltr">${esc(x)}</bdi>` : esc(x)}</dd></div>`).join("")}</dl>` : "") + (stop.length ? `<ul class="pi-no">${stop.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  const more = $("#pi-more"); if (stop.length && !more.dataset.seen) more.open = true; more.dataset.seen = "1"; const go = $("#drawer [data-pissue]"); if (go) go.disabled = stop.length > 0; }
document.addEventListener("click", ev => { if (ev.target.closest("#drawer .pd-d,#drawer [data-pfill]")) setTimeout(piPreview, 0); });
const _permitForm91 = permitForm;
permitForm = function(p, g){ const r = _permitForm91.apply(this, arguments); setTimeout(piPreview, 0); setTimeout(piPreview, 400); return r; };
document.addEventListener("input", ev => { if (ev.target.closest("#drawer") && S.form?.kind === "permit") { ev.target.closest(".fld")?.classList.remove("pi-err"); piPreview(); } });
document.addEventListener("change", ev => { if (ev.target.closest("#drawer") && S.form?.kind === "permit") piPreview(); });

/* ===== الإصدار الجماعي: زر «إصدار الكل» لكل منسق في «تحتاج تصريح» ← معاينة بقائمة قابلة للتحديد ← إصدار ← تحديدها للإرسال PDF ===== */
const _vPermits91 = vPermits;
vPermits = function(){ const h = _vPermits91(); if (!canPermit() || (S.f.ptab && S.f.ptab !== "need")) return h;
  /* كل مجموعة منسق: زر بعدد أنشطتها (من أزرار data-pact داخلها) */
  return h.replace(/<section class="pt-g([^"]*)">([\s\S]*?)<\/section>/g, (m, cls, inner) => { const ids = [...inner.matchAll(/data-pact="([^"]+)"/g)].map(x => x[1]);
    if (ids.length < 2) return m;
    return `<section class="pt-g${cls}">` + inner.replace(/(<\/header>)/, `<button type="button" class="btn btn-primary pi-all" data-pbulk="${esc(ids.join(","))}">إصدار الكل (${ids.length})</button>$1`) + `</section>`; }); };
function piBulkPreview(ids){ const L = ids.map(id => S.byId.get(id)).filter(Boolean); if (!L.length) return;
  openDrawer(`إصدار ${arCount(L.length, "تصريح", { acc:1 })} دفعة واحدة`, `<div class="check"><b>راجع القائمة ثم اضغط «إصدار المحدد»</b><span>كل تصريح يتعبّأ من موافقته كما في الإصدار الفردي، وتُحدَّد بعدها لإرسالها PDF بضغطة.</span></div>
    <div class="pi-bl">${L.map(e => `<label class="pi-br"><input type="checkbox" value="${esc(e.id)}" checked><span><b>${esc(e.lect || "—")}</b><span class="s">${esc([e.mosName, e.area || e.gov].filter(Boolean).join("، "))} · ${esc([daysText(e) !== "—" && daysText(e), e.time].filter(Boolean).join(" · "))}</span></span></label>`).join("")}</div>`,
    `<button class="btn btn-primary" data-pbgo>إصدار المحدد (${L.length})</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
document.addEventListener("change", ev => { if (!ev.target.closest(".pi-bl")) return; const n = document.querySelectorAll(".pi-bl input:checked").length, b = $("[data-pbgo]"); if (b) { b.textContent = `إصدار المحدد (${n})`; b.disabled = !n; } });
/* نفس آلية إصدار كتاب وثيقة الجماعي (add65: window.PBULK ثم ملف PDF لكل تصريح ثم ملخص بأزرار الإرسال) */
async function piBulkRun(ids){ const L = ids.map(id => S.byId.get(id)).filter(Boolean), rows = [], fail = [];
  closeDrawer(); window.PBULK = rows;
  try { for (let i = 0; i < L.length; i++) { const e = L[i]; toast(`يصدر التصريح ${i + 1} من ${L.length}…`); permitForm({ act_id:e.id });
      await new Promise(r => setTimeout(r, 40)); const miss = piMissing(); if (miss.length) { fail.push(`${e.lect || "—"}: ناقص ${miss.map(x => x[1]).join("، ")}`); continue; }
      const n = rows.length; try { await permitIssue(); } catch (e) { logErr("add91:63", e); } if (rows.length === n) fail.push(`${e.lect || "—"}: ${(typeof pGate === "function" && pGate()[0]) || "تعذّر الإصدار"}`); } }
  finally { window.PBULK = null; }
  closeDrawer(); render();
  for (let i = 0; i < rows.length; i++) { toast(`يجهّز ملف PDF ${i + 1} من ${rows.length}…`); try { await permitView(rows[i].id); await permitPdf(rows[i].id); } catch (e) { logErr("add91:66", e); } }
  pBulkSummary({ no:"" }, rows, fail.length);
  const h = $(".drawer-h h3"); if (h) h.textContent = `صدر ${arCount(rows.length, "تصريح")}`;
  if (fail.length) $(".drawer-b .check")?.insertAdjacentHTML("afterend", `<div class="check warn"><b>لم يصدر ${fail.length}</b><span>${fail.map(esc).join("<br>")}</span></div>`); }
document.addEventListener("click", ev => { const a = ev.target.closest("[data-pbulk]"); if (a) return piBulkPreview(a.dataset.pbulk.split(",").filter(Boolean));
  const b = ev.target.closest("[data-pbgo]"); if (!b) return; const ids = [...document.querySelectorAll(".pi-bl input:checked")].map(x => x.value); if (!ids.length) return; b.disabled = true; b.textContent = "جارٍ الإصدار…"; piBulkRun(ids); });

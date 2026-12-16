/* ================= v393 (قرارات يوسف على أسئلة الدليل، 16/12/2026) =================
   س9: شرط الموافقة يُكتب في التصريح. س10: موافقة على جزء من الطلب: كتاب جديد جاهز للباقي. س23: إضافة منسق أو تغييره بكتاب رسمي.
   (س25: الأقسام الخمسة بلا موظفين مخفية عبر DEPT_OFF في add23؛ س4: فتح موقع التسجيل في خرائط Google في add362) */
/* نص الشرط من ملاحظات الموافقة: من «بشرط/شريطة/الشروط» إلى نهاية الجملة */
function docCond(d){ const m = /(?:الشروط\s*[:：]|بشرط|شريطة|على أن)\s*[^]*/.exec(String(d?.notes || "")); return m ? m[0].replace(/^الشروط\s*[:：]\s*/, "").replace(/\s+/g, " ").replace(/[.،\s]+$/, "").slice(0, 400) : ""; }
{ const _p = pFill; pFill = function(e){ _p(e); const c = docCond(docBy[e?.doc]), x = $($("#g-note") ? "#g-note" : "#p-note"); if (c && x && !x.value.includes(c)) x.value = [x.value, `الشروط: ${c}`].filter(Boolean).join(" · "); }; }
/* ما بقي من الطلب بعد موافقة جزئية: أنشطة الطلب التي لم تُسجَّل على كتاب الموافقة */
function rqRest(r){ const d = r?.data || {}, A = d.acts || [], L = d.doc ? S.E.filter(e => e.doc === d.doc) : []; if (!L.length || A.length < 2 || !["جديد", "تجديد", "نشاط غير مسجل"].includes(d.kind || "جديد")) return [];
  const k = s => nkey(String(s || "").replace(/^مسجد\s+/, "")), hit = a => L.some(e => { const m = k(mosBy[a.mosque]?.name || a.mosRaw || a.mosque), n = k(e.mos?.name || e.mosRaw); return !!m && !!n && (m.includes(n) || n.includes(m)) && (!(a.days || []).length || a.days.some(x => e.days.includes(x))) && (!a.time || !e.time || String(slot(a.time)) === String(slot(e.time))); });
  const R = A.filter(a => !hit(a)); return R.length < A.length ? R : []; }
const rqRestL = r => { const L = lt339Data(r), R = rqRest(r); return lt339For(r, { ...L, acts:R.map(a => ({ ...a, comm:r.data.comm })) }); };
{ const _f = reqForm; reqForm = async function(id){ await _f(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id) return; const R = rqRest(r); if (!R.length) return; const L = rqRestL(r);
  $(".drawer-b")?.insertAdjacentHTML("afterbegin", `<div class="check warn rr-b"><b>${esc(`موافقة جزئية: بقي ${arCount(R.length, "نشاط")} بلا موافقة`)}</b><span>${esc(R.map(a => [mosBy[a.mosque]?.name || a.mosRaw, (a.days || []).map(x => DAYS[x]).join("، "), a.time].filter(Boolean).join(" · ")).join("\n"))}</span>` +
    L.map((x, i) => `<button type="button" class="btn btn-primary" data-rrcp="${esc(id + "|" + i)}">${esc("نسخ كتاب للباقي" + (L.length > 1 ? "، " + x.g : ""))}</button>`).join("") + `</div>`); }; }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rrcp]"); if (!t) return; const [id, i] = t.dataset.rrcp.split("|"), x = rqRestL(S.reqs.find(r => r.id === id))[+i]; if (x) lt339Copy(x.html, lt339Plain(x.html)); });
/* س23: رقم الكتاب الرسمي إلزامي عند إضافة منسق أو تغيير اسمه أو جاليته أو صفته */
{ const _l = listForm; listForm = function(kind, key){ _l(kind, key); if (kind !== "co" || !$("#l-name") || $("#l-doc")) return; const it = S.form.i >= 0 ? S.coords[S.form.i] : {};
    $("#l-status")?.closest(".fld")?.insertAdjacentHTML("afterend", fld("l-doc", "رقم كتاب التعيين أو التغيير", `<input class="f" id="l-doc" dir="ltr" value="${esc(it.doc || "")}"${S.admin ? "" : " disabled"}><span class="hint">إلزامي عند إضافة منسق أو تغيير اسمه أو جاليته أو صفته</span>`)); };
  const _s = saveList; saveList = async function(){ if (S.form?.conf?.ref !== "coords") return _s(); const i = S.form.i, o = i >= 0 ? S.coords[i] : {}, v = k => ($("#l-" + k)?.value || "").trim(), doc = v("doc");
    const ch = i < 0 || ["name", "comm", "role"].some(k => v(k) !== String(o[k] || "").trim()); if (ch && (!doc || (i >= 0 && doc === (o.doc || "")))) { toast(i < 0 ? "اكتب رقم كتاب تعيين المنسق" : "اكتب رقم كتاب التغيير الجديد"); return void $("#l-doc")?.focus(); }
    const C = S.form.conf; if (!C.fields.some(f => f[0] === "doc")) C.fields.push(["doc", "رقم الكتاب"]); return _s(); }; }

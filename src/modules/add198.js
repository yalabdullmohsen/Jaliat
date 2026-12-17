/* ================= v198 (JL-MOSQUES-UI): صفحة المساجد أوضح وأبسط (طلب يوسف 01/12/2026)
   1) الكشف بطاقات بدل جدول عريض يخرج عن الشاشة: الاسم بارز، والمنطقة والمحافظة تحته، والمنسق، وعدد الأنشطة ومكافآت الخطب جانبًا.
      البطاقات تُبنى من الجدول الذي تنتجه الأغلفة السابقة نفسها (الترقيم والمنسق ومكافآت الخطب والفلاتر)، فلا تضيع معلومة ولا يتكرر منطق.
   2) نافذة المسجد: ملخص في رأسها، وحقول مجمّعة (الاسم، ثم المنطقة والمحافظة جنبًا إلى جنب)، والروابط قبل التعليقات.
      سبب تعذّر التمرير فيها (مصلَح في add198.css): جسم النافذة شبكة بارتفاع محدد، ولوحات الروابط overflow:hidden
      فحدّها الأدنى صفر، فكانت الشبكة تضغطها إلى 11px بدل أن يطول المحتوى، فلا يبقى ما يُمرَّر. ================= */
const _vMosques198 = vMosques;
function mosCards198(h){ const t = document.createElement("template"); t.innerHTML = h;
  const wrap = t.content.querySelector(".table-wrap"), tb = wrap?.querySelector("table"); if (!tb) return h;
  const heads = [...tb.querySelectorAll("thead th")].map(th => th.textContent.trim());
  const cards = [...tb.querySelectorAll("tbody tr[data-open]")].map(tr => { const td = [...tr.children], cell = n => td[heads.indexOf(n)] || null, txt = n => (cell(n)?.textContent || "").trim();
    const no = txt("م"), name = txt("المسجد"), loc = [txt("المنطقة"), txt("المحافظة")].filter(s => s && s !== "—").join(" · "), acts = +txt("الأنشطة") || 0;
    const coord = (cell("المنسق")?.innerHTML || "").trim(), rew = txt("مكافآت الخطب");
    return `<button type="button" class="mq-card" data-open="${esc(tr.dataset.open)}" aria-label="${esc([name, loc, acts + " " + (acts === 1 ? "نشاط" : "أنشطة")].filter(Boolean).join("، "))}">${no ? `<span class="mq-no num">${esc(no)}</span>` : ""}
      <span class="mq-body"><span class="mq-name">${esc(name)}</span><span class="mq-loc">${esc(loc || "بلا منطقة")}</span>${coord ? `<span class="mq-coord"><svg><use href="#i-users"/></svg><span>${coord}</span></span>` : ""}</span>
      <span class="mq-side"><span class="mq-acts${acts ? "" : " none"}"><b class="num">${acts}</b><small>${acts === 1 ? "نشاط" : "أنشطة"}</small></span>${rew && rew !== "—" ? `<span class="mq-rew">${esc(rew)}</span>` : ""}</span></button>`; });
  /* سفاري يرفض outerHTML لعنصر أبوه template، فكانت صفحة المساجد لا تفتح على الآيفون */
  const out = document.createElement("template"); out.innerHTML = cards.length ? `<div class="mq-grid">${cards.join("")}</div>` : `<div class="empty">لا توجد مساجد مطابقة</div>`;
  wrap.closest(".panel").replaceWith(out.content); return t.innerHTML; }
vMosques = function(){ return mosCards198(_vMosques198()); };

const _listForm198 = listForm;
listForm = function(kind, key){ const r = _listForm198.apply(this, arguments); if (kind !== "mos" || S.form?.kind !== "list") return r;
  const b = $("#drawer .drawer-b"); if (!b) return r; const f = id => b.querySelector(`#${id}`)?.closest(".fld");
  const nm = f("l-name"), ar = f("l-area"), gv = f("l-gov"); if (!nm || !ar || !gv) return r;
  const sec = document.createElement("fieldset"); sec.className = "mq-sec"; sec.innerHTML = `<legend>بيانات المسجد</legend><div class="two"></div>`;
  nm.before(sec); sec.insertBefore(nm, sec.lastChild); sec.lastChild.append(ar, gv);
  const m = key === undefined ? null : mosBy[key];
  if (m) { const L = S.E.filter(e => e.mosque === m.id), nC = new Set(L.map(e => e.comm).filter(Boolean)).size, nK = b.querySelectorAll(".lk [data-prio-open^='kh:']").length;
    [...b.children].filter(c => c.classList.contains("hint") && /^الأنشطة في هذا المسجد/.test(c.textContent.trim())).forEach(c => c.remove());
    sec.insertAdjacentHTML("beforebegin", `<div class="mq-head"><span class="mq-ic"><svg><use href="#i-dome"/></svg></span><span class="mq-ht"><b>مسجد ${esc(m.name)}</b><span>${esc([m.area, m.gov].filter(Boolean).join(" · ") || "بلا منطقة")}</span></span>
      <span class="mq-chips"><span class="chip">${arCount(L.length, "نشاط")}</span>${nC ? `<span class="chip">${arCount(nC, "جالية")}</span>` : ""}${nK ? `<span class="chip gold">${arCount(nK, "خطيب")}</span>` : ""}</span></div>`);
    const cm = b.querySelector(":scope > #cmts"); if (cm) b.append(cm); }
  return r; };

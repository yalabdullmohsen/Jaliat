/* ================= v198 (JL-MOSQUES-UI): صفحة المساجد أوضح وأبسط (طلب يوسف 01/12/2026)
   1) الكشف بطاقات بدل جدول عريض يخرج عن الشاشة: الاسم بارز، والمنطقة والمحافظة تحته، والمنسق، وعدد الأنشطة ومكافآت الخطب جانبًا.
      v734: الصفحة كلها (اللسانان والفلاتر والبطاقات) من vMosques وحدها، بمرور واحد على الأنشطة.
   2) نافذة المسجد: ملخص في رأسها، وحقول مجمّعة (الاسم، ثم المنطقة والمحافظة جنبًا إلى جنب)، والروابط قبل التعليقات.
      سبب تعذّر التمرير فيها (مصلَح في add198.css): جسم النافذة شبكة بارتفاع محدد، ولوحات الروابط overflow:hidden
      فحدّها الأدنى صفر، فكانت الشبكة تضغطها إلى 11px بدل أن يطول المحتوى، فلا يبقى ما يُمرَّر. ================= */
function vMosques(){ const f = S.f, fri = jlFri(), t = f.mk181 === "les" ? "les" : "kh", q = String(f.mq || "").trim(), ty = f.mtype || "", link = mosLink(), cnt = {}, byT = {}, comms = {}, lessons = new Set();
  for (const e of S.E) { if (!e.mosque) continue; const m = e.mosque, type = String(e.type || ""); cnt[m] = (cnt[m] || 0) + 1; (byT[m] ||= []).push(type + " " + String(e.title || "")); if (e.comm) (comms[m] ||= new Set()).add(e.comm); if (!/خطبة/.test(type)) lessons.add(m); }
  const inTab = { kh:m => !fri || link.ids.has(m.id), les:m => lessons.has(m.id) }, n = k => S.mosques.filter(inTab[k]).length, num = m => +(String(m.id).match(/\d+/) || [0])[0];
  const rows = S.mosques.filter(m => inTab[t](m) && (!f.mgov || m.gov === f.mgov) && (!q || qhas(m.name + m.area, q)) && (!ty || (ty === "خطبة" ? link.ids.has(m.id) : (byT[m.id] || []).some(x => x.includes(ty))))).sort((a, b) => num(a) - num(b));
  /* المنسق: من جاليات الأنشطة المسجّلة في المسجد. ومكافآت الخطب: خطب الشهر المعروض لخطباء المسجد */
  const who = {}, coords = c => who[c] ??= (L => (M => (M.length ? M : L).map(k => esc(k.name)).join("، "))(L.filter(k => k.role === "منسق")))(S.coords.filter(k => k.comm === c && k.status !== "سابق" && k.name));
  const [y, mo] = srMonth(), F = new Set(fridays(y, mo)), done = {}; for (const [, r] of SR.rows) if (F.has(r.fri) && r.who !== "none") done[r.kh_id] = (done[r.kh_id] || 0) + 1;
  const mosq = (m, i) => { const acts = cnt[m.id] || 0, loc = [m.area, m.gov].map(x => String(x || "").trim()).filter(x => x && x !== "—").join(" · "), name = `مسجد ${String(m.name || "").trim()}`, unit = arNoun(acts, "نشاط");
    const co = [...(comms[m.id] || [])].map(c => coords(c) ? `${coords(c)} <span class="s">(${esc(c)})</span>` : "").filter(Boolean).join("<br>"), rew = (link.ids.get(m.id) || []).reduce((a, id) => a + (done[id] || 0), 0);
    return `<button type="button" class="mq-card" data-open="mos:${esc(m.id)}" aria-label="${esc([name, loc, `${acts} ${unit}`].filter(Boolean).join("، "))}"><span class="mq-no num">${i + 1}</span>
      <span class="mq-body"><span class="mq-name">${esc(name)}</span><span class="mq-loc">${esc(loc || "بلا منطقة")}</span>${co ? `<span class="mq-coord"><svg><use href="#i-users"/></svg><span>${co}</span></span>` : ""}</span>
      <span class="mq-side"><span class="mq-acts${acts ? "" : " none"}"><b class="num">${acts}</b><small>${unit}</small></span>${rew ? `<span class="mq-rew">${arCount(rew, "خطبة")}${SR.amtHidden ? "" : ` · ${esc(kd(rew * SR_KWD))} د.ك`}</span>` : ""}</span></button>`; };
  const tab = (k, l) => `<button type="button" role="tab" aria-selected="${k === t}" class="${k === t ? "on" : ""}" data-mk181="${k}">${l} <span class="num">${n(k)}</span></button>`, lost = fri && t === "kh" ? link.lost : [];
  return `<div class="vg-bar mk181" role="tablist" aria-label="المساجد">${tab("kh", fri ? "مساجد الجاليات (خطب الجمعة)" : "كل المساجد")}${tab("les", "مساجد الدروس والدورات")}</div>
  ${lost.length ? `<div class="check warn"><b>مساجد في كشف الخطباء غير مربوطة بقائمة المساجد: ${lost.length}</b><span>${lost.slice(0, 12).map(esc).join("، ")}${lost.length > 12 ? "…" : ""}. الاسم مختلف عن المسجّل في القائمة.</span></div>` : ""}<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input type="search" id="mq" class="f" placeholder="ابحث باسم المسجد أو المنطقة…" value="${esc(f.mq || "")}" data-fk="mq"></div>
    <select class="f" data-fk="mgov">${opts(GOVS, f.mgov, "كل المحافظات")}</select>
    <select class="f" data-fk="mtype">${MQ_TYPES.filter(x => fri || x[0] !== "خطبة").map(([v, l]) => `<option value="${v}"${v === ty ? " selected" : ""}>${l}</option>`).join("")}</select>${S.canWrite ? `<button class="btn btn-primary" data-new="mos"><svg width="16" height="16"><use href="#i-plus"/></svg>إضافة مسجد</button>` : ""}<span class="count">${arCount(rows.length, "مسجد")}</span></div>
  ${rows.length ? `<div class="mq-grid">${rows.map(mosq).join("")}</div>` : `<div class="empty">لا توجد مساجد مطابقة</div>`}`; }

hookOn("listForm:done", (kind, key) => { if (kind !== "mos" || S.form?.kind !== "list") return;
  const b = $("#drawer .drawer-b"); if (!b) return; const f = id => b.querySelector(`#${id}`)?.closest(".fld");
  const nm = f("l-name"), ar = f("l-area"), gv = f("l-gov"); if (!nm || !ar || !gv) return;
  const sec = document.createElement("fieldset"); sec.className = "mq-sec"; sec.innerHTML = `<legend>بيانات المسجد</legend><div class="two"></div>`;
  nm.before(sec); sec.insertBefore(nm, sec.lastChild); sec.lastChild.append(ar, gv);
  const m = key === undefined ? null : mosBy[key];
  if (m) { const L = S.E.filter(e => e.mosque === m.id), nC = new Set(L.map(e => e.comm).filter(Boolean)).size, nK = b.querySelectorAll(".lk [data-prio-open^='kh:']").length;
    [...b.children].filter(c => c.classList.contains("hint") && /^الأنشطة في هذا المسجد/.test(c.textContent.trim())).forEach(c => c.remove());
    sec.insertAdjacentHTML("beforebegin", `<div class="mq-head"><span class="mq-ic"><svg><use href="#i-dome"/></svg></span><span class="mq-ht"><b>مسجد ${esc(m.name)}</b><span>${esc([m.area, m.gov].filter(Boolean).join(" · ") || "بلا منطقة")}</span></span>
      <span class="mq-chips"><span class="chip">${arCount(L.length, "نشاط")}</span>${nC ? `<span class="chip">${arCount(nC, "جالية")}</span>` : ""}${nK ? `<span class="chip gold">${arCount(nK, "خطيب")}</span>` : ""}</span></div>`);
    const cm = b.querySelector(":scope > #cmts"); if (cm) b.append(cm); } }, "add198:listForm");

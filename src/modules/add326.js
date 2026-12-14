/* ================= v326: نشاطات كل منسق وكل خطيب وكل محاضر (طلب يوسف 14/12/2026) =================
   - صفحة «المنسقون»: بجانب كل منسق زر بعدد أنشطة جاليته يفتح قائمتها، وتبويب «المحاضرون» يعرض كل محاضر وعدد أنشطته.
   - «قاعدة الخطباء»: بجانب كل خطيب زر بدروسه المسجلة (حين يكون محاضرًا) ومساجد خطبته.
   - القائمة نافذة جانبية فيها كل نشاط بنوعه ومسجده وأيامه ووقته وحالته، والضغط على النشاط يفتحه. */
const paSplit = s => String(s || "").split(/\s*\/\s*|،\s*/).map(x => x.trim()).filter(Boolean);
const paMatch = (name, e) => { const k = nkey(name); return !!k && paSplit(e.lect).some(l => nkey(l) === k); };
const paSort = L => [...L].sort((a, b) => (RUN(b) ? 1 : 0) - (RUN(a) ? 1 : 0) || (a.n || 0) - (b.n || 0));
function paRow(e){ const days = e.daily ? "يوميًا" : (e.days || []).map(d => DAYS[d]).filter(Boolean).join("، ");
  return `<button type="button" class="pa-i" data-open="act:${esc(e.id)}"><span class="pa-t"><b>${esc(e.type || "نشاط")}${e.mosName ? ` · ${esc(e.mosName)}` : ""}</b>
    <span class="s">${esc([days, e.time, e.lect && `المحاضر: ${e.lect}`, e.comm].filter(Boolean).join(" · "))}</span></span><span class="chip ${RUN(e) ? "ok" : ""}">${esc(e.st || "")}</span></button>`; }
function paSheet(title, sub, L, extra){ const R = paSort(L), run = R.filter(RUN).length;
  openDrawer(title, `<div class="pa-h"><span>${esc(sub)}</span><span class="chip">${arCount(R.length, "نشاط")}${run ? ` · ${run} جارٍ` : ""}</span></div>${extra || ""}
    <div class="pa-l">${R.map(paRow).join("") || `<div class="empty">لا أنشطة مسجّلة</div>`}</div>`, ""); }
const paCo = c => S.E.filter(e => e.comm === c.comm);
const paLects = () => { const m = new Map(); for (const e of S.E) for (const l of paSplit(e.lect)) { const k = nkey(l); if (!k) continue; const x = m.get(k) || { name:l, L:[] }; x.L.push(e); m.set(k, x); } return [...m.values()]; };
/* صفحة المنسقين: تبويب المنسقون / المحاضرون، وزر الأنشطة بجانب كل منسق */
const _vCoords326 = vCoords;
vCoords = function(){ const tab = S.f.cotab === "lect" ? "lect" : "co";
  const seg = `<div class="seg pa-seg"><button type="button" data-cotab="co" class="${tab === "co" ? "on" : ""}">المنسقون</button><button type="button" data-cotab="lect" class="${tab === "lect" ? "on" : ""}">المحاضرون</button></div>`;
  if (tab === "co") return seg + _vCoords326().replace(/(<div class="corow" role="button" tabindex="0" data-open="co:(\d+)">[\s\S]*?)(<\/div>)(?=\s*(?:<div class="corow"|<\/div>))/g, (m, body, i, end) => {
    const c = S.coords[+i]; if (!c) return m; const n = paCo(c).length; return body + `<button type="button" class="chip pa-b" data-pa="co" data-pak="${i}" title="عرض أنشطة الجالية">${arCount(n, "نشاط")}</button>` + end; });
  const q = nkey(S.f.paq || ""), L = paLects().filter(x => !q || nkey(x.name + " " + x.L.map(e => e.comm).join(" ")).includes(q)).sort((a, b) => b.L.filter(RUN).length - a.L.filter(RUN).length || b.L.length - a.L.length);
  return seg + `<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input class="f" id="paq" placeholder="ابحث باسم المحاضر أو الجالية…" value="${esc(S.f.paq || "")}" data-fk="paq"></div><span class="count">${arCount(L.length, "محاضر")}</span></div>
    <div class="panel"><div class="list">${L.map((x, i) => `<button type="button" class="li" data-pa="lect" data-pak="${esc(x.name)}"><span class="rk num">${i + 1}</span><span><span class="t">${esc(x.name)}</span><br><span class="s">${esc([...new Set(x.L.map(e => e.comm).filter(Boolean))].join("، "))}</span></span><span class="pill">${arCount(x.L.length, "نشاط")}</span></button>`).join("") || `<div class="empty">لا نتائج</div>`}</div></div>`; };
/* قاعدة الخطباء: زر الأنشطة بجانب اسم كل خطيب */
hookOn("afterRender:chain", function(v){ if (v !== "khdb") return;
  document.querySelectorAll(".kdb-t tbody tr td.nm").forEach(td => { if (td.querySelector(".pa-b")) return; const name = (td.firstChild && td.firstChild.nodeType === 3 ? td.firstChild.nodeValue : td.textContent).trim(); if (!name) return;
    const n = S.E.filter(e => paMatch(name, e)).length, k = [...S.khatibs.values()].filter(x => nkey(x.pri) === nkey(name) || nkey(x.bak) === nkey(name)).length;
    const b = document.createElement("button"); b.type = "button"; b.className = "chip pa-b"; b.dataset.pa = "kh"; b.dataset.pak = name; b.textContent = n ? arCount(n, "نشاط") : k ? "خطبه" : "لا أنشطة"; td.appendChild(document.createTextNode(" ")); td.appendChild(b); }); }, "add326:kh");
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-pa],[data-cotab]"); if (!t) return; ev.stopPropagation(); const D = t.dataset;
  if (D.cotab) { S.f.cotab = D.cotab; return render(); }
  if (D.pa === "co") { const c = S.coords[+D.pak]; if (!c) return; return paSheet(`أنشطة ${c.name}`, `${c.role || "منسق"} · ${c.comm || "بلا جالية"}`, paCo(c)); }
  if (D.pa === "lect") { const x = paLects().find(y => y.name === D.pak); return paSheet(`أنشطة ${D.pak}`, "محاضر", x ? x.L : []); }
  if (D.pa === "kh") { const name = D.pak, K = [...S.khatibs.values()].filter(x => nkey(x.pri) === nkey(name) || nkey(x.bak) === nkey(name));
    const extra = K.length ? `<div class="pa-k"><b>خطبة الجمعة</b>${K.map(x => `<span>${esc(x.mosque || x.label || "")} <span class="s">${nkey(x.pri) === nkey(name) ? "أساسي" : "احتياط"}</span></span>`).join("")}</div>` : "";
    return paSheet(`أنشطة ${name}`, "خطيب", S.E.filter(e => paMatch(name, e)), extra); } }, true);

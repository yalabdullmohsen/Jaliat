/* ================= v398 (قرارات يوسف 16/12/2026): المنسق أولًا، ثم خطباؤه تحته، ثم مساجدهم =================
   1) صفحة «المنسقون»: بجانب كل منسق زر بعدد خطبائه يفتح قائمتهم ومساجدهم (الأساسي والاحتياطي، ومن سجّل تحته في البوابة بلا مسجد).
   2) «لم يُحدد منسقها»: اقتراح جاهز من حساب الخطيب أو المحاضر (coord_suggest)، يعتمده أي موظف في القسم بضغطة، واحدًا أو الكل.
      من سجّل خطيبه الأساسي تحت منسق واحد يُنسب له في الخادم تلقائيًا (private.kh_adopt) فلا يصل إلى هنا.
   3) منع الخطيب من غير مسجده ومنع المنسق الموقوف من البوابة في الخادم: docs/migrations/2026-12-16_v398_coord_first.sql */
const CF368 = { sug:{}, busy:false };
async function cfLoad(){ if (!S.canWrite) return; const { data, error } = await sb.rpc("coord_suggest"); if (error) throw error; CF368.sug = data && typeof data === "object" && !Array.isArray(data) ? data : {}; }
/* المقترح الوحيد لكل سجل ظاهر؛ ما له أكثر من منسق يختاره الموظف بنفسه */
const cfOne = () => Object.entries(CF368.sug).filter(([k, L]) => L.length === 1 && caOpen((k[0] === "k" ? S.khatibs : S.acts).get(k.slice(2))?.comm)).map(([k, L]) => [k, L[0].comm]);
const cfKh = comm => { const out = [], seen = new Set(); for (const [id, k] of S.khatibs) if (k.comm === comm) for (const r of ["pri", "bak"]) { const n = String(k[r] || "").trim(); if (!n || n === "لا يوجد") continue; seen.add(nkey(n)); out.push({ id, n, r, m:k.mosque || "", a:k.area || "" }); }
  const extra = (S.pacc || []).filter(a => a.comm === comm && a.role === "شيخ" && a.name && !seen.has(nkey(a.name))).map(a => a.name); return { L:out.sort((x, y) => (x.r === "pri" ? 0 : 1) - (y.r === "pri" ? 0 : 1) || x.n.localeCompare(y.n, "ar")), extra:[...new Set(extra)] }; };
const cfCount = comm => { const x = cfKh(comm); return new Set(x.L.map(y => nkey(y.n))).size + x.extra.length; };
function cfSheet(c){ const x = cfKh(c.comm);
  openDrawer(`خطباء ${c.name}`, `<div class="pa-h"><span>${esc(`${c.role || "منسق"} · ${c.comm || ""}`)}</span><span class="chip">${esc(arCount(cfCount(c.comm), "خطيب"))}</span></div><div class="pa-l">`
    + (x.L.map(y => `<button type="button" class="pa-i" data-open="kh:${esc(y.id)}"><span class="pa-t"><b>${esc(y.n)}</b><span class="s">${esc([y.m, y.a].filter(Boolean).join(" · "))}</span></span><span class="chip ${y.r === "pri" ? "ok" : ""}">${esc(y.r === "pri" ? "أساسي" : "احتياط")}</span></button>`).join("")
      + x.extra.map(n => `<div class="pa-i cf-x"><span class="pa-t"><b>${esc(n)}</b><span class="s">مسجّل في البوابة، بلا مسجد خطبة</span></span></div>`).join("") || `<div class="empty">لا خطباء مسجلون تحته</div>`) + `</div>`, ""); }
hookOn("boot9", bootLate(() => { cfLoad().then(() => { if ($("#drawer").hidden && ["khatibs", "fix"].includes(S.view)) render(); }).catch(e => logErr("add368:load", e)); }), "add368:boot");
hookOn("afterRender:chain", function(v){
  if (v === "coords") document.querySelectorAll('.corow[data-open^="co:"]').forEach(r => { if (r.querySelector(".cf-w")) return; const i = r.dataset.open.slice(3), c = S.coords[+i], a = r.querySelector(".pa-b"), n = c && c.role === "منسق" ? cfCount(c.comm) : 0; if (!a && !n) return;
    const w = document.createElement("span"); w.className = "cf-w"; if (a) w.appendChild(a); r.appendChild(w); if (!n) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "chip pa-b cf-b"; b.dataset.cfco = i; b.title = "عرض خطباء المنسق ومساجدهم"; b.textContent = arCount(n, "خطيب"); w.prepend(b); });
  if (!S.canWrite || !document.querySelector(".ca-p")) return; const one = cfOne(), p = document.querySelector(".ca-p");
  if (one.length && !p.querySelector(".cf-all")) p.querySelector("summary").insertAdjacentHTML("afterend", `<div class="cf-all"><span>${esc(`${arCount(one.length, { one:"اقتراح واحد", two:"اقتراحان", few:"اقتراحات", many:"اقتراحًا" })} جاهز من حسابات الخطباء تحت منسقيهم`)}</span><button type="button" class="btn btn-primary" data-cfall>اعتماد كل المقترحات</button></div>`);
  p.querySelectorAll("select[data-ca]").forEach(s => { const L = CF368.sug[s.dataset.ca], box = s.closest(".ca-r"); if (!L || !L.length || !box || box.querySelector(".cf-s")) return;
    box.insertAdjacentHTML("beforeend", `<span class="cf-s">${L.map(x => `<button type="button" class="btn" data-cfk="${esc(s.dataset.ca)}" data-cfc="${esc(x.comm)}"><b>${esc("اعتماد: " + x.comm)}</b><span class="s">${esc(x.why)}</span></button>`).join("")}</span>`); }); }, "add368:ui");
async function cfApply(L){ if (CF368.busy) return; CF368.busy = true; let n = 0;
  try { for (const [k, c] of L) { await caSet([k], c); delete CF368.sug[k]; n++; } toast(`✓ اعتُمد ${arCount(n, { one:"اقتراح واحد", two:"اقتراحان", few:"اقتراحات", many:"اقتراحًا" })}`); } catch (e) { writeFail(e); } finally { CF368.busy = false; }
  S.f.caop = 1; const y = scrollY; render(); scrollTo(0, y); cfLoad().then(() => { if ($("#drawer").hidden && S.view === "khatibs") { render(); scrollTo(0, y); } }).catch(e => logErr("add368:reload", e)); }
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-cfco],[data-cfk],[data-cfall]"); if (!t) return; ev.preventDefault(); ev.stopPropagation(); const D = t.dataset;
  if (D.cfco !== undefined) { const c = S.coords[+D.cfco]; return void (c && cfSheet(c)); }
  if (D.cfk) { t.disabled = true; return void cfApply([[D.cfk, D.cfc]]); }
  const L = cfOne(); if (L.length && await uiDialog({ title:"اعتماد المقترحات", msg:`يُحدَّد المنسق في ${arCount(L.length, "سجل")} حسب من سجّل الخطيب أو المحاضر تحته. ما له أكثر من منسق يبقى لاختيارك.`, ok:"اعتماد" })) { t.disabled = true; cfApply(L); } }, true);

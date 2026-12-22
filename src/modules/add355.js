/* ================= v384 (طلب يوسف 16/12/2026): «أيقونة في خطب الجمعة: استبدالات» =================
   صفحة واحدة لكل ما يخص الخطيب البديل: طلبات البوابة بانتظار الاعتماد، والاستبدالات القادمة، والسابقة وهل دخلت كشف المكافآت،
   واستبدال جديد باختيار المسجد والجمعة (النافذة نفسها في جدول الجمعة: ksForm). */
TITLES.swaps = "استبدالات الخطبة";
const SW355 = { m:"", f:"", q:"", t:0 };
const sw355Mos = id => { const k = S.khatibs.get(id) || {}; return `${k.mosque || "—"}${k.area ? ` (${k.area})` : ""}`; };
const sw355Row = (date, mos, orig, sub, meta, chip, act) => `<article class="sw-r"><div class="sw-d"><b class="num">${esc(date)}</b></div><div class="sw-m"><b>${esc(mos)}</b>
  <span class="sw-p">${sub ? `<span class="sub-mk">بديل</span> <b>${esc(sub)}</b>` : `<span class="chip bad">بلا بديل</span>`}${orig ? ` <span class="s">${esc("بدل " + orig)}</span>` : ""}</span>${meta ? `<span class="s">${esc(meta)}</span>` : ""}</div><div class="sw-a">${chip ? `<span class="chip ${esc(chip[1])}">${esc(chip[0])}</span>` : ""}` + act + `</div></article>`;
const sw355Sec = (t, n, body, empty) => `<section class="panel sw-s"><div class="panel-h"><h3>${esc(t)}</h3><span class="chip">${esc(String(n))}</span></div>` + (n ? body : `<div class="empty">${esc(empty)}</div>`) + `</section>`;
/* Confirm only from an actual sermon row, not from proposed/reward-import rows. */
function sw355Actual(s, row){
  if (!row || srPendingReward(row) || !["other","bak"].includes(row.who)) return false;
  const cid = srCivil(s.sub_cid), actualCivil = srCivil(row.pid);
  if (cid && actualCivil) return cid === actualCivil;
  const name = nkey(s.sub_name || "");
  return !!name && name === nkey(row.name || "");
}
/* بحث واحد (طلب يوسف 22/12/2026): يرشّح القوائم الثلاث، ويعرض المساجد المطابقة لاستبدال خطيبها بضغطة */
const sw355Hit = (...v) => { const q = nkey(SW355.q); return !q || qhas(v.filter(Boolean).join(" "), q); };
const sw355Kh = id => { const k = S.khatibs.get(id) || {}; return [k.mosque, k.area, k.comm, k.pri, k.bak, k.pph, k.bph, k.pid, k.bid]; };
function sw355Pick(){ if (!nkey(SW355.q)) return ""; const L = [...S.khatibs.keys()].filter(id => sw355Hit(...sw355Kh(id))).sort((a, b) => sw355Mos(a).localeCompare(sw355Mos(b), "ar"));
  return `<div class="panel sw-res">${L.slice(0, 8).map(id => `<button type="button" class="li" data-sw355mos="${esc(id)}"><span><b>${esc(sw355Mos(id))}</b><br><span class="s">${esc(["الخطيب: " + (S.khatibs.get(id)?.pri || "غير محدد"), S.khatibs.get(id)?.comm].filter(Boolean).join(" · "))}</span></span></button>`).join("") || `<div class="empty">لا مسجد مطابق</div>`}${L.length > 8 ? `<div class="s">${esc(arCount(L.length - 8, "مسجد"))} غيرها، اكتب اسمًا أدق</div>` : ""}</div>`; }
function vSwaps(){
  if (!KS.loaded || !KT.loaded || !SR.loaded) { ktReady().then(() => { if (S.view === "swaps") render(); }).catch(e => logErr("add355:load", e)); return `<div class="loading">جارٍ تحميل الاستبدالات…</div>`; }
  const W = S.canWrite, rq = (S.reqs || []).filter(r => isSubst(r) && SB353.open(r.status) && sw355Hit(rqNo(r), r.data?.coord, ...(r.data?.acts || []).flatMap(a => [a.mosque, a.mosRaw, a.sub, a.khatib]))), no = id => { const r = id && (S.reqs || []).find(x => x.id === id); return r ? `طلب البوابة ${rqNo(r)}` : ""; };
  const all = [...KS.swaps.values()], shown = all.filter(s => sw355Hit(s.sub_name, s.orig_name, s.reason, no(s.req_id), ...sw355Kh(s.kh_id))), up = shown.filter(s => s.fri >= TODAY).sort((a, b) => a.fri.localeCompare(b.fri)), old = shown.filter(s => s.fri < TODAY).sort((a, b) => b.fri.localeCompare(a.fri));
  const known = all.filter(s => khOptionalBackup204(s.sub_name));
  const confirmed = known.filter(s => s.fri <= TODAY && sw355Actual(s, SR.rows.get(s.fri + "|" + s.kh_id)));
  const summary = KS.ok && SR.ok !== false ? `<div class="panel sw-summary"><b>استبدالات الخطبة · آخر ١٢٠ يومًا وما هو مجدول بعدها</b><span>مسجلة باسم بديل: <strong>${esc(String(known.length))}</strong></span><span>ألقاها البديل حسب سجل الخطب: <strong>${esc(String(confirmed.length))}</strong></span></div>` : `<p class="err">تعذّر التحقق من الأعداد كاملة. حدّث الصفحة وحاول مرة أخرى.</p>`;
  const tmp = KT.list.filter(t => t.d_to >= TODAY && sw355Hit(t.name, t.note, ...sw355Kh(t.kh_id))).sort((a, b) => a.d_from.localeCompare(b.d_from));
  const reqs = rq.map(r => { const a = (r.data?.acts || [])[0] || {}, F = a.fridays || []; return sw355Row(F[0] ? fmt(F[0]) : "—", a.mosque || a.mosRaw || "—", khByMosque(a.mosque)?.[1]?.pri || "", a.sub, [rqNo(r), r.data?.coord, a.reason, arCount(F.length, "جمعة")].filter(Boolean).join(" · "), null,
    `<button type="button" class="btn btn-primary" data-sw355req="${esc(r.id)}">${W ? "مراجعة واعتماد" : "عرض"}</button>`); }).join("");
  const upH = up.map(s => sw355Row(fmt(s.fri), sw355Mos(s.kh_id), s.orig_name, s.sub_name, [s.reason, no(s.req_id)].filter(Boolean).join(" · "), null, W ? `<button type="button" class="btn btn-ghost" data-ksopen="${esc(s.fri)}|${esc(s.kh_id)}">تغيير</button>` : "")).join("")
    + tmp.map(t => sw355Row(fmt(t.d_from), sw355Mos(t.kh_id), S.khatibs.get(t.kh_id)?.pri || "", t.name, [`فترة حتى ${fmt(t.d_to)}`, t.note].filter(Boolean).join(" · "), null, W ? `<button type="button" class="btn btn-ghost" data-ktopen="${esc(t.kh_id)}">الفترة</button>` : "")).join("");
  const oldH = old.map(s => { const x = SR.rows.get(s.fri + "|" + s.kh_id), chip = !khOptionalBackup204(s.sub_name) ? ["بلا بديل", "bad"] : !x ? ["لم يُسجّل الإلقاء", "warn"] : srPendingReward(x) ? ["مقترح؛ يحتاج مراجعة", "warn"] : x.who === "none" ? ["لم تُلقَ", "bad"] : x.who === "pri" ? ["سُجّلت للأساسي", "warn"] : sw355Actual(s, x) ? ["ألقاها البديل المسجّل", "ok"] : ["لم تتطابق بيانات البديل", "warn"];
    return sw355Row(fmt(s.fri), sw355Mos(s.kh_id), s.orig_name, s.sub_name, [s.reason, no(s.req_id)].filter(Boolean).join(" · "), chip, ""); }).join("");
  const fr = []; for (let d = nextFri(), i = 0; i < 12; i++, d = addDays(d, 7)) fr.push(d);
  const opt = (v, l, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(l)}</option>`;
  const none = x => nkey(SW355.q) ? "لا نتيجة مطابقة للبحث" : x;
  return summary + `<div class="toolbar sw-find"><div class="search"><svg aria-hidden="true"><use href="#i-search"/></svg><input class="f" id="sw355-q" type="search" autocomplete="off" aria-label="بحث في الاستبدالات" placeholder="ابحث بالمسجد أو الخطيب أو البديل أو رقم الطلب" value="${esc(SW355.q)}"></div></div>` + (W ? sw355Pick() : "") + `${W ? `<div class="toolbar sw-new"><select class="f" id="sw355-m" aria-label="المسجد"><option value="">اختر المسجد</option>${[...S.khatibs.keys()].map(id => [id, sw355Mos(id)]).sort((a, b) => a[1].localeCompare(b[1], "ar")).map(x => opt(x[0], x[1], x[0] === SW355.m)).join("")}</select>
      <select class="f" id="sw355-f" aria-label="الجمعة">${fr.map(f => opt(f, "الجمعة " + fmt(f), f === SW355.f)).join("")}</select><button type="button" class="btn btn-primary" data-sw355new>استبدال خطيب</button></div>` : ""}` + sw355Sec("بانتظار الاعتماد من البوابة", rq.length, reqs, none("لا طلبات استبدال معلقة"))
    + sw355Sec("الاستبدالات القادمة", up.length + tmp.length, upH, none("لا استبدالات قادمة")) + sw355Sec("السابقة (آخر 4 أشهر)", old.length, oldH, none("لا استبدالات سابقة")); }
const _render355 = render;
render = function(){ if (S.view === "circ") { const a = $("#add-act"); if (a) a.hidden = true; $("#title").textContent = TITLES.circ; $("#view").innerHTML = vCirc(); if (typeof afterRender === "function") afterRender("circ"); return; } /* دُمج غلاف التعاميم (add367) هنا */
  if (S.view !== "swaps") return _render355.apply(this, arguments);
  const a = $("#add-act"); if (a) a.hidden = true; $("#title").textContent = TITLES.swaps; $("#view").innerHTML = vSwaps(); if (typeof afterRender === "function") afterRender("swaps");
  const fo = S.focus === "sw355-q" && $("#sw355-q"); if (fo) { S.focus = null; fo.focus(); fo.setSelectionRange(fo.value.length, fo.value.length); }
  const g = vgOf("swaps"), A = g ? vgAllowed(g) : []; if (A.length > 1 && !$("#view > .vg-bar")) { $("#view").insertAdjacentHTML("afterbegin", `<div class="vg-bar" role="tablist" aria-label="${esc(g.title)}">${A.map(x => `<button type="button" role="tab" aria-selected="${x[0] === "swaps" ? "true" : "false"}" class="${x[0] === "swaps" ? "on" : ""}" data-vgtab="${esc(x[0])}">${esc(x[1])}</button>`).join("")}</div>`); $("#title").textContent = g.title; } };
{ const g = VGROUPS.find(x => x.title === "خطب الجمعة"), i = g ? g.tabs.findIndex(t => t[0] === "fsched") : -1; if (i >= 0 && !g.tabs.some(t => t[0] === "swaps")) g.tabs.splice(i + 1, 0, ["swaps", "استبدالات الخطبة"]); }
hookOn("afterRender:pre", function(){ const nav = $("#nav"), a = nav?.querySelector('button[data-nav="fsched"]'); if (!a || nav.querySelector('[data-nav="swaps"]')) return;
  a.insertAdjacentHTML("afterend", `<button data-nav="swaps"${a.hidden ? " hidden" : ""}><svg><use href="#i-users"/></svg><span>استبدالات الخطبة</span></button>`); }, "add355:nav");
document.addEventListener("change", ev => { if (ev.target.id === "sw355-m") SW355.m = ev.target.value; if (ev.target.id === "sw355-f") SW355.f = ev.target.value; });
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-sw355new],[data-sw355req],[data-sw355mos]"); if (!t) return;
  if (t.dataset.sw355mos) { SW355.m = t.dataset.sw355mos; return void ksForm($("#sw355-f")?.value || nextFri(), SW355.m); }
  if (t.dataset.sw355req) return void reqForm(t.dataset.sw355req); const m = $("#sw355-m")?.value, f = $("#sw355-f")?.value; if (!m) { $("#sw355-m")?.focus(); return toast("اختر المسجد أولًا"); } ksForm(f, m); });

/* Direct entry from the staff portal, using the same navigation permission. */
hookOn("afterRender:chain", function(v){
  if (v !== "portal") return;
  const group = vgOf("swaps"), view = $("#view");
  if (!view || view.querySelector(".sw-portal") || !group || !vgAllowed(group).some(([id]) => id === "swaps")) return;
  view.insertAdjacentHTML("afterbegin", '<div class="sw-portal"><button type="button" class="btn btn-ghost" data-sw355view>استبدالات الخطبة</button></div>');
}, "add355:portal");
document.addEventListener("click", ev => {
  if (ev.target.closest?.("[data-sw355view]")) go("swaps");
});
document.addEventListener("input", ev => { if (ev.target.id !== "sw355-q") return; SW355.q = ev.target.value; S.focus = "sw355-q"; clearTimeout(SW355.t); SW355.t = setTimeout(() => { if (S.view === "swaps") render(); }, 200); });

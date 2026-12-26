/* ================= v101: استبدال خطيب الجمعة بضغطة (طلب يوسف «سهل عملية استبدال الخطيب بخطيب احتياط او بديل») ================= */
/* الجداول: khatib_swaps (البديل وسببه لكل مسجد وجمعة) وkhatib_reserve (احتياط كل جالية)، في 2026-11-25_khatib_swaps.sql.
   في المكافآت، الاستبدال اقتراح فقط؛ سجل الإلقاء الفعلي هو المرجع. */
const KS = { swaps:new Map(), reserve:[], loaded:false, ok:true };
const KS_REASONS = ["مرض", "سفر", "اعتذار", "غيره"];
async function ksLoad(){ const [a, b] = await Promise.all([sb.from("khatib_swaps").select("*").gte("fri", addDays(TODAY, -120)), sb.from("khatib_reserve").select("*").order("comm")]);
  KS.ok = !a.error && !b.error;
  if (!KS.ok) { console.info("الاستبدال يحتاج تطبيق الترحيل:", (a.error || b.error).message); }
  if (a.data) KS.swaps = new Map(a.data.map(r => [r.fri + "|" + r.kh_id, r])); KS.reserve = b.data || KS.reserve || []; KS.loaded = true; }
/* الخطيب في الجمعة: الاستبدال يغلب المخطَّط، وسجل الإلقاء الفعلي يغلب الاثنين */
FS_ST.swap = ["مُستبدَل", "gold"];
/* البدلاء المقترحون: احتياط المسجد، ثم احتياط الجالية، ثم خطباء الجالية نفسها، ثم الأقرب منطقة؛ بلا من عنده خطبة في الجمعة نفسها */
function ksCandidates(fri, id){ const okSet = new Set(kdbEligible(id).map(p => fsName(p.name))); const k = S.khatibs.get(id), busy = new Set(), out = [], seen = new Set();
  for (const [oid, ok] of S.khatibs) { if (oid === id) continue; const n = fsCell(fri, oid, ok).name; if (n) busy.add(fsName(n)); }
  const cur = fsName(fsCell(fri, id, k).name || k.pri);
  /* من اعتذر أو استُبدل في الجمعة نفسها لا يُقترح بديلًا لمسجد آخر */
  for (const sw of KS.swaps.values()) if (sw.fri === fri && sw.orig_name) busy.add(fsName(sw.orig_name));
  const add = (name, phone, why, rank) => { const n = fsName(name); if (!n || n === cur || busy.has(n) || seen.has(n)) return; seen.add(n); out.push({ name, phone:phone || "", why, rank }); };
  if (k.bak) add(k.bak, k.bph, "احتياط هذا المسجد", 0);
  KS.reserve.filter(r => r.comm === k.comm).forEach(r => add(r.name, r.phone, "احتياط الجالية", 1));
  for (const [, o] of S.khatibs) if (o.comm === k.comm) { add(o.pri, o.pph, `يخطب بلغة الجالية في ${o.mosque || ""}`, 2); add(o.bak, o.bph, `احتياط بلغة الجالية في ${o.mosque || ""}`, 2); }
  for (const [, o] of S.khatibs) { const r = o.area && o.area === k.area ? 3 : o.gov && o.gov === k.gov ? 4 : 5; if (r < 5) { add(o.pri, o.pph, `قريب: ${o.area || o.gov}`, r); add(o.bak, o.bph, `قريب: ${o.area || o.gov}`, r); } }
  return out.sort((a, b) => a.rank - b.rank).filter(c => okSet.has(fsName(c.name))); }
function ksFormBase(fri, id){ if (!KS.ok) return toast("الاستبدال يحتاج تطبيق ترحيل khatib_swaps أولًا"); const k = S.khatibs.get(id); if (!k) return; const C = ksCandidates(fri, id), cur = fsCell(fri, id, k).name || k.pri || "—";
  S.form = { kind:"kswap", fri, id };
  openDrawer(`استبدال خطيب ${k.mosque || ""}`, `<div class="check"><b>الجمعة ${fmt(fri)} · الخطيب الحالي: ${esc(cur)}</b><span>${esc([k.comm, k.area, k.gov].filter(Boolean).join(" · "))}</span></div>
    ${fld("ks-r", "السبب", `<div class="seg ks-r">${KS_REASONS.map((r, i) => `<button type="button" class="${i === 2 ? "on" : ""}" data-ksr="${r}">${r}</button>`).join("")}</div>`)}
    <h4 class="pa-h">بدلاء مقترحون <span class="chip">${C.length}</span></h4><div class="pa-l ks-l">${C.slice(0, 12).map((c, i) => `<button type="button" class="li ks-c" data-ksc="${i}"><span><b>${esc(c.name)}</b>${c.phone ? ` · <bdi dir="ltr">${esc(c.phone)}</bdi>` : ""}<br><span class="s">${esc(c.why)}</span></span></button>`).join("") || `<div class="empty">لا بديل متاح في هذه الجمعة؛ أضف احتياطًا للجالية أو اكتب الاسم.</div>`}</div>
    ${fld("ks-n", "أو بديل آخر", `<div class="g2"><input class="f" id="ks-n" placeholder="اسم الخطيب"><input class="f" id="ks-p" placeholder="هاتفه" dir="ltr"></div>`)}
    <span class="hint">الضغط على بديل يستبدل فورًا. «بلا بديل الآن» يسجّل الاعتذار ويُبقي الجمعة في التنبيه العاجل.</span>`,
    `<button class="btn btn-primary" data-ksgo>استبدال بالاسم المكتوب</button><button class="btn" data-ksnone>بلا بديل الآن</button>${KS.swaps.has(fri + "|" + id) && !SR.rows.has(fri + "|" + id) ? `<button class="btn" data-ksback>إرجاع الأساسي</button>` : ""}<button class="btn btn-ghost" data-close>إلغاء</button>`);
  S.form.cands = C; }
async function ksSave(sub, phone, cid){ const f = S.form; if (f?.kind !== "kswap") return; const k = S.khatibs.get(f.id), reason = $(".ks-r .on")?.dataset.ksr || "اعتذار";
  /* استبدال سجّله زميل أو اعتُمد من طلب المنسق بعد فتح النافذة: لا يُكتب فوقه إلا بتأكيد */
  const { data:now, error:e0 } = await sb.from("khatib_swaps").select("sub_name,req_id,note").eq("fri", f.fri).eq("kh_id", f.id).maybeSingle(); if (e0) return writeFail(e0); if (S.form !== f) return;
  const seen = KS.swaps.get(f.fri + "|" + f.id);
  if (now && now.sub_name && now.sub_name !== (sub || "") && (now.req_id || now.sub_name !== (seen?.sub_name || "")) && !(await uiConfirm(now.req_id ? `اعتُمد ${now.sub_name} بطلب المنسق. الاستبدال الجديد يحل محله.` : `سجّل زميلك ${now.sub_name} لهذه الجمعة. الاستبدال الجديد يحل محله.`, { title:"يوجد بديل مسجّل", ok:"استبداله", danger:true }))) return;
  const was = /ط-(\d+)/.exec(now?.note || "")?.[1]; let old = null; if (now?.req_id || was) { const q = await sb.from("requests").select("id,no").eq(now.req_id ? "id" : "no", now.req_id || +was).maybeSingle(); if (q.error) return writeFail(q.error); old = q.data; if (S.form !== f) return; }
  const row = { fri:f.fri, kh_id:f.id, orig_name:k.pri || "", sub_name:sub || "", sub_phone:phone || "", reason, sub_cid:/^\d{12}$/.test(cid || "") ? cid : null, req_id:null, note:old ? `بدل البديل المعتمد بالطلب ط-${old.no}` : "" };   /* v384: لا يبقى رقم بديل سابق على سطر تغيّر بديله */
  const { data, error } = await sb.from("khatib_swaps").upsert(row, { onConflict:"fri,kh_id" }).select().single(); if (error) return writeFail(error);
  KS.swaps.set(f.fri + "|" + f.id, data || row); srInvalidateSubstitutes(); closeDrawer(); render(); if (sub || old) ksAfter(f.fri, f.id, sub, phone, reason, old); else toast("سُجّل الاعتذار، والجمعة في التنبيه العاجل حتى يُكلَّف بديل"); }
/* بعد الاستبدال: رسالتان جاهزتان (البديل، منسق الجالية)، وإن حلّ محل بديل اعتُمد بطلب المنسق فالموظف يقرر إبلاغه في البوابة (v721)، ووثيقة التكليف تُحدَّث تلقائيًا لأنها تقرأ الخطيب من fsCell */
function ksAfter(fri, id, sub, phone, reason, old){ const k = S.khatibs.get(id), co = coFor(k.comm)[0];
  const d = [["الجمعة", fmt(fri)], ["المسجد", waMos(k.mosque, k.area)]];
  const toSub = !sub ? "" : waMsg({ t:"تكليف بخطبة الجمعة", who:waTo(sub), s:"نكلّفكم بإلقاء خطبة الجمعة.", d:[...d, ["الجالية", commBase(k.comm)], ["بدل", k.pri]], n:"نرجو التأكيد بالرد على هذه الرسالة." });
  const toCo = co && sub ? waMsg({ t:"تغيير خطيب الجمعة", who:waTo(co.name), s:"تغيّر خطيب الجمعة في المسجد الآتي.", d:[...d, ["الخطيب", sub], ["بدل", k.pri], ["السبب", reason]], end:WA_W }) : "";
  openDrawer(sub ? "تم الاستبدال" : "سُجّل الاعتذار", `<div class="check ok"><b>${sub ? `${esc(sub)} بدل ${esc(k.pri || "")}` : "بلا بديل حتى الآن"} · الجمعة ${fmt(fri)}</b><span>السبب: ${esc(reason)}. تبقى الخطبة في سجل ${esc(k.pri || "الخطيب")} ملغاة بهذا السبب.</span></div>${old ? `<div class="check warn ks-tell"><b>البديل السابق اعتُمد بطلب المنسق ط-${esc(old.no)}</b><span>المنسق لم يُبلَّغ بالتغيير. القرار لك.</span><button type="button" class="btn" data-kstell data-kskey="${esc(fri)}|${esc(id)}">إبلاغ المنسق في البوابة</button></div>` : ""}`,
    `${phone ? `<button class="btn btn-primary" data-kswa="sub">${icon("i-wa")} رسالة البديل</button>` : ""}${co?.phone && sub ? `<button class="btn" data-kswa="co">${icon("i-wa")} رسالة المنسق</button>` : ""}${sub ? `<button class="btn" data-khl="${esc(id)}" data-fri="${fri}">${icon("i-doc")} وثيقة التكليف</button>` : ""}<button class="btn btn-ghost" data-close>إغلاق</button>`);
  S.form = { kind:"kswapdone", msgs:{ sub:[phone, toSub], co:[co?.phone, toCo] } }; }
/* استبدال سُجّل خطأً: يُحذف سطره وحده فيعود الأساسي للجمعة */
async function ksBack(){ const f = S.form, sw = f && KS.swaps.get(f.fri + "|" + f.id), k = f && S.khatibs.get(f.id); if (f?.kind !== "kswap" || !sw) return;
  if (!(await uiConfirm(`يعود ${k?.pri || "الخطيب الأساسي"} لجمعة ${fmt(f.fri)}${sw.sub_name ? `، ويُلغى تكليف ${sw.sub_name}` : ""}.${sw.req_id ? " التكليف معتمد بطلب المنسق، فأبلغه بالتغيير." : ""}`, { title:"إرجاع الأساسي", ok:"إرجاع", danger:!!sw.req_id }))) return;
  if (S.form !== f) return; const { error } = await dbHit(sb.from("khatib_swaps").delete().eq("id", sw.id)); if (error) return writeFail(error);
  KS.swaps.delete(f.fri + "|" + f.id); srInvalidateSubstitutes(); closeDrawer(); render(); toast("عاد الخطيب الأساسي لهذه الجمعة"); }
/* بديل حلّ محل المعتمد بطلب المنسق ولم يُبلَّغ بعد */
const ksUntold = sw => !!sw && !sw.req_id && /ط-\d+/.test(sw.note || "") && !/أُبلغ المنسق/.test(sw.note);
async function ksTell(t){ if (t.disabled) return; const [fri, id] = t.dataset.kskey.split("|"), no = /ط-(\d+)/.exec(KS.swaps.get(fri + "|" + id)?.note || "")?.[1]; t.disabled = true;
  const r = await sb.from("requests").select("id").eq("no", +no).maybeSingle(); if (r.error || !r.data) { t.disabled = false; return writeFail(r.error || new Error("الطلب غير موجود")); }
  const { data, error } = await sb.rpc("swap_tell_coord", { p_req:r.data.id, p_kh:id, p_fri:fri }); if (error) { t.disabled = false; return writeFail(error); }
  if (!data?.ok) { t.disabled = false; return toast("لم يفعّل المنسق إشعارات البوابة. أرسل له رسالة واتساب."); }
  const sw = KS.swaps.get(fri + "|" + id); if (sw) sw.note += "، أُبلغ المنسق"; t.textContent = "أُبلغ المنسق"; toast("أُرسل الإشعار إلى المنسق"); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-kstell],[data-ksopen],[data-ksr],[data-ksc],[data-ksgo],[data-ksnone],[data-ksback],[data-kswa],[data-ksrdel],[data-ksradd]"); if (!t) return; const D = t.dataset;
  if (D.kstell !== undefined) return ksTell(t);
  if (D.ksopen) { const [fri, id] = D.ksopen.split("|"); return ksForm(fri, id); }
  if (D.ksr) { document.querySelectorAll(".ks-r button").forEach(b => b.classList.toggle("on", b === t)); return; }
  if (D.ksc !== undefined) { const c = S.form?.cands?.[+D.ksc]; if (c) ksSave(c.name, c.phone); return; }
  if (D.ksgo !== undefined) { const n = $("#ks-n")?.value.trim(); if (!n) { $("#ks-n")?.focus(); return toast("اكتب اسم البديل أو اختر من المقترحين"); } return ksSave(n, $("#ks-p")?.value.trim()); }
  if (D.ksnone !== undefined) return ksSave("", ""); if (D.ksback !== undefined) return void ksBack();
  if (D.kswa) { const m = S.form?.msgs?.[D.kswa]; if (m?.[0]) waOpen(m[0], m[1]); return; }
  if (D.ksrdel) return ksResDel(D.ksrdel); if (D.ksradd !== undefined) return ksResAdd(); });
/* زر «استبدال الخطيب» في كل صف من جدول الجمعة */
/* ARC-02: سجل hooks بدل الغلاف (_afterRender101) */
hookOn("afterRender:chain", function(v){ if (v !== "fsched" && v !== "khatibs") return; if (!KS.loaded) { ksLoad().then(() => { if (["fsched", "khatibs"].includes(S.view)) render(); }); return; }
  if (v !== "fsched" || !S.canWrite) return;
  document.querySelectorAll(".fs-tb tbody tr[data-khid]").forEach(tr => { const a = tr.querySelector(".fs-a"); if (!a || a.querySelector("[data-ksopen]")) return;
    const sw = KS.swaps.get(tr.dataset.fri + "|" + tr.dataset.khid);
    a.insertAdjacentHTML("afterbegin", `<button type="button" class="btn btn-ghost ks-b" data-ksopen="${esc(tr.dataset.fri)}|${esc(tr.dataset.khid)}">استبدال الخطيب</button>${ksUntold(sw) ? `<button type="button" class="btn btn-ghost" data-kstell data-kskey="${esc(tr.dataset.fri)}|${esc(tr.dataset.khid)}">إبلاغ المنسق بالتغيير</button>` : ""}${sw ? `<span class="chip gold" title="${esc(sw.orig_name)}">${esc(sw.reason)}</span>` : ""}`); }); }, "add101:ar1");

/* قائمة خطباء الاحتياط لكل جالية في تبويب «الخطباء» */
hookOn("vKhatibs", h => { if (!KS.loaded || !KS.ok) return h; const by = {}; KS.reserve.forEach(r => (by[r.comm] = by[r.comm] || []).push(r));
  return h + `<div class="panel ks-res"><div class="panel-h"><h3>خطباء الاحتياط لكل لغة</h3><span class="s">يُقترحون أولًا عند استبدال خطيب من الجالية نفسها</span></div>
    ${S.canWrite ? `<div class="g3 ks-add"><select class="f" id="ksr-c">${opts(commNames, "", "الجالية")}</select><input class="f" id="ksr-n" placeholder="اسم الخطيب"><input class="f" id="ksr-p" placeholder="هاتفه" dir="ltr"><button type="button" class="btn btn-primary" data-ksradd>إضافة</button></div>` : ""}
    <div class="pv-list">${Object.keys(by).sort((a, b) => a.localeCompare(b, "ar")).map(c => `<div class="pv-r"><div class="pv-n"><b>${esc(c)}</b><span>${by[c].map(r => `${esc(r.name)}${r.phone ? ` · <bdi dir="ltr">${esc(r.phone)}</bdi>` : ""}${S.canWrite ? ` <button type="button" class="btn btn-ghost ks-x" data-ksrdel="${esc(r.id)}" title="حذف من الاحتياط">✕</button>` : ""}`).join("، ")}</span></div></div>`).join("") || `<div class="empty">لا احتياط بعد. أضف لكل جالية خطيبًا أو أكثر.</div>`}</div></div>`; }, "add101:vKhatibs");
async function ksResAdd(){ const comm = $("#ksr-c")?.value, name = $("#ksr-n")?.value.trim(), phone = $("#ksr-p")?.value.trim() || "";
  if (!comm || !name) return toast(!comm ? "اختر الجالية" : "اكتب اسم الخطيب");
  const { data, error } = await sb.from("khatib_reserve").insert({ comm, name, phone }).select().single(); if (error) return writeFail(error); KS.reserve.push(data); render(); toast("أُضيف إلى الاحتياط"); }
async function ksResDel(id){ const { error } = await dbHit(sb.from("khatib_reserve").delete().eq("id", id)); if (error) return writeFail(error); KS.reserve = KS.reserve.filter(r => r.id !== id); render(); toast("حُذف من الاحتياط"); }

/* تنبيه عاجل: جمعة قادمة (خلال 7 أيام) فيها مسجد بلا خطيب بعد اعتذار */
hookOn("priorities", P0 => { const P = P0; if (!S.canWrite) return P; const next = fsFris()[0]; if (!next || diffDays(TODAY, next) > 7) return P;
  const L = [...KS.swaps.values()].filter(s => s.fri === next && !s.sub_name && !SR.rows.has(s.fri + "|" + s.kh_id));
  if (L.length) P.push({ w:99, k:"bad", t:`عاجل: ${arCount(L.length, "مسجد")} بلا خطيب في جمعة ${fmt(next)} بعد اعتذار`, s:L.map(s => S.khatibs.get(s.kh_id)?.mosque || "").filter(Boolean).join("، "), act:{ go:"fsched", l:"استبدال الآن" } });
  return P.sort((a, b) => b.w - a.w); }, "add101:_prio101");
hookOn("boot9", bootLate(() => { ksLoad().then(() => { if ($("#drawer").hidden) render(); }); }), "add101:_boot9101");
/* ملف الخطيب: خطبه الملغاة بالاستبدال وسببها تبقى في سجله */
function personActs101(o){ const me = lectNames(o.name || ""), L = [...KS.swaps.values()].filter(s => sameLect(lectNames(s.orig_name || ""), me)).sort((a, b) => b.fri.localeCompare(a.fri));
  if (L.length) $("#drawer .drawer-b")?.insertAdjacentHTML("beforeend", `<h4 class="pa-h">خطب أُلغيت بالاستبدال <span class="chip">${L.length}</span></h4><div class="pa-l">${L.map(s => `<div class="li">${fmt(s.fri)} · ${esc(S.khatibs.get(s.kh_id)?.mosque || "")} · ${esc(s.reason)}${s.sub_name ? ` · البديل ${esc(s.sub_name)}` : " · بلا بديل"}</div>`).join("")}</div>`); }
function personActs(o){ personActsBase(o); personActs100(o); personActs101(o); }

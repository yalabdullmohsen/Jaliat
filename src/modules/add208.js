/* ================= v208 (JL-KTEMP، طلب يوسف 09/12/2026): «أيقونة ملاحظات في الخطباء نحدد فيها الخطيب المؤقت لفترة،
   وتنتهي إذا انتهت الفترة، وتظهر كمقترح في المكافآت».
   - زر «خطيب مؤقت وملاحظات» في كل صف من جدول خطباء الجاليات: فترات الخطيب المؤقت للمسجد (من، إلى) مع ملاحظة.
   - الخطيب المؤقت يُختار بالبحث من «قاعدة الخطباء» بنفس الشرط: من نفس الجالية وليس أساسيًا في مسجد.
   - داخل الفترة: يظهر في جدول الجمعة خطيبًا للمسجد بدل الأساسي، ويظهر كمقترح في المكافآت بلا تسجيل تلقائي.
   - بعد نهاية الفترة يرجع الأساسي تلقائيًا بلا أي إجراء. الاستبدال ليوم واحد (khatib_swaps) يغلب الفترة، والمسجَّل فعليًا يغلب الكل.
   الجدول: khatib_temp (docs/migrations/2026-12-09_khatib_temp.sql). */
const KT = { list:[], loaded:false, ok:null };
async function ktLoad(){ const { data, error } = await sb.from("khatib_temp").select("*").order("d_from"); KT.ok = !error; if (!error) KT.list = data || []; KT.loaded = true; }
const ktFor = id => KT.list.filter(t => t.kh_id === id);
const ktActive = (id, day) => ktFor(id).filter(t => t.d_from <= day && t.d_to >= day).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0] || null;
const ktState = t => t.d_to < TODAY ? ["انتهت", ""] : t.d_from > TODAY ? ["قادمة", "gold"] : ["سارية", "ok"];

/* جدول الجمعة: داخل الفترة يظهر الخطيب المؤقت */
FS_ST.temp = ["خطيب مؤقت", "t1"];
const _fsCell208 = fsCell;
fsCell = function(fri, id, k){ const c = _fsCell208(fri, id, k); if (c.st !== "plan" && c.st !== "gap") return c; const t = ktActive(id, fri); return t ? { name:t.name, st:"temp", who:"other", kt:t } : c; };

hookOn("boot9", () => { ktLoad().then(async () => { if (!SR.loaded) await srLoad(); if (!KS.loaded) await ksLoad().catch(e => (logErr("add208", e))); if ($("#drawer").hidden) render(); }).catch(e => (logErr("add208", e))); }, "add208:_boot9kt");

/* زر «خطيب مؤقت وملاحظات» في جدول الخطباء */
const KT_ICON = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h8l4 4v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M16 3v4h4M10 12h6M10 16h4"/><circle cx="5" cy="17" r="3.2" fill="var(--surface)"/><path d="M5 15.6V17l1 .8"/></svg>`;
const _vKhatibs208 = vKhatibs;
vKhatibs = function(){ const h = _vKhatibs208(); if (!S.canWrite) return h;
  return h.replace(/(<button type="button" class="kh-ben" data-khben="([^"]+)"[\s\S]*?<\/button>)/g, (m, a, id) => { const t = ktActive(id, TODAY), up = ktFor(id).some(x => x.d_from > TODAY);
    return `${a}<button type="button" class="kh-ben kh-kt${t ? " on" : up ? " up" : ""}" data-ktopen="${id}" title="${t ? "خطيب مؤقت: " + esc(t.name) + " حتى " + fmt(t.d_to) : "خطيب مؤقت وملاحظات"}" aria-label="خطيب مؤقت وملاحظات">${KT_ICON}</button>`; })
    .replace('<th rowspan="2" class="kh-bh" style="width:84px">تعديل / حذف</th>', '<th rowspan="2" class="kh-bh" style="width:124px">إجراءات</th>')
    .replace('<th rowspan="2" class="kh-bh">تعديل</th>', '<th rowspan="2" class="kh-bh" style="width:84px">إجراءات</th>'); };

async function ktReady(){ await Promise.all([RH.loaded ? 0 : rhLoad(), KS.loaded ? 0 : ksLoad(), KT.loaded ? 0 : ktLoad(), SR.loaded ? 0 : srLoad()]); }
function ktForm(id){ const k = S.khatibs.get(id); if (!k) return; if (!kdbOk() || !KT.loaded) return void ktReady().then(() => ktForm(id));
  S.form = { kind:"ktemp", id, pick:null }; const L = ktFor(id).sort((a, b) => b.d_from.localeCompare(a.d_from)), sun = addDays(TODAY, 0);
  openDrawer(`خطيب مؤقت وملاحظات · ${k.mosque || ""}`, `
    <div class="check"><b>الخطيب الأساسي: ${esc(k.pri || "—")}</b><span>${esc([k.comm, k.area, k.gov].filter(Boolean).join(" · "))}</span></div>
    ${L.length ? `<h4 class="pa-h">الفترات</h4><div class="pa-l">${L.map(t => { const [s, c] = ktState(t); return `<div class="li kt-li"><span><b>${esc(t.name)}</b> <span class="chip ${c}">${s}</span><br><span class="s">من ${fmt(t.d_from)} إلى ${fmt(t.d_to)}${t.note ? " · " + esc(t.note) : ""}</span></span>${t.d_to >= TODAY ? `<button type="button" class="btn btn-ghost" data-ktend="${t.id}">${t.d_from > TODAY ? "إلغاء" : "إنهاء اليوم"}</button>` : ""}</div>`; }).join("")}</div>` : ""}
    <h4 class="pa-h">إضافة خطيب مؤقت لفترة</h4>
    ${fld("kt-q", "الخطيب المؤقت", `<input class="f" id="kt-q" placeholder="ابحث بالاسم أو الرقم المدني" autocomplete="off"><div id="kt-sel" class="s"></div><div class="kdb-res" id="kt-res">${kdbPick(id, "", "data-ktpk", fsName(k.pri))}</div>`, "من نفس الجالية، وليس خطيبًا أساسيًا في مسجد")}
    <div class="two">${fld("kt-f", "من تاريخ", `<input class="f" id="kt-f" type="date" value="${sun}">`)}${fld("kt-t", "إلى تاريخ", `<input class="f" id="kt-t" type="date">`)}</div>
    ${fld("kt-n", "ملاحظة", `<textarea class="f" id="kt-n" rows="2" placeholder="سبب الفترة، مثل: إجازة الخطيب الأساسي"></textarea>`)}
    <span class="hint">داخل الفترة يظهر خطيبًا للمسجد في جدول الجمعة، ويظهر كمقترح في المكافآت حتى يُؤكّد الموظف الإلقاء. بعد نهايتها يرجع الأساسي تلقائيًا.</span>`,
    `<button class="btn btn-primary" data-ktsave>حفظ الفترة</button><button class="btn btn-ghost" data-close>إغلاق</button>`); }
async function ktSave(){ const F = S.form; if (F?.kind !== "ktemp") return; const p = F.pick, f = $("#kt-f").value, t = $("#kt-t").value;
  if (!p) return toast("اختر الخطيب المؤقت من نتائج البحث"); if (!f || !t) return toast("حدّد بداية الفترة ونهايتها"); if (t < f) return toast("نهاية الفترة قبل بدايتها");
  const clash = ktFor(F.id).find(x => x.d_from <= t && x.d_to >= f); if (clash) return toast(`تتداخل مع فترة ${clash.name} (${fmt(clash.d_from)} إلى ${fmt(clash.d_to)})`);
  const { data, error } = await sb.from("khatib_temp").insert({ kh_id:F.id, name:p.name, cid:p.cid || null, phone:p.phone || "", d_from:f, d_to:t, note:$("#kt-n").value.trim() }).select().single(); if (error) return writeFail(error);
  KT.list.push(data); kdbBind(p, F.id); closeDrawer(); render(); toast("حُفظت الفترة وتظهر كمقترح في المكافآت دون تسجيل تلقائي"); }
async function ktEnd(tid){ const t = KT.list.find(x => x.id === tid); if (!t) return; const y = addDays(TODAY, -1);
  const q = t.d_from > TODAY || y < t.d_from ? sb.from("khatib_temp").delete().eq("id", tid) : sb.from("khatib_temp").update({ d_to:y }).eq("id", tid);
  const { error } = await q; if (error) return writeFail(error); if (t.d_from > TODAY || y < t.d_from) KT.list = KT.list.filter(x => x.id !== tid); else t.d_to = y; ktForm(S.form.id); render(); toast("انتهت الفترة، ويرجع الأساسي من اليوم"); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-ktopen],[data-ktpk],[data-ktsave],[data-ktend]"); if (!t) return; ev.preventDefault(); ev.stopPropagation(); const D = t.dataset;
  if (D.ktopen) return ktForm(D.ktopen);
  if (D.ktpk && S.form?.kind === "ktemp") { const p = kdbAll().find(x => x.key === D.ktpk); if (!p) return; S.form.pick = p; $("#kt-sel").innerHTML = `المختار: <b>${esc(p.name)}</b>`; document.querySelectorAll("[data-ktpk]").forEach(b => b.classList.toggle("on", b === t)); return; }
  if (D.ktsave !== undefined) return ktSave(); if (D.ktend) return ktEnd(D.ktend); }, true);
document.addEventListener("input", ev => { if (ev.target.id === "kt-q" && S.form?.kind === "ktemp") { const k = S.khatibs.get(S.form.id); $("#kt-res").innerHTML = kdbPick(S.form.id, ev.target.value, "data-ktpk", fsName(k?.pri)); } });
{ const st = document.createElement("style"); st.textContent = `.kh-ben.kh-kt{margin-inline-start:4px}.kh-ben.kh-kt.on{background:var(--primary);color:#fff;border-color:var(--primary)}.kh-ben.kh-kt.up{border-color:var(--gold);color:var(--gold)}.kt-li{display:flex;align-items:center;justify-content:space-between;gap:8px}.kdb-pk.on{outline:2px solid var(--primary)}td.kh-bc,th.kh-bh{white-space:nowrap;width:auto!important}`; document.head.appendChild(st); }

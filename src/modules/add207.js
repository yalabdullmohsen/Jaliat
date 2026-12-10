/* ================= v207 (JL-KDB، طلب يوسف 09/12/2026): «قاعدة الخطباء» في خطب الجمعة، والخطيب المؤقت بالبحث.
   1) صفحة «قاعدة الخطباء» تحت «جدول الجمعة»: كل الخطباء بثلاث فئات:
      أساسي (خطيب أساسي في مسجد)، احتياط (احتياط مسجد)، معتمد بلا مسجد (في القاعدة: khatib_reserve، أو له حساب بنكي ولا مسجد له).
      كل شهر بشهره: عدد خطب كل خطيب في الشهر المعروض، وقائمة الخطباء المؤقتين في ذلك الشهر مع فحص الشروط.
   2) الخطيب المؤقت (البديل) يُختار بالبحث لا بالكتابة اليدوية، في تسجيل الخطب وفي «استبدال الخطيب»،
      وشرطه إلزامي: من نفس الجالية، وليس خطيبًا أساسيًا في أي مسجد (احتياط أو معتمد بلا مسجد فقط).
   الجالية تُقارن بمجموعتها (الباكستانية بمنسقَيها جالية واحدة)، والشخص يُعرف برقمه المدني ثم باسمه. */
const KDB = { cat:"", comm:"", q:"" };
const KDB_CAT = { pri:["أساسي", "ok"], bak:["احتياط", "gold"], res:["معتمد بلا مسجد", "t1"] };
const kdbNone = v => !String(v || "").trim() || /^لا يوجد$/.test(String(v).trim());
const kdbGrp = c => { const x = (S.comms || []).find(o => o.name === c); return (x?.group || c || "").trim(); };
const kdbKey = (cid, name) => /^\d{6,}$/.test(String(cid || "").trim()) ? "c:" + String(cid).trim() : "n:" + fsName(name);
/* كل الخطباء بفئاتهم؛ الأقوى يغلب: أساسي ثم احتياط ثم معتمد */
function kdbAll(){ const M = new Map(), rank = { pri:0, bak:1, res:2 };
  const put = (cid, name, phone, comm, cat, extra) => { if (kdbNone(name)) return; const key = kdbKey(cid, name); let p = M.get(key);
    if (!p) { p = { key, name:name.trim(), cid:/^\d{6,}$/.test(String(cid || "").trim()) ? String(cid).trim() : "", phone:kdbNone(phone) ? "" : phone, comms:new Set(), cat, roles:[], resId:null }; M.set(key, p); }
    if (rank[cat] < rank[p.cat]) p.cat = cat; if (comm) p.comms.add(comm); if (!p.phone && !kdbNone(phone)) p.phone = phone; if (extra?.role) p.roles.push(extra.role); if (extra?.resId) p.resId = extra.resId; return p; };
  for (const [id, k] of S.khatibs) { put(k.pid, k.pri, k.pph, k.comm, "pri", { role:{ id, who:"pri", mosque:k.mosque || "" } }); put(k.bid, k.bak, k.bph, k.comm, "bak", { role:{ id, who:"bak", mosque:k.mosque || "" } }); }
  for (const r of KS.reserve || []) put(r.cid, r.name, r.phone, r.comm, "res", { resId:r.id });
  if (RH.loaded) for (const [cid, b] of RH.kb) if (!M.has("c:" + cid)) put(cid, b.name, "", "", "res");
  return [...M.values()]; }
const kdbGroups = p => new Set([...p.comms].map(kdbGrp).filter(Boolean));
/* المؤهلون خطيبًا مؤقتًا لمسجد: نفس الجالية، وليس أساسيًا في أي مسجد، وليس الأساسي نفسه */
function kdbEligible(khId){ const k = S.khatibs.get(khId); if (!k) return []; const g = kdbGrp(k.comm);
  /* (طلب يوسف 09/12/2026) المعتمدون بلا مسجد ولا جالية محددة يظهرون أيضًا في البحث، ويُربطون بجالية المسجد عند اختيارهم */
  const ord = p => p.cat === "bak" ? 0 : p.comms.size ? 1 : 2;
  return kdbAll().filter(p => p.cat !== "pri" && (kdbGroups(p).has(g) || (p.cat === "res" && !p.comms.size))).sort((a, b) => ord(a) - ord(b) || a.name.localeCompare(b.name, "ar")); }
/* عند اختيار معتمد بلا جالية خطيبًا مؤقتًا: يُسجَّل معتمدًا لجالية هذا المسجد في القاعدة */
async function kdbBind(p, khId){ if (p.cat !== "res" || p.comms.size || !S.canWrite) return; const k = S.khatibs.get(khId); if (!k?.comm) return;
  const { data, error } = await sb.from("khatib_reserve").insert({ name:p.name, comm:k.comm, cid:p.cid || null, phone:p.phone || "" }).select().single();
  if (!error && data) KS.reserve = (KS.reserve || []).concat(data); }
function kdbCheck(khId, name, cid){ const k = S.khatibs.get(khId); if (!k) return ""; const p = kdbAll().find(x => x.key === kdbKey(cid, name) || (!cid && fsName(x.name) === fsName(name)));
  if (!p) return "ليس في قاعدة الخطباء"; if (p.cat === "pri") return "خطيب أساسي في مسجد آخر"; if (!kdbGroups(p).has(kdbGrp(k.comm))) return "من جالية أخرى"; return ""; }
const kdbOk = () => RH.loaded && KS.loaded;
function kdbEnsure(){ if (kdbOk()) return true; Promise.all([RH.loaded ? 0 : rhLoad(), KS.loaded ? 0 : ksLoad(), SR.loaded ? 0 : srLoad()]).then(() => render()); return false; }

/* ---------- صفحة «قاعدة الخطباء» ---------- */
TITLES.khdb = "قاعدة الخطباء";
function vKhdb(){ if (!kdbEnsure() || !SR.loaded) { if (!SR.loaded) srLoad().then(render); return `<div class="loading">جارٍ التحميل…</div>`; }
  const [y, m] = srMonth(), FR = new Set(fridays(y, m)), all = kdbAll();
  const month = [...SR.rows.values()].filter(r => FR.has(r.fri) && r.who !== "none");
  const cnt = new Map(); for (const r of month) { const k = S.khatibs.get(r.kh_id) || {}, per = r.who === "other" ? { name:r.name, cid:r.pid } : r.who === "pri" ? { name:k.pri, cid:k.pid } : { name:k.bak, cid:k.bid }; const key = kdbKey(per.cid, per.name); cnt.set(key, (cnt.get(key) || 0) + 1); }
  const q = nkey(KDB.q), L = all.filter(p => (!KDB.cat || p.cat === KDB.cat) && (!KDB.comm || kdbGroups(p).has(KDB.comm)) && (!q || nkey([p.name, p.cid, p.phone, ...p.comms, ...p.roles.map(r => r.mosque)].join(" ")).includes(q)))
    .sort((a, b) => ({ pri:0, bak:1, res:2 })[a.cat] - ({ pri:0, bak:1, res:2 })[b.cat] || a.name.localeCompare(b.name, "ar"));
  const n = c => all.filter(p => p.cat === c).length, groups = [...new Set(all.flatMap(p => [...kdbGroups(p)]))].sort((a, b) => a.localeCompare(b, "ar"));
  const temps = month.filter(r => r.who === "other").sort((a, b) => a.fri.localeCompare(b.fri));
  return `<div class="toolbar"><div class="seg" style="flex:none"><button type="button" data-srm="1" aria-label="الشهر السابق">‹</button><button type="button" data-srm="0">${MONTHS[m]} ${y}</button><button type="button" data-srm="-1" aria-label="الشهر التالي">›</button></div>
      <div class="seg" style="flex:none">${[["", `الكل ${all.length}`], ["pri", `أساسي ${n("pri")}`], ["bak", `احتياط ${n("bak")}`], ["res", `معتمد بلا مسجد ${n("res")}`]].map(([c, l]) => `<button type="button" data-kdbcat="${c}" aria-pressed="${KDB.cat === c}">${l}</button>`).join("")}</div>
      <select class="f" id="kdbcomm" style="max-width:200px">${opts(groups, KDB.comm, "كل الجاليات")}</select>
      <div class="search"><svg><use href="#i-search"/></svg><input class="f" id="kdbq" placeholder="ابحث بالاسم أو الرقم المدني أو المسجد…" value="${esc(KDB.q)}"></div>
      ${S.canWrite ? `<button class="btn btn-primary" type="button" data-kdbadd="">${icon("i-plus")} خطيب معتمد</button>` : ""}<span class="count">${L.length}</span></div>
    <div class="panel"><div class="table-wrap"><table class="stbl kdb-t"><thead><tr><th>م</th><th>الخطيب</th><th>الفئة</th><th>الجالية</th><th>المسجد</th><th>الهاتف والرقم المدني</th><th>الآيبان</th><th>خطب ${MONTHS[m]}</th></tr></thead><tbody>
    ${L.map((p, i) => `<tr><td class="n">${i + 1}</td><td class="nm">${esc(p.name)}${S.canWrite && p.resId ? ` <button type="button" class="lnk" data-kdbadd="${esc(p.key)}">تعديل</button>` : ""}</td><td><span class="chip ${KDB_CAT[p.cat][1]}">${KDB_CAT[p.cat][0]}</span></td>
      <td>${p.comms.size ? esc([...p.comms].join("، ")) : S.canWrite && p.cat === "res" ? `<button type="button" class="lnk" data-kdbadd="${esc(p.key)}">حدّد الجالية</button>` : `<span class="s">غير محددة</span>`}</td>
      <td>${p.roles.length ? p.roles.map(r => `${esc(r.mosque)} <span class="s">${r.who === "pri" ? "أساسي" : "احتياط"}</span>`).join("<br>") : `<span class="s">بلا مسجد</span>`}</td>
      <td class="num"><bdi dir="ltr">${esc(p.phone || "—")}</bdi><br><span class="s">${esc(p.cid || "بلا رقم مدني")}</span></td>
      <td>${p.cid && RH.kb.get(p.cid)?.iban ? `<span class="chip ok">✓</span>` : `<span class="chip warn">بلا آيبان</span>`}</td>
      <td class="c num">${cnt.get(p.key) || ""}</td></tr>`).join("") || `<tr><td colspan="8" class="empty">لا نتيجة</td></tr>`}
    </tbody></table></div></div>
    <div class="panel"><div class="panel-h"><h3>الخطباء المؤقتون في ${MONTHS[m]} ${y}</h3><span class="s">الشرط: من نفس الجالية، وليس خطيبًا أساسيًا في مسجد</span></div>
    ${temps.length ? `<div class="table-wrap"><table class="stbl"><thead><tr><th>الجمعة</th><th>المسجد</th><th>الجالية</th><th>الخطيب المؤقت</th><th>الحالة</th></tr></thead><tbody>
      ${temps.map(r => { const k = S.khatibs.get(r.kh_id) || {}, bad = kdbCheck(r.kh_id, r.name, r.pid); return `<tr><td class="num">${fmt(r.fri)}</td><td>${esc(k.mosque || "")}</td><td>${esc(k.comm || "")}</td><td class="nm">${esc(r.name || "—")}</td><td>${bad ? `<span class="chip bad">${esc(bad)}</span>` : `<span class="chip ok">مطابق</span>`}</td></tr>`; }).join("")}
    </tbody></table></div>` : `<div class="empty">لا يوجد خطيب مؤقت في هذا الشهر</div>`}</div>`; }

function kdbForm(key){ const p = key ? kdbAll().find(x => x.key === key) : null, r = p?.resId ? (KS.reserve || []).find(x => x.id === p.resId) : null;
  S.form = { kind:"kdb", resId:r?.id || null };
  openDrawer(r ? "تعديل خطيب معتمد" : p ? "تحديد جالية الخطيب" : "إضافة خطيب معتمد بلا مسجد", `
    ${fld("kdb-n", "اسم الخطيب", `<input class="f" id="kdb-n" value="${esc(r?.name || p?.name || "")}">`)}
    ${fld("kdb-c", "الجالية", `<select class="f" id="kdb-c">${opts(commNames, r?.comm || "", "اختر الجالية")}</select>`, "يُقترح خطيبًا مؤقتًا لمساجد هذه الجالية فقط")}
    <div class="two">${fld("kdb-cid", "الرقم المدني", `<input class="f num" id="kdb-cid" inputmode="numeric" value="${esc(r?.cid || p?.cid || "")}">`, "يربطه بآيبانه في سجل الآيبان")}
    ${fld("kdb-p", "الهاتف", `<input class="f num" id="kdb-p" dir="ltr" inputmode="tel" value="${esc(r?.phone || p?.phone || "")}">`)}</div>`,
    `<button class="btn btn-primary" data-kdbsave>حفظ</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
async function kdbSave(){ const F = S.form; if (F?.kind !== "kdb") return; const name = $("#kdb-n").value.trim(), comm = $("#kdb-c").value, cid = $("#kdb-cid").value.replace(/\D/g, ""), phone = $("#kdb-p").value.trim();
  if (!name) return toast("اكتب اسم الخطيب"); if (!comm) return toast("اختر الجالية"); if (cid && !/^\d{12}$/.test(cid)) return toast("الرقم المدني 12 رقمًا");
  const dup = kdbAll().find(x => x.key === kdbKey(cid, name) && x.cat === "pri"); if (dup) return toast("هذا خطيب أساسي في مسجد، لا يُضاف معتمدًا بلا مسجد");
  const row = { name, comm, cid:cid || null, phone };
  const q = F.resId ? sb.from("khatib_reserve").update(row).eq("id", F.resId).select().single() : sb.from("khatib_reserve").insert(row).select().single();
  const { data, error } = await q; if (error) return writeFail(/duplicate|unique/i.test(error.message) ? { message:"هذا الخطيب مضاف لهذه الجالية من قبل" } : error);
  KS.reserve = (KS.reserve || []).filter(x => x.id !== data.id).concat(data); closeDrawer(); render(); toast("حُفظ في قاعدة الخطباء ✓"); }

/* ---------- الخطيب المؤقت بالبحث ---------- */
/* (طلب يوسف 09/12/2026) قائمة كاملة مقسّمة بلا حد أعلى: احتياط الجالية، ثم معتمدو الجالية، ثم المعتمدون بلا مسجد ولا جالية؛ والبحث يصفّيها */
function kdbPick(khId, q, attr, excl){ const L = kdbEligible(khId).filter(p => !excl || fsName(p.name) !== excl), k = S.khatibs.get(khId) || {}, s = nkey(q || "");
  if (!L.length) return `<div class="s kdb-none">لا يوجد خطيب مؤهل من جالية ${esc(kdbGrp(k.comm))}. أضفه من «قاعدة الخطباء» (احتياط أو معتمد بلا مسجد).</div>`;
  const R = L.filter(p => kdbMatch(p, q));
  const G = [["احتياط مساجد الجالية", R.filter(p => p.cat === "bak")], [`معتمدون من الجالية بلا مسجد`, R.filter(p => p.cat === "res" && p.comms.size)], ["معتمدون بلا مسجد ولا جالية محددة (يُربط بجالية هذا المسجد عند اختياره)", R.filter(p => p.cat === "res" && !p.comms.size)]].filter(([, x]) => x.length);
  const item = p => `<button type="button" class="li kdb-pk" ${attr}="${esc(p.key)}"><span><b>${esc(p.name)}</b> <span class="chip ${KDB_CAT[p.cat][1]}">${KDB_CAT[p.cat][0]}</span><br><span class="s">${esc([p.roles.map(r => r.mosque).join("، "), p.phone, p.cid].filter(Boolean).join(" · "))}</span></span></button>`;
  /* من يطابق البحث وليس مؤهلًا يظهر باهتًا مع السبب، حتى لا يُظن أن الاسم غير موجود */
  const ok = new Set(L.map(p => p.key)), X = s ? kdbAll().filter(p => !ok.has(p.key) && kdbMatch(p, q)).slice(0, 15) : [];
  const why = p => p.cat === "pri" ? `خطيب أساسي في ${p.roles.filter(r => r.who === "pri").map(r => r.mosque).join("، ")}` : fsName(p.name) === excl ? "هو الخطيب الحالي" : `من جالية أخرى: ${[...p.comms].join("، ")}`;
  const xh = X.length ? `<div class="kdb-gh">موجودون في القاعدة لكن غير مؤهلين <span class="chip">${X.length}</span></div>` + X.map(p => `<div class="li kdb-pk kdb-off"><span><b>${esc(p.name)}</b> <span class="chip ${KDB_CAT[p.cat][1]}">${KDB_CAT[p.cat][0]}</span><br><span class="s">${esc(why(p))}${p.cid ? " · " + esc(p.cid) : ""}</span></span></div>`).join("") : "";
  return G.length || xh ? `<div class="s kdb-cnt">${arCount(R.length, "خطيب", { adj:s ? "مطابق" : "مؤهل" })} من ${L.length}</div>` + G.map(([t, x]) => `<div class="kdb-gh">${t} <span class="chip">${x.length}</span></div>${x.map(item).join("")}`).join("") + xh : `<div class="s">لا يوجد هذا الاسم في قاعدة الخطباء. أضفه من «قاعدة الخطباء» ثم ابحث عنه.</div>`; }
/* (طلب يوسف 09/12/2026) بحث أقوى: بلا تشكيل ولا تطويل، الهمزات والتاء المربوطة والياء موحّدة، الأرقام العربية والهندية سواء،
   وكل كلمة من البحث تُطابق في أي مكان من الاسم (محمد علي يجد «محمد مصطفى علي»)، وفي الرقم المدني والهاتف والمسجد */
const kdbN = t => String(t || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
  .replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و").replace(/[ئى]/g, "ي").replace(/ة/g, "ه").replace(/ک/g, "ك").replace(/ی/g, "ي").toLowerCase();
function kdbMatch(p, q){ const t = kdbN(q).replace(/^(الشيخ|الدكتور|مولانا|د\.)\s*/, "").split(/[\s,،.\-]+/).filter(Boolean); if (!t.length) return true;
  const hay = kdbN([p.name, p.cid, p.phone, ...p.comms, ...p.roles.map(r => r.mosque)].join(" ")), flat = hay.replace(/\s+/g, "");
  return t.every(w => hay.includes(w) || flat.includes(w.replace(/^ال/, "")) || flat.includes(w)); }
/* تسجيل الخطب: «خطيب بديل» يُختار بالبحث */
const _srPop207 = srPop;
srPop = function(btn){ _srPop207(btn); const p = SR.pop; if (!p) return; const box = p.querySelector(".sr-other"); if (!box) return;
  if (!kdbOk()) { box.innerHTML = `<div class="s">جارٍ تحميل قاعدة الخطباء…</div>`; const key0 = p.dataset.key; Promise.all([RH.loaded ? 0 : rhLoad(), KS.loaded ? 0 : ksLoad()]).then(() => { if (SR.pop?.dataset.key === key0) srPop(btn); }); return; }
  const khId = p.dataset.key.split("|")[1], r = SR.rows.get(p.dataset.key);
  box.outerHTML = `<div class="sr-other kdb-box"><input class="f" id="sr-oq" placeholder="خطيب مؤقت: ابحث بالاسم أو الرقم المدني" autocomplete="off">${r?.who === "other" ? `<div class="s">الحالي: ${esc(r.name)}</div>` : ""}<div class="kdb-res" id="sr-ores">${kdbPick(khId, "", "data-srpk")}</div></div>`; };
/* استبدال الخطيب: المقترحون مؤهلون فقط، والبديل الآخر بالبحث */
const _ksCand207 = ksCandidates;
ksCandidates = function(fri, id){ const ok = new Set(kdbEligible(id).map(p => fsName(p.name))); return _ksCand207(fri, id).filter(c => ok.has(fsName(c.name))); };
const _ksForm207 = ksForm;
ksForm = function(fri, id){ if (!kdbOk()) return void Promise.all([RH.loaded ? 0 : rhLoad(), KS.loaded ? 0 : ksLoad()]).then(() => ksForm(fri, id)); _ksForm207(fri, id); if (S.form?.kind !== "kswap") return;
  const cur = fsName(fsCell(fri, id, S.khatibs.get(id)).name || ""); S.form.kdbCur = cur;
  document.querySelectorAll(".drawer .empty, .drawer .s").forEach(e => { if (/أو اكتب الاسم/.test(e.textContent)) e.textContent = "لا بديل مقترح متاح في هذه الجمعة؛ ابحث عن خطيب مؤهل أدناه، أو أضفه في «قاعدة الخطباء»."; });
  const f = $("#ks-n")?.closest(".fld"); if (f) f.outerHTML = `<div class="fld"><label for="ks-q">أو ابحث عن خطيب مؤهل</label><input class="f" id="ks-q" placeholder="الاسم أو الرقم المدني" autocomplete="off"><div class="kdb-res" id="ks-res">${kdbPick(id, "", "data-kspk", cur)}</div></div>`;
  document.querySelector("[data-ksgo]")?.remove(); const h = document.querySelector(".drawer .hint"); if (h) h.textContent = "الخطيب المؤقت: من نفس الجالية، وليس خطيبًا أساسيًا في مسجد. «بلا بديل الآن» يسجّل الاعتذار ويُبقي الجمعة في التنبيه العاجل."; };

document.addEventListener("click", ev => { const t = ev.target.closest("[data-kdbcat],[data-kdbadd],[data-kdbsave],[data-srpk],[data-kspk]"); if (!t) return; const D = t.dataset;
  if (D.kdbcat !== undefined) { KDB.cat = D.kdbcat; return render(); }
  if (D.kdbadd !== undefined) { ev.preventDefault(); return S.canWrite ? kdbForm(D.kdbadd) : 0; }
  if (D.kdbsave !== undefined) return kdbSave();
  if (D.srpk) { ev.stopPropagation(); const key = SR.pop?.dataset.key; const p = kdbAll().find(x => x.key === D.srpk); if (!key || !p) return; srPopClose(); kdbBind(p, key.split("|")[1]); return srSet(key, "other", { name:p.name, pid:p.cid }); }
  if (D.kspk) { const p = kdbAll().find(x => x.key === D.kspk); if (p) { kdbBind(p, S.form.id); ksSave(p.name, p.phone); } } }, true);
document.addEventListener("input", ev => { const id = ev.target.id;
  if (id === "kdbq") { KDB.q = ev.target.value; S.focus = "kdbq"; clearTimeout(KDB.t); KDB.t = setTimeout(render, 200); }
  if (id === "sr-oq" && SR.pop) $("#sr-ores").innerHTML = kdbPick(SR.pop.dataset.key.split("|")[1], ev.target.value, "data-srpk");
  if (id === "ks-q" && S.form?.kind === "kswap") $("#ks-res").innerHTML = kdbPick(S.form.id, ev.target.value, "data-kspk", S.form.kdbCur); });
document.addEventListener("change", ev => { if (ev.target.id === "kdbcomm") { KDB.comm = ev.target.value; render(); } });

/* الصفحة والزر في القائمة تحت «جدول الجمعة» */
const _render207 = render;
render = function(){ if (S.view !== "khdb") return _render207.apply(this, arguments);
  $("#title").textContent = TITLES.khdb; $("#add-act").hidden = true; $("#view").innerHTML = vKhdb(); if (typeof afterRender === "function") afterRender("khdb");
  /* شريط تبويبات «خطب الجمعة» كما في بقية صفحات المجموعة */
  const g = vgOf("khdb"), A = g ? vgAllowed(g) : []; if (A.length > 1 && !$("#view > .vg-bar")) { $("#view").insertAdjacentHTML("afterbegin", `<div class="vg-bar" role="tablist" aria-label="${esc(g.title)}">${A.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === "khdb"}" class="${k === "khdb" ? "on" : ""}" data-vgtab="${k}">${esc(l)}</button>`).join("")}</div>`); $("#title").textContent = g.title; }
  if (S.focus === "kdbq") { const i = $("#kdbq"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } };
/* تبويب في مجموعة «خطب الجمعة» بعد «الخطباء»؛ زر القائمة يُضاف قبل ترتيب المجموعات حتى يُدمج معها */
{ const g = VGROUPS.find(x => x.title === "خطب الجمعة"); if (g && !g.tabs.some(t => t[0] === "khdb")) g.tabs.splice(1, 0, ["khdb", "قاعدة الخطباء"]); }
function kdbNavBtn(){ const nav = $("#nav"); if (!nav || nav.querySelector('[data-nav="khdb"]')) return; const a = nav.querySelector('button[data-nav="khatibs"]'); if (!a) return;
  a.insertAdjacentHTML("afterend", `<button data-nav="khdb"${a.hidden ? " hidden" : ""}><svg><use href="#i-users"/></svg><span>قاعدة الخطباء</span></button>`); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender207) */
hookOn("afterRender:pre", function(v){ kdbNavBtn(); }, "add207:ar1:pre");
{ const st = document.createElement("style"); st.textContent = `.kdb-res{display:flex;flex-direction:column;gap:6px;margin-top:6px;max-height:260px;overflow:auto}.kdb-pk{text-align:start;width:100%}.kdb-box{display:block}.kdb-none{padding:8px;line-height:1.7}.sr-pop .kdb-res{max-height:200px}.drawer .kdb-res{max-height:55vh;border:1px solid var(--line);border-radius:12px;padding:6px}.kdb-gh{font-weight:700;font-size:13px;color:var(--primary);margin:8px 2px 2px;display:flex;align-items:center;gap:6px}.kdb-cnt{margin:2px}.kdb-off{opacity:.55;cursor:not-allowed;border-style:dashed!important}.kdb-t td:nth-child(4),.kdb-t td:nth-child(5){white-space:normal;min-width:110px;max-width:200px}.kdb-t td{white-space:normal}`; document.head.appendChild(st); }

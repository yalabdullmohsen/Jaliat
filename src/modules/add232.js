/* ================= v232 (المسار F): الملف الشامل 360 + مستكشف العلاقات + الذاكرة المؤسسية =================
   1) p360Open(kind, id): مكوّن واحد للخطيب (kh: «صف:دور» pri/bak) والمنسق (co: موضعه في الكشف) والجالية (comm: الاسم) والمسجد (mos: المعرّف).
      بطاقة تعريف بلا رقم مدني كامل ولا آيبان كامل (آخر 4 فقط عبر ibMask)، خط زمني موحد، مؤشرات، كيانات مرتبطة قابلة للنقر.
      الربط بالمعرّفات فقط: الخطيب بالرقم المدني (pid/bid/cid) وصفّه، النشاط بمعرّفه، المسجد بمعرّفه، التصريح بـact_id، المهمة بالرابط، التعليق بـtbl/row_id.
      ما يطابق بالاسم فقط (محاضر نشاط، شيخ تصريح، خطيب بلا مدني) يُعرض «احتمال تطابق — يحتاج مراجعة» ولا يُدمج.
      المكافآت: عدد الأشهر للجميع، والمبالغ لأصحاب صلاحية المالية (المدير، iban_view، fin_export) فقط.
   2) مستكشف العلاقات: مستويان كقائمة منظمة (الكيان ← المرتبط مباشرة ← المرتبط بالمرتبط).
   3) مركز المعرفة: يقرأ الموجود فعلًا (kb_items الجديد بـRLS القسم، القرارات، كتب وثيقة، الموافقات، موضوعات الخطب) ببحث عربي مطبّع،
      و«حالات مشابهة» للنشاط وكتاب وثيقة بقواعد شفافة يُذكر سببها. لا بيانات افتراضية. */
const P3 = { kind:"", id:"", tab:"tl", fk:"", more:0, from:null, cm:new Map(), cmBusy:false };
const P3_K = { kh:"خطيب", co:"منسق", comm:"جالية", mos:"مسجد" };
const P3_IC = { kh:"i-mic", co:"i-users", comm:"i-users", mos:"i-dome" };
const p3Money = () => typeof canAmount === "function" ? canAmount() : !!(S.admin || (typeof canIbanView === "function" && canIbanView()) || (typeof canFinExport === "function" && canFinExport())); /* v257: صلاحية المبالغ المستقلة */
const p3Digits = v => String(v ?? "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
const cidMask = v => { const d = p3Digits(v); return d ? `•••• ${d.slice(-4)}` : ""; };
const p3Fri = () => typeof jlFri !== "function" || jlFri();
const p3Mos = name => { if (!name) return null; const k = typeof lnkN === "function" ? lnkN(name) : nkey(name); return (S.mosques || []).find(m => (typeof lnkN === "function" ? lnkN(m.name) : nkey(m.name)) === k) || null; };
const p3NameEq = (a, b) => { const x = nkey(a || ""), y = nkey(b || ""); return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 6 && (x.includes(y) || y.includes(x)))); };
const p3Attr = (k, id) => `data-p360="${esc(k)}" data-p3id="${esc(encodeURIComponent(String(id)))}"`;
const p3Btn = (k, id, lbl, cls) => `<button type="button" class="btn ${cls || "btn-ghost"} p3-open" ${p3Attr(k, id)}>${icon("i-users", 15)} <span class="p3-open-label">${esc(lbl || "الملف الشامل")}</span></button>`;

/* ---------- الخطيب: الشخص = مجموعة (صف، دور) بنفس الرقم المدني ---------- */
function p3KhSlot(id){ const [row, role] = String(id).split(":"), k = S.khatibs.get(row); if (!k || !["pri", "bak"].includes(role)) return null;
  return role === "pri" ? { row, role, k, name:k.pri || "", cid:p3Digits(k.pid), ph:k.pph || "" } : { row, role, k, name:k.bak || "", cid:p3Digits(k.bid), ph:k.bph || "" }; }
function p3KhSlots(id){ const me = p3KhSlot(id); if (!me) return [];
  if (!me.cid) return [me]; const out = [];
  for (const [row, k] of S.khatibs) for (const role of ["pri", "bak"]) { const c = p3Digits(role === "pri" ? k.pid : k.bid); if (c && c === me.cid) out.push(p3KhSlot(row + ":" + role)); }
  return out; }
/* معرّف ثابت للشخص: أصغر «صف:دور» ضمن مجموعته */
const p3KhCanon = id => { const L = p3KhSlots(id).map(s => s.row + ":" + s.role).sort(); return L[0] || id; };
function p3KhPeople(filter){ const seen = new Set(), out = [];
  for (const [row, k] of S.khatibs) for (const role of ["pri", "bak"]) { const nm = role === "pri" ? k.pri : k.bak; if (!String(nm || "").trim() || (filter && !filter(k))) continue;
    const c = p3KhCanon(row + ":" + role); if (seen.has(c)) continue; seen.add(c); out.push({ id:c, name:String(nm).trim() }); }
  return out; }
/* سجل الخطبة يخص الشخص: بالمدني إن وُجد، وإلا بالصف والدور نفسيهما */
function p3SermonOf(r, slots, cid){ if (r.who === "none") return false;
  if (r.who === "other") return !!cid && p3Digits(r.pid) === cid;
  const s = p3KhSlot(r.kh_id + ":" + r.who); if (!s) return false;
  return cid ? s.cid === cid : slots.some(x => x.row === r.kh_id && x.role === r.who); }

/* ---------- تعريف الكيان ---------- */
function p3Ent(kind, id){
  if (kind === "kh") { if (!p3Fri()) return null; const L = p3KhSlots(id); if (!L.length) return null; const me = L[0], cid = me.cid;
    const kb = cid && typeof RH !== "undefined" && RH.kb ? RH.kb.get(cid) || [...RH.kb.values()].find(b => p3Digits(b.cid) === cid) : null;
    const comms = [...new Set(L.map(s => s.k.label || s.k.comm).filter(Boolean))];
    return { kind, id, name:me.name || "خطيب", slots:L, cid,
      sub:`${arCount(L.length, "مسجد")} · ${L.some(s => s.role === "pri") ? "خطيب أساسي" : ""}${L.some(s => s.role === "pri") && L.some(s => s.role === "bak") ? " واحتياط" : L.some(s => s.role === "bak") ? "خطيب احتياط" : ""}`,
      ident:[["الرقم المدني", cid ? cidMask(cid) : "غير مسجل"], ["الهاتف", L.map(s => s.ph).find(Boolean) || ""], ["الجالية", comms.join("، ")], ["الآيبان", kb ? (typeof ibMask === "function" ? ibMask(kb) : "") || "مسجل" : ""], ["البنك", kb?.bank || ""]] }; }
  if (kind === "co") { const c = (S.coords || [])[+id]; if (!c) return null;
    return { kind, id:String(+id), name:c.name || "منسق", c, sub:[c.role, c.comm].filter(Boolean).join(" · "),
      ident:[["الصفة", c.role], ["الجالية", c.comm], ["اللغة", c.lang], ["الهاتف", c.phone], ["البريد", c.email], ["الحالة", c.status]] }; }
  if (kind === "comm") { const c = (S.comms || []).find(x => x.name === id); if (!c) return null; const co = (S.coords || []).filter(x => x.comm === id && x.status !== "سابق");
    return { kind, id, name:c.name, c, sub:co.filter(x => x.role === "منسق").map(x => x.name).join("، ") || "بلا منسق مسجل",
      ident:[["اللغة", c.lang], ["المجموعة", c.group], ["المنسقون", co.map(x => x.name).join("، ")]] }; }
  if (kind === "mos") { const m = (S.mosques || []).find(x => String(x.id) === String(id)); if (!m) return null;
    return { kind, id:m.id, name:m.name ? "مسجد " + m.name : "مسجد", m, sub:[m.area, m.gov].filter(Boolean).join(" · "), ident:[["المنطقة", m.area], ["المحافظة", m.gov]] }; }
  return null; }

/* ---------- الخط الزمني: عناصر موحدة { d, k, t, s, open, prob } ---------- */
const P3_TK = { act:"نشاط", doc:"موافقة", permit:"تصريح", sermon:"خطبة", reward:"مكافأة", wq:"كتاب", task:"مهمة", cmt:"تعليق", req:"طلب", rec:"تسجيل", rec0:"سجل" };
const p3D = v => String(v || "").slice(0, 10).replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$2-$1").replace(/\//g, "-"); /* تاريخ وثيقة يأتي 30/10/2026 */
function p3Acts(ent){ const E = S.E || [];
  if (ent.kind === "comm") return E.filter(e => e.comm === ent.id);
  if (ent.kind === "co") return E.filter(e => e.comm === ent.c.comm);
  if (ent.kind === "mos") return E.filter(e => String(e.mosque) === String(ent.id));
  return []; }
function p3KhRows(ent){ if (!p3Fri()) return [];
  if (ent.kind === "comm") return [...S.khatibs].filter(([, k]) => k.comm === ent.id).map(([r]) => r);
  if (ent.kind === "mos") return [...S.khatibs].filter(([, k]) => p3Mos(k.mosque)?.id === ent.id).map(([r]) => r);
  if (ent.kind === "kh") return [...new Set(ent.slots.map(s => s.row))];
  return []; }
function p3Items(ent){ const out = [], A = p3Acts(ent), aid = new Set(A.map(e => e.id)), rows = p3KhRows(ent), tok = new Set();
  const meta = (t, id) => S.meta?.get?.(t + ":" + id) || {};
  A.forEach(e => { tok.add("act:" + e.id); out.push({ d:e.start || p3D(meta("acts", e.id).at), k:"act", t:`${e.type || "نشاط"}: ${e.mosName || "مسجد غير محدد"}`, s:[ent.kind !== "comm" && e.comm, e.lect, e.st].filter(Boolean).join(" · "), open:"act:" + e.id }); });
  /* الموافقات: موافقة الجالية بحقلها، أو موافقة نشاط مرتبط برقمها */
  const dn = new Set(A.map(e => e.doc).filter(Boolean));
  const docs = (S.docs || []).filter(d => (ent.kind === "comm" && d.comm === ent.id) || (ent.kind === "co" && d.comm === ent.c.comm) || dn.has(d.no));
  docs.forEach(d => { tok.add("doc:" + d.no); out.push({ d:d.date || d.start, k:"doc", t:`موافقة ${d.no || ""}: ${d.subj || ""}`, s:[d.comm, d.start && d.end ? `${fmt(d.start)} – ${fmt(d.end)}` : ""].filter(Boolean).join(" · "), open:"doc:" + d.no }); });
  const dnos = new Set(docs.flatMap(d => [d.no, d.orig]).filter(Boolean).map(String));
  (S.wq || []).filter(w => w.no && dnos.has(String(w.no))).forEach(w => { tok.add("wq:" + w.id); out.push({ d:p3D(w.doc_date) || p3D(w.synced_at), k:"wq", t:`كتاب ${w.no}: ${w.subj || ""}`, s:[w.kind, w.sender || w.to_whom].filter(Boolean).join(" · "), open:"wq:" + w.id }); });
  /* التصاريح: بالنشاط المرتبط، أو جالية التصريح نفسها، أو المنسق المسمّى فيه ضمن جاليته */
  (S.permits || []).forEach(p => { const d = p.data || {};
    const hit = aid.has(p.act_id) || (ent.kind === "comm" && d.comm === ent.id) || (ent.kind === "co" && d.comm === ent.c.comm && nkey(d.coord || "") === nkey(ent.c.name));
    if (hit) { tok.add("permit:" + p.id); out.push({ d:p3D(p.issued_at), k:"permit", t:`تصريح ${p.no || ""}: ${d.sheikh || ""}`, s:[d.mosque, p.revoked ? "ملغى" : p.until ? (p.until >= TODAY ? "ساري حتى " + fmt(p.until) : "منتهٍ") : ""].filter(Boolean).join(" · "), open:"permit:" + p.id }); } });
  rows.forEach(r => tok.add("kh:" + r));
  /* خطب الجمعة */
  if (rows.length && typeof SR !== "undefined" && SR.rows) { const rs = new Set(rows);
    for (const r of SR.rows.values()) { const k = S.khatibs.get(r.kh_id);
      const mine = ent.kind === "kh" ? p3SermonOf(r, ent.slots, ent.cid) : rs.has(r.kh_id) && r.who !== "none";
      if (!mine) continue; const nm = r.who === "other" ? r.name : r.who === "pri" ? k?.pri : k?.bak;
      out.push({ d:r.fri, k:"sermon", t:`خطبة جمعة: ${k?.mosque || "مسجد"}`, s:[ent.kind !== "kh" && nm, r.who === "bak" ? "احتياط" : r.who === "other" ? "بديل" : "", ent.kind !== "comm" && (k?.label || k?.comm)].filter(Boolean).join(" · "), open:"kh:" + r.kh_id }); } }
  /* المكافآت بالمدني فقط */
  if (ent.kind === "kh" && ent.cid && typeof RH !== "undefined") (RH.rows || []).filter(r => p3Digits(r.cid) === ent.cid).forEach(r =>
    out.push({ d:(r.month || "") + "-01", k:"reward", t:`مكافأة شهر ${String(r.month || "").split("-").reverse().map(Number).join("/")}`, s:[arCount(r.count || 0, "خطبة"), p3Money() ? `${(+r.amount || 0).toLocaleString("en-US")} د.ك` : "المبلغ لأصحاب صلاحية المالية"].join(" · ") }));
  /* الطلبات وتسجيلات البوابة للجالية */
  const cm = ent.kind === "comm" ? ent.id : ent.kind === "co" ? ent.c.comm : "";
  if (cm) { (S.reqs || []).filter(r => (r.data?.comm || r.comm) === cm).forEach(r => { tok.add("req:" + r.id); out.push({ d:p3D(r.created_at), k:"req", t:`طلب ${r.no ? "#" + r.no : ""} ${r.data?.title || r.data?.org || ""}`.trim(), s:r.status || "", open:"req:" + r.id }); });
    (S.srecs || []).filter(r => r.comm === cm).forEach(r => out.push({ d:p3D(r.created_at), k:"rec", t:`تسجيل ${r.kind === "lesson" ? "درس" : "خطبة"}${r.khatib ? ": " + r.khatib : ""}`, s:r.reviewed_at ? "مُراجع" : "بانتظار المراجعة" })); }
  /* المهام: برابطها الصريح لأحد سجلات الكيان */
  (S.tasks || []).forEach(t => { const l = String(t.link || "").replace(/^#/, ""); if (l && tok.has(l)) out.push({ d:p3D(t.created_at), k:"task", t:`مهمة ${t.no ? "#" + t.no : ""}: ${t.title || ""}`, s:[t.status, t.due ? "الاستحقاق " + fmt(t.due) : ""].filter(Boolean).join(" · "), open:"task:" + t.id }); });
  /* التعليقات: تُجلب عند الفتح بمعرّفات السجلات */
  (P3.cm.get(p3Key(ent)) || []).forEach(c => out.push({ d:p3D(c.created_at), k:"cmt", t:String(c.body || "").slice(0, 140), s:[typeof whoName === "function" ? whoName(c.user_id) : "", c.private ? "خاص" : ""].filter(Boolean).join(" · "), open:c.tbl === "acts" ? "act:" + c.row_id : c.tbl === "khatibs" ? "kh:" + c.row_id : "" }));
  return out.sort((a, b) => String(b.d || "").localeCompare(String(a.d || ""))); }
const p3Key = ent => ent.kind + "|" + ent.id;
function p3CmtRefs(ent){ const R = []; p3Acts(ent).forEach(e => R.push(["acts", e.id])); p3KhRows(ent).forEach(r => R.push(["khatibs", r])); if (ent.kind === "mos") R.push(["mosques", String(ent.id)]); return R; }
async function p3LoadCmts(ent){ const key = p3Key(ent); if (P3.cm.has(key) || P3.cmBusy) return; const R = p3CmtRefs(ent); if (!R.length) { P3.cm.set(key, []); return; }
  P3.cmBusy = true; const ids = [...new Set(R.map(r => r[1]))].slice(0, 300), tb = new Set(R.map(r => r[0]));
  const { data, error } = await sb.from("comments").select("id,tbl,row_id,body,private,user_id,created_at").in("row_id", ids).limit(500); P3.cmBusy = false;
  const ok = new Set(R.map(r => r[0] + ":" + r[1])); P3.cm.set(key, error ? [] : (data || []).filter(c => tb.has(c.tbl) && ok.has(c.tbl + ":" + c.row_id)));
  if (S.view === "p360" && P3.kind === ent.kind && String(P3.id) === String(ent.id)) render(); }

/* ---------- احتمال تطابق (بالاسم فقط، لا دمج) ---------- */
function p3Probable(ent){ const out = [];
  if (ent.kind === "kh") { const nm = ent.name, mine = new Set(ent.slots.map(s => s.row + ":" + s.role));
    for (const [row, k] of S.khatibs) for (const role of ["pri", "bak"]) { const s = p3KhSlot(row + ":" + role); if (!s || mine.has(row + ":" + role) || !p3NameEq(s.name, nm)) continue;
      out.push({ t:`${s.name} (${role === "pri" ? "أساسي" : "احتياط"}) — ${k.mosque || "مسجد"}`, why:s.cid && ent.cid ? "اسم مشابه برقم مدني مختلف" : "اسم مشابه بلا رقم مدني للمطابقة", p3:["kh", row + ":" + role] }); }
    (S.E || []).filter(e => p3NameEq(e.lect, nm)).forEach(e => out.push({ t:`محاضر نشاط: ${e.lect} — ${e.mosName || ""}`, why:"المحاضر مسجل بالاسم فقط في النشاط", open:"act:" + e.id }));
    (S.permits || []).filter(p => p3NameEq(p.data?.sheikh, nm)).forEach(p => out.push({ t:`محاضر تصريح ${p.no || ""}: ${p.data.sheikh}`, why:"المحاضر مسجل بالاسم فقط في التصريح", open:"permit:" + p.id })); }
  if (ent.kind === "co") (S.coords || []).forEach((c, i) => { if (i !== +ent.id && p3NameEq(c.name, ent.c.name)) out.push({ t:`${c.name} — ${c.comm || ""}`, why:c.comm === ent.c.comm ? "اسم مشابه في الجالية نفسها" : "اسم مشابه في جالية أخرى", p3:["co", i] }); });
  return out.slice(0, 40); }

/* ---------- الجيران (للكيانات المرتبطة ومستكشف العلاقات) ---------- */
function p3Nb(kind, id){ const out = [], add = (k, i, l, why) => { if (!out.some(x => x.k === k && String(x.id) === String(i))) out.push({ k, id:i, l, why }); };
  const ent = p3Ent(kind, id); if (!ent) return out;
  if (kind === "comm") { (S.coords || []).forEach((c, i) => { if (c.comm === id && c.status !== "سابق") add("co", i, c.name, c.role || "منسق"); });
    p3Acts(ent).forEach(e => { const m = (S.mosques || []).find(x => String(x.id) === String(e.mosque)); if (m) add("mos", m.id, "مسجد " + m.name, "مكان نشاط"); });
    if (p3Fri()) { for (const [, k] of S.khatibs) if (k.comm === id) { const m = p3Mos(k.mosque); if (m) add("mos", m.id, "مسجد " + m.name, "خطبة جمعة"); }
      p3KhPeople(k => k.comm === id).forEach(p => add("kh", p.id, p.name, "خطيب الجالية")); } }
  if (kind === "co" && ent.c.comm && (S.comms || []).some(c => c.name === ent.c.comm)) { add("comm", ent.c.comm, ent.c.comm, "جاليته"); (S.coords || []).forEach((c, i) => { if (i !== +id && c.comm === ent.c.comm && c.status !== "سابق") add("co", i, c.name, "منسق في الجالية نفسها"); }); }
  if (kind === "mos") { p3Acts(ent).forEach(e => { if (e.comm && (S.comms || []).some(c => c.name === e.comm)) add("comm", e.comm, e.comm, "نشاط في المسجد"); });
    if (p3Fri()) { for (const [, k] of S.khatibs) if (p3Mos(k.mosque)?.id === ent.id && k.comm && (S.comms || []).some(c => c.name === k.comm)) add("comm", k.comm, k.comm, "خطبة جمعة");
      p3KhPeople(k => p3Mos(k.mosque)?.id === ent.id).forEach(p => add("kh", p.id, p.name, "خطيب المسجد")); } }
  if (kind === "kh") ent.slots.forEach(s => { const m = p3Mos(s.k.mosque); if (m) add("mos", m.id, "مسجد " + m.name, s.role === "pri" ? "خطيب أساسي" : "خطيب احتياط");
    if (s.k.comm && (S.comms || []).some(c => c.name === s.k.comm)) add("comm", s.k.comm, s.k.comm, "جالية الخطبة"); });
  return out; }

/* ---------- العرض ---------- */
function p3Open(kind, id, opt){ if (kind === "kh") id = p3KhCanon(id);
  if (!p3Ent(kind, id)) return toast("السجل غير موجود أو غير متاح لحسابك");
  P3.from = relFrom() || (S.view === "p360" ? P3.from : null); Object.assign(P3, { kind, id:String(id), tab:opt?.tab || "tl", fk:"", more:0 });
  if (typeof closeDrawer === "function" && !$("#drawer").hidden) closeDrawer();
  if (kind === "kh" && typeof RH !== "undefined" && !RH.loaded && typeof rhLoad === "function") rhLoad().then(() => S.view === "p360" && render()).catch(e => (logErr("add232", e)));
  if (kind === "kh" && typeof SR !== "undefined" && !SR.loaded && typeof srLoad === "function") srLoad().then(() => S.view === "p360" && render()).catch(e => (logErr("add232", e)));
  go("p360"); }
const p360Open = p3Open;
TITLES.p360 = "الملف الشامل";
function p3Kpis(ent, I){ const y = kwNow(); y.setFullYear(y.getFullYear() - 1); const yr = isoOf(y);
  const k = (l, v, c) => `<div class="kpi p3-k"${c ? ` style="--k:var(--${c})"` : ""}><span>${esc(l)}</span><b class="num">${v}</b></div>`;
  const A = p3Acts(ent), run = A.filter(e => e.st === "جارٍ" || e.st === "ينتهي قريباً").length, perm = I.filter(x => x.k === "permit" && !/ملغى|منتهٍ/.test(x.s)).length;
  const serm = I.filter(x => x.k === "sermon" && x.d >= yr).length, last = I.find(x => x.k === "sermon");
  if (ent.kind === "kh") { const rw = I.filter(x => x.k === "reward"), sum = p3Money() && typeof RH !== "undefined" ? (RH.rows || []).filter(r => p3Digits(r.cid) === ent.cid).reduce((a, r) => a + (+r.amount || 0), 0) : null;
    return k("المساجد", ent.slots.length) + k("خطب آخر 12 شهرًا", serm, "ok") + k("آخر خطبة", last ? fmt(last.d) : "—", "gold") + k(sum !== null ? "إجمالي المكافآت (د.ك)" : "أشهر المكافآت", sum !== null ? sum.toLocaleString("en-US") : rw.length); }
  const tasks = I.filter(x => x.k === "task" && !/منجزة|ملغاة/.test(x.s)).length;
  return k("الأنشطة", A.length) + k("الجارية الآن", run, "ok") + k("تصاريح سارية", perm, "gold") + (ent.kind !== "co" && p3Fri() ? k("خطب آخر 12 شهرًا", serm) : k("مهام مفتوحة", tasks, "bad")); }
function p3Line0(x){ const inner = `<span class="p3-dt num">${x.d ? esc(fmt(p3D(x.d))) : "—"}</span><span class="chip p3-c p3-${esc(x.k)}">${esc(P3_TK[x.k] || x.k)}</span><span class="p3-tx"><b>${esc(x.t)}</b>${x.s ? `<span>${esc(x.s)}</span>` : ""}</span>`;
  return x.open ? `<button type="button" class="p3-li" data-open="${esc(x.open)}">${inner}<span class="rd-ar" aria-hidden="true">‹</span></button>` : `<div class="p3-li">${inner}</div>`; }
function p3Chip(n){ return `<button type="button" class="p3-ent" ${p3Attr(n.k, n.id)}>${icon(P3_IC[n.k] || "i-list", 14)}<b>${esc(n.l)}</b>${n.why ? `<small>${esc(n.why)}</small>` : ""}</button>`; }
function p3Rel(ent){ const L1 = p3Nb(ent.kind, ent.id), seen = new Set([ent.kind + "|" + ent.id, ...L1.map(n => n.k + "|" + n.id)]);
  if (!L1.length) return `<div class="empty">لا كيانات مرتبطة بالمعرّفات المسجلة.</div>`;
  const grp = L => Object.keys(P3_K).map(k => [k, L.filter(n => n.k === k)]).filter(([, l]) => l.length);
  return `<p class="p3-note">المستوى الأول: المرتبط مباشرة بالمعرّفات. المستوى الثاني: ما يرتبط بكل منها ولم يظهر قبل. اضغط أي اسم لفتح ملفه الشامل.</p>
    <ul class="p3-tree">${grp(L1).map(([k, l]) => `<li class="p3-g"><div class="p3-gh">${esc(P3_K[k])} <span class="num">${l.length}</span></div><ul>${l.slice(0, 40).map(n => {
      const L2 = p3Nb(n.k, n.id).filter(m => !seen.has(m.k + "|" + m.id));
      return `<li>${p3Chip(n)}${L2.length ? `<ul class="p3-l2">${grp(L2).map(([k2, l2]) => `<li><span class="p3-gh2">${esc(P3_K[k2])} (${l2.length})</span>${l2.slice(0, 12).map(p3Chip).join("")}${l2.length > 12 ? `<span class="p3-more">و${l2.length - 12} أخرى</span>` : ""}</li>`).join("")}</ul>` : ""}</li>`; }).join("")}${l.length > 40 ? `<li class="p3-more">و${l.length - 40} أخرى</li>` : ""}</ul></li>`).join("")}</ul>`; }
function vP360(){ const ent = p3Ent(P3.kind, P3.id);
  if (!ent) return pfPick();
  p3LoadCmts(ent); const I = p3Items(ent), P = p3Probable(ent), nb = p3Nb(ent.kind, ent.id);
  const kinds = [...new Set(I.map(x => x.k))], L = I.filter(x => !P3.fk || x.k === P3.fk), lim = 60 + P3.more;
  const idn = ent.ident.filter(([, v]) => String(v || "").trim());
  return `<div class="toolbar p3-bar"><button type="button" class="btn btn-ghost" data-p3pick>ملف آخر</button>${P3.from ? `<button type="button" class="btn btn-ghost" data-open="${esc(P3.from.h)}">${esc("عودة إلى: " + P3.from.t)}</button>` : ""}<div class="seg" style="flex:none"><button type="button" data-p3tab="tl" aria-pressed="${P3.tab === "tl"}">الخط الزمني</button><button type="button" data-p3tab="rel" aria-pressed="${P3.tab === "rel"}">مستكشف العلاقات</button></div></div>
  <section class="panel p3-card"><div class="p3-hd"><span class="p3-av">${icon(P3_IC[ent.kind], 22)}</span><div class="p3-nm"><span class="chip gold">${esc(P3_K[ent.kind])}</span><h2>${esc(ent.name)}</h2><span class="s">${esc(ent.sub || "")}</span></div></div>
    ${idn.length ? `<dl class="p3-id">${idn.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd${/مدني|هاتف|آيبان/.test(l) ? ' class="num" dir="ltr"' : ""}>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
    ${ent.kind === "kh" ? `<p class="p3-note">الرقم المدني والآيبان يظهران بآخر 4 أرقام فقط.</p>` : ""}</section>
  <div class="kpis p3-kpis">${p3Kpis(ent, I)}</div>
  ${nb.length ? `<section class="panel p3-sec"><div class="panel-h"><h3>الكيانات المرتبطة</h3><span class="chip">${nb.length}</span></div><div class="p3-ents">${nb.slice(0, 30).map(p3Chip).join("")}${nb.length > 30 ? `<span class="p3-more">و${nb.length - 30} أخرى في «مستكشف العلاقات»</span>` : ""}</div></section>` : ""}
  ${P3.tab === "rel" ? `<section class="panel p3-sec"><div class="panel-h"><h3>مستكشف العلاقات (مستويان)</h3></div><div class="panel-b">${p3Rel(ent)}</div></section>` : `
  <section class="panel p3-sec"><div class="panel-h"><h3>الخط الزمني الموحد</h3><span class="chip">${L.length}</span></div>
    <div class="p3-fk"><button type="button" class="p3-f${!P3.fk ? " on" : ""}" data-p3fk="">الكل</button>${kinds.map(k => `<button type="button" class="p3-f${P3.fk === k ? " on" : ""}" data-p3fk="${esc(k)}">${esc(P3_TK[k] || k)} <span class="num">${I.filter(x => x.k === k).length}</span></button>`).join("")}</div>
    <div class="p3-tl">${L.slice(0, lim).map(p3Line).join("") || `<div class="empty">لا سجلات مرتبطة بعد.</div>`}</div>
    ${L.length > lim ? `<div class="p3-mr"><button type="button" class="btn btn-ghost" data-p3more>عرض المزيد (${L.length - lim})</button></div>` : ""}</section>`}
  ${P.length ? `<section class="panel p3-sec p3-prob"><div class="panel-h"><h3>احتمال تطابق — يحتاج مراجعة</h3><span class="chip warn">${P.length}</span></div>
    <p class="p3-note">سجلات تشبهه بالاسم فقط وليس بينها معرّف مشترك؛ لم تُضم إلى الملف ولا تُدمج تلقائيًا. افتح كل سجل وتحقق يدويًا.</p>
    <div class="p3-tl">${P.map(x => x.p3 ? `<button type="button" class="p3-li" ${p3Attr(x.p3[0], x.p3[1])}><span class="chip warn p3-c">مراجعة</span><span class="p3-tx"><b>${esc(x.t)}</b><span>${esc(x.why)}</span></span><span class="rd-ar">‹</span></button>`
      : `<button type="button" class="p3-li" data-open="${esc(x.open)}"><span class="chip warn p3-c">مراجعة</span><span class="p3-tx"><b>${esc(x.t)}</b><span>${esc(x.why)}</span></span><span class="rd-ar">‹</span></button>`).join("")}</div></section>` : ""}`; }

/* ---------- الذاكرة المؤسسية: مركز المعرفة ---------- */
const KB = { rows:[], dec:[], loaded:false, busy:false, err:"", q:"", src:"" };
const kbN = s => norm(String(s || "")).replace(/[ً-ْٰ]/g, "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").toLowerCase().trim();
const KB_KINDS = ["قرار", "دليل", "إجراء"];
async function kbLoad(){ if (KB.busy) return; KB.busy = true;
  const [a, b] = await Promise.all([sbAll("kb_items", { order:[["issued_on", false]] }), sbAll("decisions", { order:[["issued_at", false]] })]);
  KB.busy = false; KB.loaded = true; KB.err = a.error ? "تعذّر تحميل التعاميم والأدلة الآن" : "";
  KB.rows = a.data || []; KB.dec = b.error ? [] : b.data || []; }
function kbAll(){ const out = [];
  KB.rows.forEach(r => out.push({ src:"kb", sl:r.kind, d:r.issued_on || p3D(r.created_at), t:r.title, s:[r.ref_no && "رقم " + r.ref_no, (r.tags || []).join("، ")].filter(Boolean).join(" · "), body:r.body, kb:r.id }));
  KB.dec.forEach(r => out.push({ src:"dec", sl:r.kind === "تعميم" ? "تعميم" : "قرار", d:p3D(r.issued_at), t:`${r.kind === "تعميم" ? "تعميم" : "قرار"} ${r.no || ""}: ${r.title || ""}`, s:r.cancelled ? "ملغى" : "", body:r.body, dec:r.id }));
  (S.wq || []).forEach(w => out.push({ src:"wq", sl:"كتاب " + (w.kind || ""), d:p3D(w.doc_date) || p3D(w.synced_at), t:`${w.no || ""} ${w.subj || ""}`.trim(), s:[w.sender, w.to_whom].filter(Boolean).join(" ← "), body:"", open:"wq:" + w.id }));
  (S.docs || []).forEach(d => out.push({ src:"doc", sl:"موافقة", d:d.date || d.start, t:`${d.no || ""} ${d.subj || ""}`.trim(), s:d.comm || "", body:d.notes || "", open:"doc:" + d.no }));
  if (p3Fri()) (S.ftopics || []).forEach(f => out.push({ src:"topic", sl:"موضوع خطبة", d:f.fri, t:f.title || "", s:"", body:f.points || "" }));
  return out; }
const KB_SRC = { kb:"تعاميم وأدلة", dec:"القرارات", wq:"كتب وثيقة", doc:"الموافقات", topic:"موضوعات الخطب" };
TITLES.kb = "مركز المعرفة";
function vKb(){ if (!KB.loaded) { kbLoad().then(() => S.view === "kb" && render()); return `<div class="loading">جارٍ تحميل مركز المعرفة…</div>`; }
  const all = kbAll(), Q = kbN(KB.q).split(" ").filter(Boolean).map(w => w.length > 4 ? w.replace(/^ال/, "") : w); /* «التصاريح» تطابق «تصاريح» */
  const hit = x => !Q.length || (h => Q.every(w => h.includes(w)))(kbN(x.t + " " + x.s + " " + x.sl + " " + x.body));
  const L = all.filter(x => (!KB.src || x.src === KB.src) && hit(x)).sort((a, b) => String(b.d || "").localeCompare(String(a.d || "")));
  const cnt = s => all.filter(x => x.src === s).length, canAdd = !!S.canWrite;
  const snip = x => { if (!Q.length || !x.body) return ""; const b = String(x.body), nb = kbN(b), i = nb.indexOf(Q[0]); if (i < 0) return ""; const st = Math.max(0, Math.round(i * b.length / Math.max(nb.length, 1)) - 40); return `<span class="kb-sn">…${esc(b.slice(st, st + 160))}…</span>`; };
  return `<div class="toolbar kb-bar"><div class="search"><svg><use href="#i-search"/></svg><input id="kbq" class="f" placeholder="ابحث في التعاميم والقرارات والكتب…" title="بحث بلا اعتبار للهمزات والتشكيل وأل التعريف" value="${esc(KB.q)}" autocomplete="off"></div>
    <select class="f" id="kbsrc" aria-label="المصدر"><option value="">كل المصادر (${all.length})</option>${Object.entries(KB_SRC).filter(([k]) => k !== "topic" || p3Fri()).map(([k, l]) => `<option value="${k}"${KB.src === k ? " selected" : ""}>${l} (${cnt(k)})</option>`).join("")}</select>
    ${canAdd ? `<button type="button" class="btn btn-primary" data-kbnew>${icon("i-plus")} إضافة قرار أو دليل</button>` : ""}<span class="count">${L.length}</span></div>
  ${KB.err ? `<div class="check warn">${esc(KB.err)}</div>` : ""}
  ${!KB.rows.length && !KB.dec.length ? `<div class="check">لا توجد تعاميم أو قرارات أو أدلة مسجلة بعد في القسم${canAdd ? "، وتُضاف من زر «إضافة قرار أو دليل»" : ""}. يعرض المركز الآن الكتب والموافقات الموجودة فعلًا.</div>` : ""}
  <div class="panel"><div class="p3-tl kb-list">${L.slice(0, KB.n || 30).map(x => { const inner = `<span class="p3-dt num">${x.d ? esc(fmt(p3D(x.d))) : "—"}</span><span class="chip p3-c kb-${esc(x.src)}">${esc(x.sl)}</span><span class="p3-tx"><b>${esc(x.t)}</b>${x.s ? `<span>${esc(x.s)}</span>` : ""}${snip(x)}</span>`;
    return x.open ? `<button type="button" class="p3-li" data-open="${esc(x.open)}">${inner}</button>` : x.kb ? `<button type="button" class="p3-li" data-kbopen="${esc(x.kb)}">${inner}</button>` : x.dec ? `<button type="button" class="p3-li" data-kbdec="${esc(x.dec)}">${inner}</button>` : `<div class="p3-li">${inner}</div>`; }).join("") || `<div class="empty">لا نتائج${KB.q ? " لهذا البحث" : ""}.</div>`}</div>
    ${L.length > (KB.n || 30) ? `<div style="padding:10px 14px;text-align:center"><button type="button" class="btn btn-ghost" data-kbmore>عرض المزيد (${L.length - (KB.n || 30)})</button></div>` : ""}</div>`; } /* v347: 30 في الصفحة بدل 150 دفعة واحدة */
document.addEventListener("click", ev => { if (ev.target.closest && ev.target.closest("[data-kbmore]")) { KB.n = (KB.n || 30) + 30; render(); } });
function kbForm(id){ const r = id ? KB.rows.find(x => x.id === id) : null, canEdit = !!S.canWrite;
  if (!canEdit) { if (!r) return; return openDrawer(r.title, `<div class="kb-view"><p class="s">${esc(r.kind)}${r.ref_no ? " · رقم " + esc(r.ref_no) : ""}${r.issued_on ? " · " + fmt(r.issued_on) : ""}</p><div class="kb-body">${esc(r.body || "")}</div></div>`, ""); }
  S.form = { kind:"kb", id:r?.id || null };
  openDrawer(r ? "تعديل " + r.kind : "إضافة قرار أو دليل", `<div class="form kb-form">
    <label class="fld"><span class="lbl">النوع</span><select class="f" id="kb-kind">` + opts(KB_KINDS, r?.kind || "قرار") + `</select></label>
    <label class="fld"><span class="lbl">العنوان</span><input class="f" id="kb-title" maxlength="300" value="${esc(r?.title || "")}"></label>
    <div class="kb-2"><label class="fld"><span class="lbl">الرقم المرجعي (اختياري)</span><input class="f" id="kb-ref" maxlength="60" value="${esc(r?.ref_no || "")}"></label>
    <label class="fld"><span class="lbl">تاريخ الإصدار</span><input class="f" type="date" id="kb-date" value="${esc(r?.issued_on || "")}"></label></div>
    <label class="fld"><span class="lbl">كلمات مفتاحية (مفصولة بفاصلة)</span><input class="f" id="kb-tags" value="${esc((r?.tags || []).join("، "))}"></label>
    <label class="fld"><span class="lbl">النص</span><textarea class="f" id="kb-body" rows="10" maxlength="20000">${esc(r?.body || "")}</textarea></label></div>`,
    `<button type="button" class="btn btn-primary" data-kbsave>حفظ</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button>`); }
async function kbSave(btn){ const shut = drawerNow(); const v = s => ($(s)?.value || "").trim(), title = v("#kb-title");
  if (title.length < 3) return toast("اكتب عنوانًا واضحًا");
  const row = { kind:v("#kb-kind"), title, ref_no:v("#kb-ref") || null, issued_on:v("#kb-date") || null, body:v("#kb-body"), tags:v("#kb-tags").split(/[،,]/).map(s => s.trim()).filter(Boolean).slice(0, 20) };
  btn.disabled = true; const id = S.form?.id;
  const q = id ? sb.from("kb_items").update({ ...row, updated_by:S.me?.id, updated_at:new Date().toISOString() }).eq("id", id) : sb.from("kb_items").insert(row);
  const { error } = await q; btn.disabled = false; if (error) return writeFail(error);
  shut(); KB.loaded = false; await kbLoad(); render(); toast("حُفظ في مركز المعرفة ✓"); }

/* ---------- حالات مشابهة (قواعد شفافة) ---------- */
function simActs(id){ const e = S.byId?.get(id); if (!e) return [];
  return (S.E || []).filter(x => x.id !== id).map(x => { const why = [];
    if (e.comm && x.comm === e.comm) why.push("نفس الجالية"); if (e.mosque && String(x.mosque) === String(e.mosque)) why.push("نفس المسجد"); if (e.type && x.type === e.type) why.push("نفس النوع");
    return { x, why, sc:(why.includes("نفس الجالية") ? 3 : 0) + (why.includes("نفس المسجد") ? 2 : 0) + (why.includes("نفس النوع") ? 1 : 0) }; })
    .filter(r => r.why.length >= 2).sort((a, b) => b.sc - a.sc || String(b.x.start || "").localeCompare(String(a.x.start || ""))).slice(0, 8); }
/* الكلمات بصيغتها المطبّعة للمقارنة، مع الاحتفاظ بأول صيغة أصلية لعرض السبب */
const simWords = s => { const M = new Map(); String(s || "").split(/\s+/).forEach(o => { const k = kbN(o).replace(/^ال(?=..)/, ""); if (k.length >= 4 && !M.has(k)) M.set(k, o.replace(/[^\p{L}\p{N}]/gu, "")); }); return M; };
function simWq(id){ const w = (S.wq || []).find(x => String(x.id) === String(id)); if (!w) return []; const W = simWords(w.subj);
  return (S.wq || []).filter(x => x.id !== w.id).map(x => { const why = [], com = [...simWords(x.subj).keys()].filter(t => W.has(t)).map(t => W.get(t));
    if (w.kind && x.kind === w.kind) why.push("نفس النوع"); if (w.sender && x.sender === w.sender) why.push("نفس الجهة المرسلة"); else if (w.to_whom && x.to_whom === w.to_whom) why.push("نفس الجهة المرسل إليها");
    if (com.length >= 2) why.push("كلمات مشتركة: " + com.slice(0, 3).join("، "));
    return { x, why, sc:why.length + com.length / 10 }; }).filter(r => r.why.length >= 2 && r.why.some(y => y !== "نفس النوع")).sort((a, b) => b.sc - a.sc || String(b.x.doc_date || "").localeCompare(String(a.x.doc_date || ""))).slice(0, 8); }
function simBlock(kind, id){ const L = kind === "act" ? simActs(id) : simWq(id);
  const rule = kind === "act" ? "تظهر الأنشطة التي تشترك مع هذا النشاط في معيارين على الأقل من: الجالية، المسجد، النوع." : "تظهر الكتب التي تشترك في معيارين على الأقل من: النوع، الجهة، كلمتين في الموضوع.";
  return `<div class="sim-box" id="sim-box"><div class="sim-h">${icon("i-list", 15)} حالات مشابهة <span class="num">${L.length}</span></div><p class="p3-note">${rule}</p>
    ${L.map(({ x, why }) => `<button type="button" class="p3-li" data-open="${kind === "act" ? "act:" + esc(x.id) : "wq:" + esc(x.id)}"><span class="p3-tx"><b>${esc(kind === "act" ? `${x.type || "نشاط"}: ${x.mosName || ""} · ${x.comm || ""}` : `${x.no || ""} ${x.subj || ""}`)}</b><span>السبب: ${esc(why.join(" + "))}${kind === "act" && x.st ? " · " + esc(arStatus(x.st)) : ""}</span></span></button>`).join("") || `<div class="p3-note">لا حالات مشابهة بهذه القواعد.</div>`}</div>`; }
const simBtn = (kind, id) => `<div class="sim-wrap"><button type="button" class="btn btn-ghost" data-sim="${esc(kind)}" data-simid="${esc(id)}">${icon("i-list", 15)} حالات مشابهة</button></div>`;

/* ---------- الأغلفة على الدوال الموجودة ---------- */
pageOn("kb", { ready:true, draw:() => vKb() });
pageOn("p360", { ready:true, draw:() => vP360(), title:() => { const ent = p3Ent(P3.kind, P3.id); return ent ? (innerWidth < 640 ? ent.name : `${TITLES.p360}: ${ent.name}`) : TITLES.p360; } });
/* «مرتبط به»: سطر واحد في كل نافذة (نشاط، طلب، تصريح، كتاب، خطيب، منسق، مسجد)، وكل اسم فيه يفتح ملفه الشامل.
   الربط بالمعرّف أو بالاسم المطابق في القوائم نفسها فقط؛ ما لا يُعرف لا يظهر. L: قائمة [نوع، معرّف، نص] */
function relRow(L){ const seen = new Set(), H = L.filter(x => x && x[1] !== "" && x[1] != null && p3Ent(x[0], x[1]) && !seen.has(x[0] + x[1]) && seen.add(x[0] + x[1])).slice(0, 6).map(([k, id, l]) => p3Chip({ k, id, l }));
  return H.length ? `<nav class="rel-row" aria-label="مرتبط به"><span class="s">مرتبط به</span>` + H.join("") + `</nav>` : ""; }
const relMos = v => { const m = v && ((S.mosques || []).find(x => String(x.id) === String(v)) || p3Mos(String(v).replace(/^مسجد\s+/, ""))); return m ? ["mos", m.id, "مسجد " + m.name] : null; };
const relComm = c => { if (!c) return []; const i = (S.coords || []).findIndex(x => x.comm === c && x.role === "منسق" && x.status !== "سابق"); return [["comm", c, "الجالية: " + c], i >= 0 ? ["co", i, "المنسق: " + S.coords[i].name] : null]; };
const relActs = A => { const E = A.filter(Boolean); return [...E.map(e => relMos(e.mosque)), ...[...new Set(E.map(e => e.comm))].flatMap(relComm)]; };
function relPut(L){ const b = $(".drawer-b"), h = b && !b.querySelector(".rel-row") && relRow(L); if (!h) return; const at = b.querySelector(".pc-bar, .rd5-h, .wqpath"); if (at) at.insertAdjacentHTML("afterend", h); else b.insertAdjacentHTML("afterbegin", h); }
const relReq = r => [relMos(r.data?.mosque), ...(r.data?.acts || []).map(a => relMos(a.mosque)), ...relComm(r.data?.comm)];
/* النافذة التي جاء منها، ليعود إليها من الملف الشامل */
function relFrom(){ const F = S.form, d = $("#drawer"), k = F && { act:"act", req:"req", permitv:"permit", wq:"wq", kh:"kh" }[F.kind]; return k && F.id && d && !d.hidden ? { h:k + ":" + F.id, t:d.querySelector(".drawer-h h3")?.textContent || "النافذة" } : null; }
hookOn("permitView", id => { const p = (S.permits || []).find(x => x.id === id); if (!p) return; const e = p.act_id && S.byId?.get(p.act_id); relPut(e ? relActs([e]) : [relMos(p.data?.mosque), ...relComm(p.data?.comm)]); }, "add232:permitView");
hookOn("wqForm", (r, id) => { const w = wqById(id); if (!w || S.form?.kind !== "wq") return r; const own = docActs(w.no), A = own.length ? own : S.E.filter(e => e.doc && (w.refs || []).includes(e.doc)); relPut(A.length ? relActs(A) : [relMos(wqLectMos(w).mos)]); return r; }, "add232:wqRel");
hookOn("vComm", h => { return S.comm && (S.comms || []).some(c => c.name === S.comm) ? `<div class="p3-entry">${p3Btn("comm", S.comm, "الملف الشامل للجالية", "btn-primary")}</div>` + h : h; }, "add232:vComm");
/* دروس الموافقة، ومنها المجدَّدة التي تنتقل إليها يوم تنتهي موافقتها السابقة */
function docLessons(no){ const L = docActs(no), b = $(".drawer-b"); if (!L.length || !b) return;
  const h = `<details class="p3-dl"${L.length < 7 ? " open" : ""}><summary><b>${esc(arCount(L.length, "نشاط"))} في هذه الموافقة</b></summary>${L.map(e => `<button type="button" class="p3-li" data-open="act:${esc(e.id)}"><span class="p3-tx"><b>${esc(e.mosName || e.title || "نشاط")}</b><span class="s">${esc([daysText(e), e.time, e.lect, e.doc === no ? "" : `ينتقل إليها بعد ${fmt(docBy[e.doc]?.end)}`].filter(Boolean).join(" · "))}</span></span></button>`).join("")}</details>`, r = b.querySelector(".rel-row");
  if (r) r.insertAdjacentHTML("afterend", h); else b.insertAdjacentHTML("afterbegin", h); }
hookOn("listForm:done", (kind, key) => { if (S.form?.kind !== "list" || !(S.form.i >= 0)) return;
  if (kind === "co") relPut([["co", S.form.i, "الملف الشامل للمنسق"], ["comm", S.coords[S.form.i]?.comm, "الجالية: " + S.coords[S.form.i]?.comm]]); else if (kind === "doc") { relPut(relComm(docBy[key]?.comm)); docLessons(key); } else if (kind === "mos") relPut([["mos", key, "الملف الشامل للمسجد"]]); }, "add232:listForm");
hookOn("actForm", (r, id, preset) => { const e = id && S.byId?.get(id); if (!e || S.form?.kind !== "act" || $("#sim-wrap-act")) return r;
  $(".drawer-b")?.insertAdjacentHTML("beforeend", `<div id="sim-wrap-act">${simBtn("act", id)}</div>`); setTimeout(() => S.form?.kind === "act" && S.form.id === id && relPut(relActs([e])), 0); return r; }, "add232:actForm");
if (typeof wqForm === "function") { hookOn("wqForm", (r, id) => { if (S.form?.kind === "wq" && !$(".drawer-b [data-sim]") && !$("#sim-box")) $(".drawer-b")?.insertAdjacentHTML("beforeend", simBtn("wq", id)); return r; }, "add232:wqForm"); }
hookOn("palAll", A0 => { const A = A0;
  A.push({ g:"الصفحات", t:"مركز المعرفة", s:"التعاميم والقرارات والأدلة والكتب", ic:"i-doc", run:() => go("kb"), txt:"مركز المعرفه الذاكره المؤسسيه تعاميم تعميم قرارات ادله دليل اجراءات بحث" });
  (S.comms || []).forEach(c => A.push({ g:"الملف الشامل", t:"الملف الشامل: جالية " + c.name, s:"", ic:"i-users", run:() => p3Open("comm", c.name), txt:"ملف شامل 360 جاليه " + c.name }));
  (S.coords || []).forEach((c, i) => { if (c.status !== "سابق") A.push({ g:"الملف الشامل", t:"الملف الشامل: " + c.name, s:[c.role, c.comm].filter(Boolean).join(" · "), ic:"i-users", run:() => p3Open("co", i), txt:"ملف شامل 360 منسق " + c.name + " " + (c.comm || "") }); });
  if (p3Fri()) p3KhPeople().forEach(p => A.push({ g:"الملف الشامل", t:"الملف الشامل: " + p.name, s:"خطيب جمعة", ic:"i-mic", run:() => p3Open("kh", p.id), txt:"ملف شامل 360 خطيب " + p.name }));
  (S.mosques || []).forEach(m => A.push({ g:"الملف الشامل", t:"الملف الشامل: مسجد " + m.name, s:[m.area, m.gov].filter(Boolean).join(" · "), ic:"i-dome", run:() => p3Open("mos", m.id), txt:"ملف شامل 360 مسجد " + m.name }));
  return A; }, "add232:_palAll232");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-p360],[data-p3pick],[data-p3tab],[data-p3fk],[data-p3more],[data-kbnew],[data-kbopen],[data-kbdec],[data-kbsave],[data-sim]"); if (!t) return; const D = t.dataset;
  ev.preventDefault(); ev.stopPropagation();
  if (D.p3pick !== undefined) { P3.kind = ""; P3.id = ""; return render(); }
  if (D.p360) return p3Open(D.p360, decodeURIComponent(D.p3id || ""));
  if (D.p3tab) { P3.tab = D.p3tab; return render(); }
  if (D.p3fk !== undefined) { P3.fk = D.p3fk; P3.more = 0; return render(); }
  if (D.p3more !== undefined) { P3.more += 100; return render(); }
  if (D.kbnew !== undefined) return kbForm(null);
  if (D.kbopen) return kbForm(D.kbopen);
  if (D.kbdec) { const r = KB.dec.find(x => x.id === D.kbdec); if (r) openDrawer(`قرار ${r.no || ""}`, `<h4>${esc(r.title || "")}</h4><p class="s">${fmt(p3D(r.issued_at))}${r.cancelled ? " · ملغى" : ""}</p><div class="kb-body">${esc(r.body || "")}</div>`, ""); return; }
  if (D.kbsave !== undefined) return kbSave(t);
  if (D.sim) { t.closest(".sim-wrap")?.insertAdjacentHTML("afterend", simBlock(D.sim, D.simid)); t.closest(".sim-wrap")?.remove(); } }, true);
document.addEventListener("input", ev => { if (ev.target.id === "kbq") { KB.q = ev.target.value; S.focus = "kbq"; clearTimeout(kbLoad.t); kbLoad.t = setTimeout(render, 180); } });
document.addEventListener("change", ev => { if (ev.target.id === "kbsrc") { KB.src = ev.target.value; render(); } });

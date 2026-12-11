/* ================= v322: «مساعد إنجاز» أذكى وصفحة أنظف (طلب المالك 12/12/2026) =================
   طبقة فوق add290 بلا حذف لأي شيء منه، وبالمبادئ نفسها: لا نموذج لغوي خارجي، القراءة بصلاحيات الموظف، كل نص يُعرض بـesc().
   الذكاء:
     1) البحث المباشر في السجلات: رقم نشاط، رقم تصريح، جالية، مسجد، محاضر ⇒ جدول من بيانات إنجاز مع الحالة والمصدر.
     2) الفلترة بالجالية أو المسجد على أي إجابة جدولية («التصاريح المتأخرة للجالية الهندية»).
     3) أسئلة المتابعة القصيرة تُبنى على السؤال السابق («وللفلبينية؟»، «والشهر الماضي؟»).
     4) تحمّل الأخطاء الإملائية (حرف واحد) في كلمات الأسئلة.
     5) اقتراح الخطوة التالية بعد كل إجابة، وأزرار تصفية سريعة بالجاليات الظاهرة في الجدول.
     نتائج البحث المباشر تحمل أسماء وسجلات، فلا يُذكر حتى عنوانها في سياق Copilot (noCp).
   الواجهة:
     6) ترحيب مرتب: لقطة حيّة (تعارضات، تجديد، تصاريح، نواقص) تُفتح بضغطة، ومقترحات الصفحة الحالية، وكل القدرات مجموعة في أقسام.
     7) رأس أنظف: سطر السياق تحت العنوان بدل الشريط، وتذييل الإجابة يجمع المصدر والنسخ والتصدير في سطر واحد.
     8) بعد كل إجابة طويلة يبدأ العرض من أول الإجابة لا من آخرها. */

/* ---------- 4) تحمّل الأخطاء الإملائية ---------- */
const IA_VOC = [...new Set(Object.values(IA_CS).flat().filter(w => !w.includes(" ") && w.length >= 4))], IA_VOCS = new Set(IA_VOC);
function iaLev(a, b){ if (a === b) return 0; if (Math.abs(a.length - b.length) > 1) return 2;
  let p = Array.from({ length:b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const c = [i]; let mn = i;
    for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (c[j] < mn) mn = c[j]; }
    if (mn > 1) return 2; p = c; }
  return p[b.length]; }
function iaFix(text){ let ch = false; const out = iaToks(text).map(t => { if (t.length < 5 || IA_VOCS.has(t) || /\d/.test(t)) return t;
    for (const w of IA_VOC) if (iaLev(t, w) === 1) { ch = true; return w; } return t; });
  return ch ? out.join(" ") : ""; }
const _iaConcepts322 = iaConcepts;
iaConcepts = function(text){ const h = _iaConcepts322(text), f = iaFix(text); if (!f) return h;
  const h2 = _iaConcepts322(f); for (const k in h2) h[k] = Math.max(h[k] || 0, h2[k]); return h; };

/* ---------- 1) التعرف على السجلات المذكورة في السؤال ---------- */
const iaKeyOf = s => iaToks(s).map(iaStem).join(" ");
function iaComms(){ const N = new Set(); try { (typeof commNames !== "undefined" ? commNames : []).forEach(x => x && N.add(x)); } catch (_) { /* غير محمّل */ }
  (S.E || []).forEach(e => e.comm && N.add(e.comm)); return [...N]; }
function iaEnt(q){ const n = " " + iaNorm(q) + " ", st = " " + iaKeyOf(q) + " ", o = {};
  /* الجالية: الاسم كاملًا أو جذعه («الهندية» و«هندية» و«وللهندية»)؛ إن ذُكرت جاليتان فالأخيرة في السؤال */
  const T = iaToks(q), alt = t => [t, t.replace(/^[وف]/, ""), t.replace(/^[وف]?لل/, "ال"), t.replace(/^[وف]?ل(?!ل)/, "ال"), t.replace(/^[وف]?ب(?=ال)/, "")].map(iaStem);
  let best = -1; for (const cm of iaComms()) { const k = iaKeyOf(cm); if (k.length < 3) continue;
    let at = -1; if (k.includes(" ")) { const i = n.lastIndexOf(" " + iaNorm(cm) + " "); if (i >= 0) at = n.slice(0, i).split(" ").length; }
    else T.forEach((t, i) => { if (alt(t).includes(k)) at = i; });
    if (at > best) { best = at; o.comm = cm; } }
  /* المسجد: «مسجد X» باسم مسجد معروف في الأنشطة */
  const mos = new Map(); (S.E || []).forEach(e => { const m = e.mos?.name; if (m && iaNorm(m).length >= 3) mos.set(iaNorm(m), m); });
  for (const [k, m] of [...mos].sort((a, b) => b[0].length - a[0].length)) if (n.includes(" " + k + " ") && /(مسجد|جامع|في)/.test(n)) { o.mos = m; break; }
  /* المحاضر: اسم من اسمين فأكثر كما هو مسجّل */
  const L = new Map(); (S.E || []).forEach(e => String(e.lect || "").split(/[\/،؛,]/).forEach(x => { x = x.trim().replace(/^(الشيخ|الشيخه|الدكتور|د\.|الاستاذ|الأستاذ)\s+/, ""); if (/\s/.test(x)) L.set(iaNorm(x), x); }));
  for (const [k, x] of [...L].sort((a, b) => b[0].length - a[0].length)) if (n.includes(" " + k + " ")) { o.lect = x; break; }
  const pm = String(q).match(/\b([A-Za-z]{1,3}-\d{3,5}-\d{1,4})\b/); if (pm) o.permit = pm[1].toUpperCase();
  const an = n.match(/(?:نشاط|النشاط|درس|الدرس)\s*(?:رقم\s*)?#?(\d{1,5})(?!\d)/) || n.match(/(?:^|\s)#(\d{1,5})(?!\d)/); if (an) o.act = +an[1];
  return o; }
const iaHasEnt = o => !!(o.comm || o.mos || o.lect || o.permit || o.act);

/* ---------- البحث المباشر ---------- */
function iaActCols(o){ return [["n","رقم"],["type","النوع"], ...(o.comm ? [] : [["comm","الجالية"]]), ...(o.mos ? [] : [["mos","المسجد"]]), ["time","الوقت"],["end","ينتهي"],["st","الحالة"]]; }
function iaLookup(q, o){ const c = iaConcepts(q), E = S.E || [], byId = S.byId || new Map();
  const src = [iaSrc("الأنشطة (acts)", "acts")];
  if (o.act) { const e = E.find(x => +x.n === o.act);
    if (!e) return iaA(`النشاط رقم ${o.act}`, { empty:"لا يوجد نشاط بهذا الرقم ضمن صلاحياتك.", src });
    const pm = (S.permits || []).filter(p => p.act_id === e.id && !p.revoked).sort((a, b) => String(b.until || "").localeCompare(String(a.until || "")))[0];
    const lines = [[e.type, e.comm && "الجالية " + e.comm, e.mosName, e.time].filter(Boolean).join("، ") + ".",
      e.lect ? "المحاضر: " + e.lect + "." : "", `من ${e.start ? fmt(e.start) : "—"} إلى ${e.end ? fmt(e.end) : "—"}.`,
      pm ? `التصريح ${pm.no || ""} ${pm.until && pm.until < iaToday() ? "منتهٍ في" : "ساري حتى"} ${pm.until ? fmt(pm.until) : "—"}.` : "لا تصريح صادر لهذا النشاط.",
      ...(e.issues || []).filter(i => /^ناقص/.test(i.t || "")).slice(0, 2).map(i => i.t + ".")].filter(Boolean);
    return iaA(`النشاط رقم ${e.n}`, { lines, table:{ cols:[["n","رقم"],["st","الحالة"],["end","ينتهي"]], rows:[iaActRow(e)] }, src:[...src, ...(pm ? [iaSrc("تصاريح الدروس (permits)", "permits")] : [])] }); }
  if (o.permit) { const p = (S.permits || []).find(x => String(x.no || "").toUpperCase() === o.permit), e = p && byId.get(p.act_id);
    if (!p) return iaA(`التصريح ${o.permit}`, { empty:"لا يوجد تصريح بهذا الرقم ضمن صلاحياتك.", src:[iaSrc("تصاريح الدروس (permits)", "permits")] });
    return iaA(`التصريح ${p.no}`, { lines:[p.revoked ? "التصريح ملغى." : p.until && p.until < iaToday() ? `منتهٍ منذ ${fmt(p.until)}.` : `ساري حتى ${p.until ? fmt(p.until) : "—"}.`,
      [p.data?.comm && "الجالية " + p.data.comm, p.data?.mosque && "مسجد " + p.data.mosque].filter(Boolean).join("، ")].filter(Boolean),
      table:e ? { cols:iaActCols({}), rows:[iaActRow(e)] } : null, src:[iaSrc("تصاريح الدروس (permits)", "permits"), ...src] }); }
  /* الخطباء للجالية أو المسجد */
  if (c.khatib && !c.act && (o.comm || o.mos)) { const K = S.khatibs?.values ? [...S.khatibs.values()] : [];
    const R = K.filter(k => (!o.comm || iaKeyOf(k.comm || "") === iaKeyOf(o.comm)) && (!o.mos || iaNorm(k.mosque || "").includes(iaNorm(o.mos))));
    return iaA("خطباء الجمعة · " + (o.comm ? "الجالية " + o.comm : "مسجد " + o.mos), { lines:[`${arCount(R.length, "مسجد")} بخطيب مسجّل.`],
      table:R.length ? { cols:[["mosque","المسجد"],["pri","الخطيب الأساسي"],["bak","الاحتياط"]], rows:R.map(k => ({ _go:"khatibs", mosque:k.mosque || "—", pri:k.pri || "—", bak:k.bak || "—" })) } : null,
      empty:R.length ? "" : "لا خطباء مسجلون لهذا الاختيار.", src:[iaSrc("خطباء الجاليات (khatibs)", "khatibs")] }); }
  const lab = [o.comm && "الجالية " + o.comm, o.mos && "مسجد " + o.mos, o.lect && o.lect].filter(Boolean).join(" · ");
  const A = E.filter(e => (!o.comm || iaKeyOf(e.comm || "") === iaKeyOf(o.comm)) && (!o.mos || e.mos?.name === o.mos) && (!o.lect || iaNorm(e.lect || "").includes(iaNorm(o.lect))));
  const all = /(كل|جميع|المنتهي|السابق|الماضي)/.test(iaNorm(q)), live = A.filter(e => IA_LIVE.includes(e.st)), R = (all ? A : live).slice().sort((a, b) => String(a.end || "").localeCompare(String(b.end || "")));
  if (c.permit) { const ids = new Set(A.map(e => e.id)), P = (S.permits || []).filter(p => ids.has(p.act_id) && !p.revoked), t0 = iaToday();
    return iaA("التصاريح · " + lab, { lines:[`${arCount(P.length, "تصريح")}، منها ${arCount(P.filter(p => p.until && p.until < t0).length, "تصريح", { adj:"منتهٍ" })}.`],
      table:P.length ? { cols:[["no","التصريح"],["n","النشاط"],["until","حتى"],["st","الحالة"]], rows:P.map(p => { const e = byId.get(p.act_id) || {}; return { _tok:"act:" + p.act_id, no:p.no || "—", n:e.n ?? "—", until:p.until ? fmt(p.until) : "—", st:p.until && p.until < t0 ? "منتهٍ" : "ساري" }; }) } : null,
      empty:P.length ? "" : "لا تصاريح لهذا الاختيار.", src:[iaSrc("تصاريح الدروس (permits)", "permits"), ...src] }); }
  return iaA("الأنشطة · " + lab, { lines:[all ? `${arCount(A.length, "نشاط")} مسجّل.` : `${arCount(live.length, "نشاط")} قائم أو قادم، من ${arCount(A.length, "نشاط")} مسجّل.`],
    table:R.length ? { cols:iaActCols(o), rows:R.map(iaActRow) } : null,
    empty:R.length ? "" : A.length ? "لا أنشطة قائمة الآن. اكتب «كل أنشطة…» لعرض المنتهية أيضًا." : "لا أنشطة مسجلة لهذا الاختيار ضمن صلاحياتك.", src }); }

/* ---------- 2) الفلترة على أي إجابة جدولية ---------- */
function iaFilter(a, o){ const T = a?.table; if (!T || !(o.comm || o.mos)) return a;
  const has = k => T.cols.some(c => c[0] === k), R0 = T.rows; let R = R0, lab = [];
  if (o.comm && has("comm")) { R = R.filter(r => iaKeyOf(r.comm || "") === iaKeyOf(o.comm)); lab.push("الجالية " + o.comm); }
  if (o.mos && has("mos")) { R = R.filter(r => iaNorm(r.mos || "").includes(iaNorm(o.mos))); lab.push("مسجد " + o.mos); }
  if (!lab.length) return a;
  return { ...a, title:a.title + " · " + lab.join(" · "), lines:[...(a.lines || []), `بعد التصفية: ${arCount(R.length, "نتيجة")} من ${R0.length}.`],
    table:R.length ? { ...T, rows:R } : null, empty:R.length ? a.empty : "لا نتائج لهذا الاختيار في هذه الإجابة." }; }

/* ---------- 3) المتابعة على السؤال السابق ---------- */
function iaPrev(){ for (let i = IA.msgs.length - 1; i >= 0; i--) { const m = IA.msgs[i]; if (m.role === "a" && m.ans?.route === "data" && m.ans.intent) return m; } return null; }
function iaIsFollow(q, o){ const n = iaNorm(q), k = iaToks(q).length;
  return k <= 5 && (/^(و|طيب|بس|فقط|حق|عن|ل)/.test(n) || k <= 2) && (!!(o.comm || o.mos) || iaMonths(q, iaToday()).length > 0); }

/* ---------- السؤال: الطبقة الجديدة حول المحرك القائم ---------- */
const IA_TIMEW = /(اليوم|باجر|بكره|غدا|الاسبوع|الشهر|امس)/;
const _iaAnswer322 = iaAnswer;
iaAnswer = async function(q){ const n = iaNorm(q);
  if (IA_BLOCKED.test(n)) return _iaAnswer322(q);
  const o = iaEnt(q), r = iaRoute(q, { today:iaToday() }), c = iaConcepts(q);
  if (r.route === "kb" && r.intent !== "kb") { const p = iaPrev();
    if (p && iaIsFollow(q, o)) { const b0 = p.ans.qx || p.q, base = o.comm ? b0.replace(/\s*(?:لل|ال|ل)?جالي[ةه]\s+\S+/g, "") : b0;
      const qx = (base + " " + q.replace(/^\s*(و|طيب|بس|فقط)\s*/, "")).replace(/\s+/g, " ").trim(), o2 = iaEnt(qx);
      if (p.ans.intent === "lookup" && iaHasEnt(o2)) return { ...iaLookup(qx, o2), intent:"lookup", noCp:true, qx, follow:p.ans.title };
      const a = await _iaAnswer322(qx); if (a?.route === "data") return { ...iaFilter({ ...a, intent:p.ans.intent }, o2), qx, follow:p.ans.title }; } }
  if (iaHasEnt(o) && (o.act || o.permit || (r.route === "kb" && !c.howto && !(IA_TIMEW.test(n) && !c.khatib && !c.permit)))) { const L = iaLookup(q, o); L.intent = "lookup"; L.noCp = true; return L; }
  const a = await _iaAnswer322(q); if (!a) return a;
  if (a.route === "data") { a.intent = a.intent || (r.route === "data" ? r.intent : ""); return iaFilter(a, o); }
  if (a.route === "help" && iaHasEnt(o)) { const L = iaLookup(q, o); L.intent = "lookup"; L.noCp = true; return L; }
  return a; };

/* ---------- 5) الخطوة التالية ---------- */
const IA_NEXT = {
  today:["المعاملات التي تحتاج رئيس القسم", "التصاريح المتأخرة"], renew:["التصاريح المتأخرة", "البيانات الناقصة"], permits_late:["الأنشطة التي تحتاج تجديدًا", "وين التعارضات؟"],
  conflicts:["البيانات الناقصة", "توزيع الأنشطة على الجاليات"], kh_rank:["نواقص كشف المكافآت", "ترتيب الخطباء بعدد الخطب الشهر الماضي"], dist:["وين التعارضات؟", "تقرير شهري"],
  month:["قارن هذا الشهر بالشهر الماضي", "توزيع الأنشطة على الجاليات"], compare:["تقرير شهري", "توزيع الأنشطة على الجاليات"], head_wait:["شنو المطلوب مني اليوم؟"],
  reward_gaps:["ترتيب الخطباء بعدد الخطب"], missing:["وين التعارضات؟", "التصاريح المتأخرة"], lookup:["وين التعارضات؟", "التصاريح المتأخرة"] };
function iaNextHTML(m){ const a = m.ans; if (!a || a.route !== "data") return ""; const L = [...(IA_NEXT[a.intent] || [])], Q = String(a.qx || m.q || "").replace(/[؟?]\s*$/, "");
  const T = a.table; if (T && T.cols.some(x => x[0] === "comm") && !/ · الجالية /.test(a.title)) {
    const cnt = new Map(); T.rows.forEach(r => { const k = r.comm; if (k && k !== "—" && k !== "بلا جالية") cnt.set(k, (cnt.get(k) || 0) + 1); });
    if (cnt.size > 1) [...cnt].sort((x, y) => y[1] - x[1]).slice(0, 3).reverse().forEach(([k]) => L.unshift(`${Q} للجالية ${k}`)); }
  if (!L.length) return "";
  return `<div class="ia-next"><span>تابع:</span>${[...new Set(L)].slice(0, 5).map(s => `<button type="button" class="ia-chip ia-chip-s" data-iasug="${esc(s)}">${esc(s.startsWith(Q + " للجالية ") ? "فقط " + s.slice(Q.length + 9) : s)}</button>`).join("")}</div>`; }

/* ---------- الواجهة ---------- */
const IA_IC = { copy:`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 15V6a2 2 0 0 1 2-2h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  dl:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pr:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>` };
const _iaMsgHTML322 = iaMsgHTML;
iaMsgHTML = function(m, i){ if (m.role !== "a" || !m.ans) return _iaMsgHTML322(m, i);
  let h = _iaMsgHTML322(m, i); const a = m.ans, T = a.table;
  /* عدد النتائج بجانب العنوان، وسطر «متابعة على» */
  h = h.replace(/<\/h4><\/header>/, `</h4>${T ? `<span class="ia-cnt">${esc(arCount(T.rows.length, "نتيجة"))}</span>` : ""}${a.follow ? `<span class="ia-fol">متابعة على: ${esc(a.follow)}</span>` : ""}</header>`);
  /* الأرقام والرموز والتواريخ لا تنكسر على سطرين (P-2611-001، 08/12/2026) */
  h = h.replace(/<td>([A-Za-z0-9][A-Za-z0-9\/.+-]{4,})<\/td>/g, '<td class="ia-nw">$1</td>');
  /* تذييل واحد: المصدر ثم أدوات صغيرة (نسخ، CSV، طباعة) بدل صف أزرار كبيرة */
  const tools = a.route === "data" || a.route === "kb" ? `<span class="ia-tools"><button type="button" class="ia-tb" data-iacopy="${i}" title="نسخ الإجابة" aria-label="نسخ الإجابة">${IA_IC.copy}</button>${T ? `<button type="button" class="ia-tb" data-iacsv="${i}" title="تنزيل CSV" aria-label="تنزيل CSV">${IA_IC.dl}</button><button type="button" class="ia-tb" data-iaprint="${i}" title="طباعة" aria-label="طباعة">${IA_IC.pr}</button>` : ""}</span>` : "";
  h = h.replace(/\n\s*<div class="ia-acts"><button type="button" class="btn btn-ghost" data-iacopy=[\s\S]*?<\/div>(?=\n\s*<\/article>)/, "");
  if (tools) h = /<footer class="ia-src">/.test(h) ? h.replace(/(<footer class="ia-src">[\s\S]*?)<\/footer>/, `$1${tools}</footer>`) : h.replace(/<\/article>$/, `<footer class="ia-src">${tools}</footer></article>`);
  const last = IA.msgs.length - 1 === i; if (last) h = h.replace(/<\/article>$/, iaNextHTML(m) + "</article>");
  return h; };

/* 6) الترحيب: لقطة حية + مقترحات الصفحة + كل القدرات */
function iaSnap(){ const t0 = iaToday(), E = S.E || [], byId = S.byId || new Map(), safe = f => { try { return f(); } catch (e) { logErr("ia:snap", e); return 0; } };
  return [
    { k:"تعارضات", n:safe(() => iaConflicts(E).length), q:"وين التعارضات؟", tone:"bad" },
    { k:"تجديد قريب", n:safe(() => iaRenew(E, t0, Math.max(iaWarn("act.renew"), 30)).length), q:"الأنشطة التي تحتاج تجديدًا", tone:"warn" },
    { k:"تصاريح منتهية", n:safe(() => (S.permits || []).filter(p => !p.revoked && p.until && p.until < t0 && IA_LIVE.includes(byId.get(p.act_id)?.st)).length), q:"التصاريح المتأخرة", tone:"warn" },
    { k:"بيانات ناقصة", n:safe(() => iaMissing(E).length), q:"البيانات الناقصة", tone:"warn" } ]; }
function iaGroups(){ const cm = iaComms()[0], G = [
  { t:"يومك", ic:"i-home", q:["شنو المطلوب مني اليوم؟", "المعاملات التي تحتاج رئيس القسم"] },
  { t:"الأنشطة والتصاريح", ic:"i-cal", q:["وين التعارضات؟", "التصاريح المتأخرة", "الأنشطة التي تحتاج تجديدًا", "البيانات الناقصة"] },
  { t:"التقارير والإحصاء", ic:"i-chart", q:["تقرير شهري", "قارن هذا الشهر بالشهر الماضي", "توزيع الأنشطة على الجاليات"] },
  { t:"الخطباء والمكافآت", ic:"i-people", q:["ترتيب الخطباء بعدد الخطب", "نواقص كشف المكافآت"] },
  { t:"ابحث مباشرة", ic:"i-search", q:[cm ? "أنشطة الجالية " + cm : "", cm ? "تصاريح الجالية " + cm : "", "النشاط رقم 1"].filter(Boolean) } ];
  if (IA.wqx) G.push({ t:"مراسلات وثيقة", ic:"i-doc", q:["شنو وصل من وثيقة اليوم؟", "الكتب اللي ما انرد عليها", "الموافقات اللي تنتهي قريب"] });
  G.push({ t:"الإجراءات والصياغة", ic:"i-note", q:["كيف أصدر تصريح درس؟", "صغ خطاب شكر لمنسق الجالية", "ذكرني باجر أراجع الموافقات"] });
  return G; }
const _iaWelcome322 = iaWelcome;
iaWelcome = function(c){ let snap; try { snap = iaSnap(); } catch (e) { logErr("ia:welcome", e); return _iaWelcome322(c); }
  const nm = String(S.me?.name || "").trim().split(/\s+/)[0], hr = +new Date().toLocaleString("en-US", { hour:"numeric", hour12:false, timeZone:"Asia/Kuwait" }), hi = hr < 12 ? "صباح الخير" : "مساء الخير";
  const sug = iaSuggest(c).filter(s => !/^صغ خطاب شكر/.test(s)).slice(0, 4);
  return `<div class="ia-hello2"><div class="ia-hi">${IA_LOGO}<div><h3>${esc(hi + (nm ? "، " + nm : ""))}</h3><p>أجيب من بيانات إنجاز بصلاحياتك، وأبحث بالجالية والمسجد ورقم النشاط أو التصريح.</p></div></div>
    <div class="ia-snap" role="list">${snap.map(x => `<button type="button" role="listitem" class="ia-st${x.n ? " ia-st-" + esc(x.tone) : ""}" data-iasug="${esc(x.q)}"><b>${x.n}</b><span>${esc(x.k)}</span></button>`).join("")}</div>
    ${sug.length ? `<section class="ia-sec"><h4>مقترحة لصفحة «${esc(c.title || "الرئيسية")}»</h4><div class="ia-sugs">${sug.map(s => `<button type="button" class="ia-chip" data-iasug="${esc(s)}">${esc(s)}</button>`).join("")}</div></section>` : ""}
    <details class="ia-all"><summary>كل ما أستطيع مساعدتك فيه</summary><div class="ia-gw">${iaGroups().map(g => `<section class="ia-grp"><h5><svg aria-hidden="true"><use href="#${esc(g.ic)}"/></svg>${esc(g.t)}</h5><ul>${g.q.map(s => `<li><button type="button" data-iasug="${esc(s)}">${esc(s)}</button></li>`).join("")}</ul></section>`).join("")}</div></details></div>`; };

/* 7) الرسم: رأس بعنوان وسطر سياق، ومربع كتابة بتلميح قصير */
const _iaPaint322 = iaPaint;
iaPaint = function(){ _iaPaint322(); const box = $("#ia-in"); if (!box) return;
  const h = box.querySelector(".ia-h"), cx = box.querySelector(".ia-ctx"), t = box.querySelector("#ia-ttl");
  if (h && cx && t && !h.querySelector(".ia-ht")) { const w = document.createElement("div"); w.className = "ia-ht"; t.replaceWith(w); w.append(t, cx); cx.insertAdjacentHTML("afterbegin", `<span class="ia-cxl">تسأل من:</span>`); }
  const q = $("#ia-q"); if (q) q.placeholder = "اسأل أي شيء عن إنجاز…";
  const f = box.querySelector(".ia-form"); if (f && !iaMobile() && !f.querySelector(".ia-kh")) f.insertAdjacentHTML("beforeend", `<p class="ia-kh">Enter للإرسال · Shift+Enter لسطر جديد · Ctrl+J لفتح المساعد وإغلاقه</p>`);
  /* 8) الإجابة الطويلة تُعرض من أولها */
  const b = $("#ia-body"); if (!b || IA.side || !IA.msgs.length) return; const us = b.querySelectorAll(".ia-u"), lu = us[us.length - 1], la = b.lastElementChild;
  if (lu && la && la !== lu && la.offsetHeight > b.clientHeight * 0.55) b.scrollTop = Math.max(0, lu.offsetTop - b.offsetTop - 8); };
const _iaCtxPaint322 = iaCtxPaint;
iaCtxPaint = function(){ _iaCtxPaint322(); const el = $(".ia-ctx"); if (el && !el.querySelector(".ia-cxl")) el.insertAdjacentHTML("afterbegin", `<span class="ia-cxl">تسأل من:</span>`); };

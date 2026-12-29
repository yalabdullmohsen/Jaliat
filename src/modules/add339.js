/* ================= v350 (طلب يوسف 14/12/2026): إنجاز أبسط وأرتب =================
   1) القائمة الجانبية: مجموعة «الأكثر استخدامًا» في الأعلى (المهام، الطلبات، بوابة المنسقين، التصاريح، الأنشطة، وثيقة، الموافقات، خطب الجمعة)،
      والصفحات الثانوية تُخفى من القائمة (لا تُحذف؛ تبقى بالبحث والرابط المباشر، وتعود بحذف اسمها من NAV339_OFF).
   2) كتاب الطلب بصيغة كتبنا المرسلة لإدارة الإسناد: يبدأ «بالإشارة إلى الموضوع أعلاه»، ثم جدول (م، اسم الشيخ، البرنامج، المسجد، المنطقة،
      المحافظة، اليوم، الوقت)، ويُختم «وتفضلوا بقبول فائق الاحترام والتقدير،،،». وكتاب حجز القاعة بصيغة كتب الحجز.
      زرّا «نسخ نص الكتاب» و«نسخ العنوان» في أعلى الطلب مباشرة: يُنسخ بتنسيقه (جدول) فيُلصق في وثيقة.
   3) «طباعة الطلب»: ورقة A4 رسمية بخط عربي سليم (لا تباعد حروف ولا انعكاس).
   (الاستلام صار في «مسار الطلب» أعلى كل طلب، add340.) */

/* ---- 1) القائمة الجانبية ---- */
const NAV339_TOP = ["home", "datacenter", "tasks", "inbox", "accounts", "portal", "watheqa", "docs", "permits", "acts", "khatibs"];
const NAV339_OFF = ["notes", "mine", "changes", "rbuild", "odsave", "lmap", "questions", "coordeval", "staffday", "freq"];
function nav339(){
  const nav = $("#nav"); if (!nav) return;
  NAV339_OFF.forEach(k => nav.querySelectorAll(`[data-nav="${k}"]`).forEach(b => b.classList.add("nv339-off")));
  let g = nav.querySelector(".ng339");
  if (g) g.classList.remove("n230-off");
  if (!g) {
    g = document.createElement("div"); g.className = "ng ng339";
    g.innerHTML = `<div class="sep ng339-h"><span>الأكثر استخدامًا</span></div><div class="ng-b ng339-b"></div>`;
    const q = nav.querySelector(".nav-q"); if (q) q.after(g); else nav.prepend(g);
  }
  g.classList.remove("n230-off");
  const box = g.querySelector(".ng339-b");
  NAV339_TOP.forEach(k => { const b = nav.querySelector(`[data-nav="${k}"]:not(.ng339-b *)`); if (b && !box.querySelector(`[data-nav="${k}"]`)) { b.hidden = false; b.style.order = ""; box.appendChild(b); } });
  /* الترتيب ثابت كما في NAV339_TOP */
  const want = NAV339_TOP.map(k => box.querySelector(`[data-nav="${k}"]`)).filter(Boolean), have = [...box.querySelectorAll(":scope > [data-nav]")].filter(b => want.includes(b));
  if (want.some((b, i) => have[i] !== b)) want.forEach(b => box.appendChild(b));
  /* المجموعات التي فرغت بعد النقل تُخفى */
  nav.querySelectorAll(".ng:not(.ng339)").forEach(x => { const body = x.querySelector(".ng-b"); if (body) x.classList.toggle("ng339-empty", ![...body.querySelectorAll("[data-nav]")].some(navShown)); });
}
hookOn("afterRender:chain", function(){ try { nav339(); } catch (e) { logErr("add339:nav", e); } }, "add339:nav");

/* ---- 2) كتاب الطلب بصيغة كتب الإسناد ---- */
const LT339 = { kind:"جديد" };
const ISNAD_TO = "السيد الفاضل مدير إدارة الإسناد المحترم";
const lt339Comm = c => commBase(String(c || "").replace(/^الجالية\s*/, ""));
/* v386 (طلب يوسف 16/12/2026): صيغة واحدة لكل كتاب يُنسخ، كالكتاب المرسل في وثيقة: يبدأ «السلام عليكم ورحمة الله وبركاته»، ثم المتن، ثم الجدول
   (رأس وعمود الرقم أخضر غامق، واسم الشيخ عريض، وصفوف أبيض ثم أخضر باهت)، ثم الخاتمة عريضة في الوسط. أنماط inline لأن محرر وثيقة يحتفظ بها، بلا اسم خط. */
/* خط الكتب «نور» (طلب يوسف 24/12/2026): هو خط محرر وثيقة الافتراضي، فلا يُكتب أي font-family في النص المنسوخ، وإلا استبدله المحرر بخط آخر */
const LT339_F = "direction:rtl";
const LT339_G = LT339_F + ";background:#1d4d3a;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #0f2a1f;";
const lt339St = { th:LT339_G + "padding:9px 4px", no:LT339_G + "padding:7px 4px", td:LT339_F + ";background:#ffffff;color:#0f2a1f;padding:7px 4px;text-align:center;border:1px solid #0f2a1f", tz:LT339_F + ";background:#dfe9e3;color:#0f2a1f;padding:7px 4px;text-align:center;border:1px solid #0f2a1f" };
/* bold: رقم العمود العريض (اسم الشيخ)، وعمود «م» أخضر دائمًا */
function lt339Table(head, rows, bold = 1){
  return `<table dir="rtl" style="width:100%;border-collapse:collapse;border:1px solid #0f2a1f"><thead><tr>${head.map(h => `<th style="${lt339St.th}">${esc(h)}</th>`).join("")}</tr></thead><tbody>${
    rows.map((r, i) => `<tr>${r.map((c, k) => `<td style="${esc((k === 0 ? lt339St.no : i % 2 ? lt339St.tz : lt339St.td) + (k === bold ? ";font-weight:bold" : ""))}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`; }
const LT339_HI = `<p dir="rtl" style="${LT339_F};text-align:right">السلام عليكم ورحمة الله وبركاته،،،</p><p dir="rtl"><br></p>`;
const LT339_WRAP = b => `<div dir="rtl" style="${LT339_F};text-align:right">${LT339_HI}${b}</div>`;
const LT339_END = `<p dir="rtl" style="${LT339_F};text-align:center"><strong>وتفضلوا بقبول فائق الاحترام والتقدير،،،</strong></p>`;
/* الحضور: ما كتبه المنسق إن اتفقت الأنشطة عليه، وإلا العبارة المعتمدة في كتب القسم */
function lt339People(acts){ const P = [...new Set(acts.map(a => String(a.people || "").trim()).filter(Boolean))], p = P.length === 1 ? P[0] : "من 20 إلى 50"; return /^\d+\s*(إلى|-)\s*\d+$/.test(p) ? "من " + p.replace("-", "إلى") : p; }
const lt339Mos = n => String(n || "").replace(/^مسجد\s+/, "") || "—";
const lt339Types = acts => [...new Set((acts || []).map(a => a.type).filter(Boolean))].join(" و") || "الأنشطة الدينية";
/* ---- ملاحظات المنسق داخل الكتاب (طلب يوسف 24/12/2026) ----
   تُقرأ: التكرار الشهري («الخميس الثاني من كل شهر»)، وتاريخ البدء والنهاية، والمحاضر البديل والاحتياط. لا يُفسَّر الغامض: أسبوعان مختلفان أو يوم لا يطابق النشاط يبقى كما هو ويُنبَّه الموظف. */
const NT_ORD = { "اول":"n1", "الاول":"n1", "الاولي":"n1", "ثاني":"n2", "الثاني":"n2", "الثانيه":"n2", "ثالث":"n3", "الثالث":"n3", "الثالثه":"n3", "رابع":"n4", "الرابع":"n4", "الرابعه":"n4", "اخر":"last", "الاخير":"last", "الاخيره":"last" };
const NT_DAY = { "احد":0, "الاحد":0, "اثنين":1, "الاثنين":1, "الاثنان":1, "ثلاثاء":2, "الثلاثاء":2, "اربعاء":3, "الاربعاء":3, "خميس":4, "الخميس":4, "جمعه":5, "الجمعه":5, "سبت":6, "السبت":6 };
function ntRead(raw){ const t = norm(digits(String(raw || "")).replace(/[\u064B-\u0652\u0670]/g, "")), W = t.split(/[^\u0621-\u064A]+/).filter(Boolean).map(w => /^و/.test(w) && (NT_ORD[w.slice(1)] || w.slice(1) in NT_DAY) ? w.slice(1) : w), reps = new Set(), days = new Set();
  const monthly = /شهري|كل شهر|من الشهر/.test(t);
  if (monthly) W.forEach((w, i) => { const o = NT_ORD[w]; if (!o) return; const near = [W[i - 1], W[i + 1], W[i + 2]].map((x, n) => n === 2 && W[i + 1] !== "يوم" ? undefined : x), d = near.map(x => NT_DAY[x]).find(x => x !== undefined); if (d !== undefined) days.add(d); if (d !== undefined || near.some(x => NT_ORD[x] || /^(?:ال)?اسبوع$/.test(x || ""))) reps.add(o); });
  const date = re => { const m = re.exec(t); if (!m) return ""; const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`, x = new Date(iso + "T12:00:00"); return !isNaN(x) && x.getDate() === +m[1] ? iso : ""; };
  const names = re => String(raw || "").split("\n").flatMap(l => { const m = re.exec(l.trim()); return m ? m[1].split(/[،,؛]/) : []; }).map(x => x.trim().replace(/\.$/, "")).filter(x => x.length > 4 && x.length < 60);
  return { monthly, rep:reps.size === 1 ? [...reps][0] : "", many:reps.size > 1, day:days.size === 1 ? [...days][0] : null,
    start:date(/(?:ابتداء|اعتبارا|بدءا|بدايه|يبدا|تبدا)[^\d]{0,25}(\d{1,2})[\/-](\d{1,2})[\/-](20\d\d)/), end:date(/(?:حتي|لغايه|وينتهي|وتنتهي)[^\d]{0,20}(\d{1,2})[\/-](\d{1,2})[\/-](20\d\d)/),
    alt:names(/^(?:ال)?(?:محاضر|مدرس|شيخ|خطيب)\s+البديل\s*[:：]\s*(.+)$/), spare:names(/^(?:(?:ال)?(?:محاضرون|محاضرين|محاضر|مدرسون|مدرسين|شيوخ)\s+)?(?:ال)?احتياطي?(?:ون|ين)?\s*[:：]\s*(.+)$/) }; }
/* أنشطة الطلب ومعها ما قالته الملاحظات. الملاحظة عامة على الطلب: مع أكثر من نشاط تُطبَّق على ما يطابق يومها وحده */
function ntActs(r, acts){ const n = ntRead(r?.data?.notes), one = (acts || []).length === 1; if (!["جديد", "تجديد", "نشاط غير مسجل"].includes(r?.data?.kind || "جديد")) return acts || [];
  return (acts || []).map(a => { const D = a.days || [], hit = n.day === null ? one : D.length ? D.length === 1 && D[0] === n.day : one;
    return { ...a, ...(n.rep && hit && !a.rep && !a.daily ? { rep:n.rep, days:D.length ? D : [n.day].filter(x => x !== null) } : {}), ...(one && n.alt.length ? { alt:n.alt } : {}), ...(one && n.spare.length ? { spare:n.spare } : {}) }; }); }
/* «ثاني خميس من كل شهر» لا «الخميس» وحده */
const actWhen = a => a.daily ? "يوميًا" : PORD[a.rep] && (a.days || []).length === 1 ? `${PORD[a.rep]} ${DAYS[a.days[0]].replace(/^ال/, "")} من كل شهر` : (a.days || []).map(d => DAYS[d]).filter(Boolean).join("، ");
const actNoun = a => /^محاضرة/.test(a.type || "") ? ["محاضرة واحدة", "المحاضرة"] : /^درس/.test(a.type || "") ? ["درس واحد", "الدرس"] : ["مرة واحدة", "النشاط"];
/* ما كُتب في الكتاب من الملاحظات، وما بقي منها للموظف */
function ntNote(r){ const raw = String(r?.data?.notes || "").trim(); if (!raw) return ""; const n = ntRead(raw), A = ntActs(r, r.data.acts), out = [A.find(a => a.rep) && actWhen(A.find(a => a.rep)), n.start && `البدء ${fmt(n.start)}`, A.length === 1 && n.alt.length + n.spare.length && arCount(n.alt.length + n.spare.length, "محاضر", { tail:"بديل واحتياط" })].filter(Boolean);
  if (n.monthly && !A.some(a => a.rep)) return "نُسخ الكتاب. كتب المنسق أن النشاط شهري ولم يتضح موعده، راجع الملاحظات وعدّل اليوم";
  return out.length ? `نُسخ الكتاب، وفيه من الملاحظات: ${out.join("، ")}` : "نُسخ الكتاب. للمنسق ملاحظات لم تُكتب فيه، راجعها"; }
/* «للجالية الأفغانية» و«لمركز العلم»: الجهة لا تُسمى جالية */
const ltOrg = c => /^(?:ال)?(?:مركز|لجنة|جمعية|مجموعة|فريق|مبرة)(?:\s|$)|^[A-Za-z]/.test(c);
const ltFor = c => !ltOrg(c) ? `للجالية ${c}` : /^[A-Za-z]/.test(c) ? `لـ ${c}` : c.startsWith("ال") ? `لل${c.slice(2)}` : `ل${c}`;
/* اسم المسجد وحده: المنطقة والمحافظة لهما عموداهما */
const ltMosOnly = a => [a.gov && `محافظة ${a.gov}`, a.area].filter(Boolean).reduce((s, x) => s.endsWith("، " + x) ? s.slice(0, -x.length - 2) : s, String(a.mosRaw || "").trim());
/* عنوان المحاضرة كما كتبه المنسق (طلب يوسف 29/12/2026). العنوان العام («محاضرة دينية») ليس عنوانًا */
const LT_GEN = /^(?:ال)?(?:محاضر(?:ه|ات)|درس|دروس)(?: (?:ال)?(?:دينيه?|عامه?|اسبوعيه?|شهريه?|دا[ئيء]مه?|واحده?))*$|^(?:طلب )?(?:ال)?(?:تجديد|اقامه|موافقه)(?: علي)?(?: اقامه)? (?:ال)?(?:محاضر|درس|دروس|نشاط|انشطه)|^طلب (?:ال)?(?:محاضر|درس|دروس|نشاط|انشطه)/;
const ltTitle = a => { const t = String(a.title || "").replace(/\s+/g, " ").replace(/[«»"“”]/g, "").trim(), k = norm(t); return /^محاضر/.test(a.type || "") && k && k !== norm(a.type) && !LT_GEN.test(k) ? t : ""; };
function ltTitles(acts){ const T = [...new Set(acts.map(ltTitle).filter(Boolean))]; return !T.length ? "" : T.length === 1 && acts.every(ltTitle) ? ` بعنوان «${T[0]}»` : `، ومنها ${T.length === 1 ? "محاضرة" : "محاضرات"} بعنوان ${T.map(t => `«${t}»`).join(" و")}،`; }
function letterHTML(L, gov, acts){
  acts = acts || []; const comm = lt339Comm(L.comm), renew = !!L.renewOf || LT339.kind === "تجديد";
  let dur = "وذلك لمدة 6 أشهر"; if (L.start) { const max = addDays(addMonths(L.start, 6), -1), end = L.end && L.end <= max ? L.end : max; dur = L.start === end ? `وذلك يوم ${DAYS[dOf(L.start).getDay()]} الموافق ${fmt(L.start)} م` : `وذلك من ${fmt(L.start)} م إلى ${fmt(end)} م`; }
  const old = L.renewOf ? `، تجديداً للموافقة رقم ${L.renewOf}${L.renewEnd ? ` المنتهية في ${fmt(L.renewEnd)} م` : ""}` : "";
  const rows = acts.map((a, i) => { const m = mosBy[a.mosque];
    return [String(i + 1), a.lect || "—", a.type || "", lt339Mos(m?.name || ltMosOnly(a) || a.mosName || a.mosque), m?.area || a.area || "", a.gov || m?.gov || gov || "", actWhen(a), a.time || ""]; });
  const R = [...new Set(acts.map(a => a.rep && PORD[a.rep] ? actWhen(a) : ""))], per = R.length === 1 && R[0] ? `، بواقع ${actNoun(acts[0])[0]} في ${R[0]}` : "";
  const x = acts.length === 1 ? acts[0] : {}, sub = [...(x.alt || []).map(n => n + " (بديل)"), ...(x.spare || []).map(n => n + " (احتياط)")];
  return LT339_WRAP(`<p dir="rtl" style="${LT339_F};text-align:right">${esc(`بالإشارة إلى الموضوع أعلاه، يرجى التكرم بالموافقة على ${renew ? "تجديد إقامة" : "إقامة"} ${lt339Types(acts)}${ltTitles(acts)} ${ltFor(comm)} في مساجد محافظة ${gov}${per}، ${dur}${old}، تحت إشراف مراقبة الجاليات والتعريف بالإسلام، وفقاً للجدول الآتي، علماً بأن عدد الحضور التقريبي ${lt339People(acts)} شخصاً:`)}</p>`
    + lt339Table(["م", "اسم الشيخ", "البرنامج", "المسجد", "المنطقة", "المحافظة", "اليوم", "الوقت"], rows)
    + (sub.length ? `<p dir="rtl" style="${LT339_F};text-align:right">${esc(`كما نأمل أن تشمل الموافقة المحاضرين الآتية أسماؤهم، ليلقي أحدهم ${actNoun(x)[1]} عند تعذر حضور المحاضر الأساسي: ${sub.join("، ")}.`)}</p>` : "") + LT339_END);
}
function lt339Subj(L, gov, acts){ return `${L.renewOf || LT339.kind === "تجديد" ? "طلب تجديد الموافقة على إقامة" : "طلب الموافقة على إقامة"} ${lt339Types(acts)}، ${ltOrg(lt339Comm(L.comm)) ? "" : "الجالية "}${lt339Comm(L.comm)}، محافظة ${gov}${L.renewOf ? ` (تجديد ${L.renewOf})` : ""}`; }
/* بيانات الكتاب من الطلب المحفوظ نفسه (بلا نموذج مفتوح). التجديد: المدة الجديدة من الموافقة السابقة، وأنشطتها إن لم يكتبها المنسق */
function lt339Data(r){ const d = r.data || {}, L = { comm:d.comm || "", coord:d.coord || "", org:d.org || "", start:d.start || "", end:d.end || "", acts:(d.acts || []).map(a => ({ ...a, comm:d.comm })) }; return lt339Renew(r, L); }
function lt339Renew(r, L0){ const n = L0 && r ? ntRead(r.data?.notes) : null, D = r?.data?.kind === "جديد" && L0 ? [...new Set(L0.acts.map(a => `${a.start || ""}|${a.end || ""}`))] : [], [s1, e1] = D.length === 1 ? D[0].split("|") : ["", ""],   /* تاريخ كتبه المنسق للمحاضرة أو الدورة واتفقت عليه أنشطة الطلب */
    L = n ? { ...L0, acts:ntActs(r, L0.acts), start:L0.start || n.start || s1, end:L0.end || (n.end > n.start ? n.end : "") || (L0.start || n.start ? "" : e1) } : L0; if (r?.data?.kind !== "تجديد" || !r.data.renew_of) return L; const x = rnDates(r.data.renew_of); if (!x) return L;
  const acts = L.acts.length ? L.acts : S.E.filter(e => e.doc === r.data.renew_of && !["ملغى", "مكتمل"].includes(e.status)).map(e => ({ ...e, mosRaw:e.mosName || "" }));
  return { ...L, start:L.start || x.start, end:L.end || x.end, acts, renewOf:r.data.renew_of, renewEnd:x.d.end || "" }; }
function lt339Groups(r, L0){ const L = L0 || lt339Renew(r, letterData("req")); if (!L || !L.acts.length) return [];
  const by = {}; L.acts.forEach(a => { const g = a.gov || mosBy[a.mosque]?.gov || "غير محددة"; (by[g] = by[g] || []).push(a); });
  return Object.entries(by).map(([g, A]) => ({ g, to:ISNAD_TO, subj:lt339Subj(L, g, A), html:letterHTML(L, g, A) })); }
/* مسودة كتاب وثيقة (الشاشة القائمة): المرسل إليه والموضوع بصيغة الإسناد */
function letterOpen(src){ const r = src === "req" ? S.reqs.find(x => x.id === S.form?.id) : null; LT339.kind = String(src).startsWith("renew:") ? "تجديد" : r?.data?.kind || "جديد";
  const out = letterOpen36(src); const L = src === "req" ? lt339Renew(r, letterData(src)) : letterData(src);
  if (S.letters && L) S.letters.forEach((x, i) => { const A = L.acts.filter(a => (a.gov || mosBy[a.mosque]?.gov || "غير محددة") === x.g); x.to = ISNAD_TO; x.subj = lt339Subj(L, x.g, A); x.html = letterHTML(L, x.g, A);
    const el = document.querySelectorAll(".drawer-b .lt")[i]; if (el) { const h = el.querySelector(".lt-h b"); if (h) h.textContent = x.to; const s = el.querySelector(".lt-m span"); if (s) s.innerHTML = `<b>الموضوع:</b> ${esc(x.subj)}`; const bx = el.querySelector(".lt-b"); if (bx) bx.innerHTML = x.html; } });
  return out; }
/* كتاب حجز القاعة */
function lt339Hall(r){ const h = r.data?.hall || {}, comm = lt339Comm(r.data?.comm), day = h.day ? DAYS[new Date(h.day + "T12:00:00").getDay()] : "";
  const what = `${h.title || h.type || "نشاط ديني"}${h.type && h.title && h.type !== h.title ? ` (${h.type})` : ""}`;
  const html = LT339_WRAP(`<p dir="rtl" style="${LT339_F};text-align:right">${esc(`بالإشارة إلى الموضوع أعلاه، يرجى التكرم بالموافقة والإيعاز لمن يلزم نحو حجز ${h.name || "القاعة"}، وذلك لإقامة ${what} ${ltFor(comm)}، تحت إشراف مراقبة الجاليات والتعريف بالإسلام، وفقاً للجدول الآتي${h.people ? `، علماً بأن عدد الحضور التقريبي ${h.people} شخصاً` : ""}:`)}</p>`
    + lt339Table(["م", "المكان", "البرنامج", "التاريخ", "اليوم", "الوقت", "عدد الحضور"], [["1", h.name || "القاعة", h.type || h.title || "", h.day ? fmt(h.day) : "", day, h.from ? `من ${t12(h.from)} إلى ${t12(h.to)}` : "", String(h.people || "")]]) + LT339_END);
  return [{ g:"", to:"", subj:`طلب حجز ${h.name || "قاعة"} ${ltFor(comm)}`, html }]; }
function lt339For(r, L){ const k = r?.data?.kind || "جديد"; if (k === "حجز قاعة") return lt339Hall(r);
  if (!["جديد", "تجديد", "نشاط غير مسجل"].includes(k)) return []; LT339.kind = k; return lt339Groups(r, L); }
async function lt339Copy(html, text, r){ const ok = await copyRich(html, text); toast(ok ? ntNote(r) || "نُسخ نص الكتاب بتنسيقه، الصقه في وثيقة" : "تعذّر النسخ"); }
const lt339Plain = html => { const t = document.createElement("div"); t.style.cssText = "position:fixed;left:-10000px;top:0;width:800px"; t.innerHTML = html; document.body.appendChild(t); const x = t.innerText; t.remove(); return x; };

/* ---- 3) طباعة الطلب ---- */
function rq339Print(r){ const d = r.data || {}, k = d.kind || "جديد", h = d.hall || {};
  const row = (a, b) => b ? `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>` : "";
  const acts = (S.form?.id === r.id ? S.rqActs : d.acts) || [];
  const at = acts.length ? `<h2>الأنشطة المطلوبة</h2><table class="t"><thead><tr><th>م</th><th>النوع</th><th>العنوان</th><th>المسجد</th><th>المحافظة</th><th>اليوم</th><th>الوقت</th><th>المحاضر</th><th>الحضور</th></tr></thead><tbody>${
    acts.map((a, i) => { const m = mosBy[a.mosque]; return `<tr><td>${i + 1}</td><td>${esc(a.type || "")}</td><td>${esc(a.title || "")}</td><td>${esc(m?.name || a.mosRaw || a.mosque || "")}</td><td>${esc(a.gov || m?.gov || "")}</td><td>${esc(a.daily ? "يوميًا" : (a.days || []).map(x => DAYS[x]).join("، "))}</td><td>${esc(a.time || "")}</td><td>${esc(a.lect || "")}</td><td>${esc(a.people || "")}</td></tr>`; }).join("")}</tbody></table>` : "";
  const hall = k === "حجز قاعة" ? `<h2>تفاصيل الحجز</h2><table class="kv">${row("القاعة", h.name)}${row("النشاط", [h.title, h.type].filter(Boolean).join("، "))}${row("التاريخ", h.day ? fmt(h.day) : "")}${row("الوقت", h.from ? `من ${t12(h.from)} إلى ${t12(h.to)}` : "")}${row("الحضور المتوقع", String(h.people || ""))}</table>` : "";
  const logo = new URL("brand/kw-logo.png", location.href).href;
  const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة للطباعة");
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>طلب منسق ${esc(String(r.no || ""))}</title><${"st" + "yle"}>
    @page{size:A4;margin:14mm}*{box-sizing:border-box;letter-spacing:0!important;word-spacing:normal}
    body{font-family:"Simplified Arabic","Traditional Arabic","IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;color:#111;font-size:13pt;line-height:1.8;direction:rtl;unicode-bidi:isolate;margin:0}
    .hd{display:flex;align-items:center;gap:14px;border-bottom:2px solid #1d4d3a;padding-bottom:10px;margin-bottom:14px}.hd img{width:64px;height:64px;object-fit:contain}
    .hd div{display:flex;flex-direction:column;line-height:1.5}.hd b{font-size:14pt}.hd span{font-size:11pt;color:#333}
    h1{font-size:17pt;margin:6px 0 12px;text-align:center}h2{font-size:13.5pt;margin:16px 0 6px;color:#1d4d3a}
    table{border-collapse:collapse;width:100%}.kv th{width:28%;background:#f1f6f3;text-align:start;font-weight:700}.kv th,.kv td{border:1px solid #9bb5a8;padding:6px 9px}
    .t{font-size:11pt}.t th{background:#1d4d3a;color:#fff;border:1px solid #1d4d3a;padding:5px}.t td{border:1px solid #9bb5a8;padding:5px;text-align:center}
    .ft{margin-top:22px;font-size:10pt;color:#555;text-align:center}</${"st" + "yle"}></head><body>
    <div class="hd"><img src="${esc(logo)}" alt=""><div><b>وزارة الشؤون الإسلامية</b><span>إدارة العلاقات الخارجية</span><span>${esc(secName())}</span></div></div>
    <h1>طلب منسق${r.no ? ` رقم ط-${esc(String(r.no))}` : ""}</h1>
    <table class="kv">${row("نوع الطلب", k)}${row("الجالية", lt339Comm(d.comm))}${row("المنسق", d.coord)}${row("الهاتف", d.phone)}${row("الجهة المنظمة", d.org)}${row("وقت الطلب", rqAt(r))}${row("الحالة", r.status)}${row("الموضوع", d.subj)}</table>
    ${hall}${at}${d.notes ? `<h2>ملاحظات</h2><p>${esc(d.notes)}</p>` : ""}${d.reply ? `<h2>رد القسم</h2><p>${esc(d.reply)}</p>` : ""}
    <p class="ft">طُبع من نظام إنجاز في ${esc(fmt(TODAY))}</p>
</body></html>`);
  w.document.close(); w.onload = () => setTimeout(() => w.print(), 250); if (w.document.readyState === "complete") setTimeout(() => w.print(), 400); }

/* ---- أزرار أعلى الطلب ---- */
const rqCopyBar = r => { const c = ["جديد", "تجديد", "نشاط غير مسجل", "حجز قاعة"].includes(rqKind(r)) ? `<button type="button" class="btn btn-primary" data-lt339="copy">${icon("i-doc")} نسخ نص الكتاب</button><button type="button" class="btn" data-lt339="subj">نسخ العنوان</button>` : "", e = rfBtn(r); return c || e ? `<div class="rq339">` + c + e + `</div>` : ""; };
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqpdf]"); if (!t) return; ev.preventDefault(); ev.stopImmediatePropagation();
  const r = S.reqs.find(x => String(x.id) === String(t.dataset.rqpdf)); if (r) rq339Print(r); }, true);

document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-lt339]"); if (!t) return;
  const r = S.reqs.find(x => x.id === S.form?.id); if (!r) return; const m = t.dataset.lt339;
  const L = lt339For(r); if (!L.length) return toast("لا توجد أنشطة في الطلب");
  if (m === "subj") { const ok = await cpCopy(L.map(x => x.subj).join("\n")); return toast(ok ? "نُسخ عنوان الطلب" : "تعذّر النسخ"); }
  if (L.length > 1) return letterOpen("req"); /* أكثر من محافظة: كتاب لكل محافظة في شاشة المسودة */
  return lt339Copy(L[0].html, lt339Plain(L[0].html), r); });

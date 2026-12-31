/* v389 (طلبات يوسف 16/12/2026): «المساجد والخطباء» للمنسق بكل إجراءاتها، وفتح تسجيل الدرس حسب الموافقة والتصريح أو بموافقة القسم، والتراجع عن تسجيل أُرسل */
let KH = null, KHV = false, LR = null, KHN = null;
document.addEventListener("pc:who", () => { KH = LR = KHN = null; KHV = false; });
const khOn = () => !SH() && !RO();
/* v410 (طلب يوسف 17/12/2026): مساجد المنسق من أنشطته الجارية والقادمة، لا مساجد الخطب وحدها. المفتاح الاسم والمنطقة لأن أسماء بعض المساجد مكررة */
const khNm = s => PN.norm(String(s || "").replace(/^مسجد\s+/, ""));
function khMos() { const M = new Map(), td = kwToday(), ST = (I && I.starts) || {}; for (const a of (I && I.acts) || []) { if (!a.mosque || actGrp({ ...a, start: a.start || ST[a.id] }, td) === "past" || ["ملغى", "مؤجل", "مكتمل", "موقوف"].includes(a.status)) continue;
    const k = khNm(a.mosque) + "|" + khNm(a.area), m = M.get(k) || { name: a.mosque, area: a.area || "", gov: ((I.mosques || []).find(x => x.name === a.mosque && (x.area || "") === (a.area || "")) || {}).gov || "", acts: [] }; m.acts.push(a); M.set(k, m); } return M; }
const khActs = A => '<div class="kh-ac"><span class="sub">' + _t("الأنشطة") + ' (' + A.length + ')</span>' + A.map(a => '<button type="button" data-actd="' + e(a.id) + '"><b>' + e(_t(a.type || "درس ديني")) + '</b><span>' + [e(daysTxt(a)), a.time ? e(_t(a.time)) : "", a.lect ? '<bdi>' + e(a.lect) + '</bdi>' : ""].filter(Boolean).join(" · ") + '</span></button>').join("") + '</div>';
const khMosCard = m => '<article class="card pl-c"><h3><bdi>' + e(m.name) + '</bdi></h3>' + ([m.area, m.gov].some(Boolean) ? '<dl class="pl-d"><div><dt>' + _t("المنطقة") + '</dt><dd><bdi>' + e([...new Set([m.area, m.gov].map(x => String(x || "").trim()).filter(Boolean))].join('، ')) + '</bdi></dd></div></dl>' : '') + khActs(m.acts) + '</article>';
const khRe = () => { if (tab === "new" && kind === "استبدال") return frSync(); if (tab === "acts" || tab === "msg") { const y = scrollY; draw(); scrollTo(0, y); } };
function khLoad() { KH = { busy: 1, items: [] }; rpc("portal_me_khatibs", { p_s: S_ }).then(x => { KH = x && x.ok ? x : { items: [], err: 1 }; khRe(); }).catch(() => { KH = { items: [], err: 1 }; khRe(); }); }
/* حالة تسجيل كل درس من الخادم؛ تعذّرها لا يقفل شيئًا، والخادم يتحقق عند البدء */
function lrec() { if (LR === null) { LR = {}; LR.busy = 1; rpc("portal_me_lesson_rec", { p_s: S_ }).then(x => { LR = { map: x && typeof x === "object" && !Array.isArray(x) ? x : {} }; khRe(); }).catch(() => { LR = { map: null }; }); } return LR.map || null; }

/* ===== المساجد والخطباء ===== */
const khPh = p => p ? ' · <a class="link" href="tel:' + e(String(p).replace(/[^\d+]/g, "")) + '"><bdi dir="ltr">' + e(p) + '</bdi></a>' : "";
const khCard = k => '<article class="card pl-c' + (k.shared ? " wait" : "") + '"><h3><bdi>' + e(k.mosque || "") + '</bdi></h3><dl class="pl-d">' + ([k.area, k.gov].some(Boolean) ? '<div><dt>' + _t("المنطقة") + '</dt><dd><bdi>' + e([...new Set([k.area, k.gov].map(x => String(x || "").trim()).filter(Boolean))].join('، ')) + '</bdi></dd></div>' : '') +
  '<div><dt>' + _t("الخطيب") + '</dt><dd>' + (k.pri ? '<bdi>' + e(k.pri) + '</bdi>' + khPh(k.pph) : _t("غير مسجل")) + '</dd></div><div><dt>' + _t("الاحتياط") + '</dt><dd>' + (k.bak ? '<bdi>' + e(k.bak) + '</bdi>' + khPh(k.bph) : _t("غير مسجل")) + '</dd></div></dl>' +
  ((k.swaps = (k.swaps || []).filter(s => String(s.name || "").trim())).length ? '<div class="pl-w"><b>' + _t("استبدال معتمد") + '</b><span>' + k.swaps.map(s => '<bdi>' + e(s.name || "") + '</bdi> · ' + fd(s.fri)).join("<br>") + '</span></div>' : '') +
  (k.acts ? khActs(k.acts) : '') +
  (k.shared ? '<span class="sub">' + _t("مشترك بين منسقي جاليتك، ولم يحدد القسم منسقه بعد.") + '</span>' : '') +
  '<div class="kh-a"><button type="button" class="btn p sm" data-khs="' + e(k.id) + '">' + _t("استبدال خطيب") + '</button><button type="button" class="btn s sm" data-khr="' + e(k.id) + '">' + _t("تسجيل الخطبة") + '</button>' + (k.pri || k.bak ? '<button type="button" class="btn s sm" data-khl="' + e(k.id) + '">' + _t("رابط تسجيل للخطيب") + '</button>' : '') + '</div>' +
  '<details class="pl-old"><summary>' + _t("طلب تعديل بيانات المسجد أو الخطيب") + '</summary><form data-form="khed" data-kh="' + e(k.id) + '" style="display:grid;gap:8px;margin-top:8px">' + field("التعديل المطلوب", '<textarea id="kh-n-' + e(k.id) + '" rows="3"></textarea>') + '<p class="err" hidden></p><button class="btn p" type="submit">' + _t("إرسال للقسم") + '</button></form></details></article>';
function vKhat() { if (!KH) { if (NOFRI()) KH = { items: [] }; else khLoad(); }
  /* مسجد فيه خطبة ونشاط: بطاقة واحدة. ومسجد خطبته مشتركة وله فيه نشاط يظهر ضمن مساجده أيضًا */
  const M = khMos(), L = (KH.items || []).map(k => { const q = khNm(k.mosque) + "|" + khNm(k.area), m = M.get(q); if (!m || k.shared) return k; M.delete(q); return { ...k, acts: m.acts }; }), AM = [...M.values()].sort((a, b) => b.acts.length - a.acts.length || a.name.localeCompare(b.name, "ar")),
    am = AM.length ? '<h2 class="sec-h">' + _t("مساجد أنشطتك") + ' <span class="sub">(' + AM.length + ')</span></h2><div class="pl-l">' + AM.map(khMosCard).join("") + '</div>' : "";
  const mine = L.filter(k => !k.shared), sh = L.filter(k => k.shared), sec = (t, A) => A.length ? '<h2 class="sec-h">' + _t(t) + ' <span class="sub">(' + A.length + ')</span></h2><div class="pl-l">' + A.map(khCard).join("") + '</div>' : '';
  return KH.busy ? am + '<div class="spin">' + _t("جارٍ التحميل…") + '</div>' : L.length || am ? sec("مساجدك وخطباؤها", mine) + am + sec("مساجد مشتركة بين منسقي الجالية", sh) + (KH.err ? '<div class="card empty">' + _t("تعذّر تحميل المساجد. حاول مرة أخرى.") + '</div>' : '') : '<div class="card empty">' + (KH.err ? _t("تعذّر تحميل المساجد. حاول مرة أخرى.") : _t("لا مساجد خطبة مسجلة لجاليتك. راسل القسم لإضافتها.")) + '</div>'; }
(function () { const _a = vActs; vActs = function () { if (!khOn()) return _a(); const sg = '<div class="seg" style="margin-bottom:12px"><button type="button" data-khv="0" class="' + (KHV ? "" : "on") + '">' + _t("الأنشطة") + '</button><button type="button" data-khv="1" class="' + (KHV ? "on" : "") + '">' + _t(NOFRI() ? "مساجد أنشطتك" : "المساجد والخطباء") + '</button></div>'; return sg + (KHV ? vKhat() : _a()); }; })();
const khIt = id => ((KH && KH.items) || []).find(k => String(k.id) === String(id));
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-khv],[data-khs],[data-khr],[data-khl]"); if (!b) return; ev.preventDefault(); ev.stopPropagation(); const D = b.dataset;
  if (D.khv !== undefined) { KHV = D.khv === "1"; const y = scrollY; draw(); return scrollTo(0, y); }
  const k = khIt(D.khs || D.khr || D.khl); if (!k) return;
  if (D.khs) { kind = "استبدال"; tab = "new"; draw(); const m = $("sb-m"); if (m) { m.value = k.mosque || ""; TYPED.add(m); } return frSync(); }
  if (D.khr) { if (REC && (REC.on || REC.url)) return say(_t("أكمل التسجيل الحالي أولًا")); SMODE = "serm"; LS.s("sm", k.mosque || ""); tab = "msg"; sub.msg = "serm"; KHN = { m: k.mosque, n: k.pri || "" }; draw(); return; }
  RLK = "sermon"; RLM = k.mosque || ""; RLV = k.pri || k.bak || ""; RLP = String(k.pph || "").replace(/\D/g, ""); RLO = true; RLN = null; tab = "me"; sub.me = "acc"; draw(); document.querySelector("[data-rldet]")?.scrollIntoView({ block: "start" }); }, true);
document.addEventListener("submit", async ev => { const f = ev.target; if (!f.dataset || f.dataset.form !== "khed") return; ev.preventDefault(); ev.stopImmediatePropagation(); const k = khIt(f.dataset.kh), t = f.querySelector("textarea").value.trim(), er = f.querySelector(".err"), b = f.querySelector("button[type=submit]"), bad = m => { er.textContent = _t(m); er.hidden = false; }; if (!k || b.disabled) return;
  if (t.length < 3) return bad("اكتب التعديل المطلوب"); b.disabled = true; if (f.dataset.txt !== t) { f.dataset.txt = t; f.dataset.rid = crypto.randomUUID?.() || ""; }   /* الإعادة بعد ضياع الرد لا تكرر الطلب */
  try { const j = await rpc("portal_me_submit", { p_s: S_, p: { ...(f.dataset.rid ? { rid: f.dataset.rid } : {}), kind: 'تحديث بيانات', subj: 'تحديث بيانات مسجد ' + (k.mosque || "") + ' وخطيبه', notes: 'المسجد: ' + (k.mosque || "") + '\nالخطيب الحالي: ' + (k.pri || "—") + '\nالاحتياط الحالي: ' + (k.bak || "—") + '\n\nالمطلوب: ' + t, acts: [], team: [], files: [] } }); if (!j || j.ok === false) throw new Error(j && j.msg || ""); done(j.no, _t("وصل طلبك")); }
  catch (x) { b.disabled = false; bad(x.message || "تعذّر الإرسال. حاول مرة أخرى."); } }, true);

/* ===== فتح تسجيل الدرس ===== */
const LR_W = { ended: "انتهت موافقة هذا الدرس", permit: "لم يصدر تصريح هذا الدرس بعد", soon: "لم تبدأ مدة موافقة هذا الدرس", approval: "لا توجد موافقة مسجلة لهذا الدرس" };
function lrAsk(A, cur) { const m = LR && LR.map; if (!m || !cur) return ""; const s = m[cur.id] || { ok: true }, why = s.ok ? "التسجيل متاح في يوم هذا الدرس فقط" : LR_W[s.why] || "التسجيل مغلق";
  return '<div class="card pad lr-a" style="margin-top:12px"><b>' + _t(why) + '</b>' + (s.asked ? '<div class="pl-w"><span>' + _t("أرسلت طلب فتح التسجيل، وبانتظار موافقة القسم.") + '</span></div>' : '<form data-form="lrask" data-act="' + e(cur.id) + '" style="display:grid;gap:10px"><span class="sub">' + _t("يمكنك طلب فتح التسجيل، ويُفتح بعد موافقة القسم.") + '</span>' + field("يوم التسجيل", '<input type="date" id="lr-d" min="' + kwToday() + '" value="' + kwToday() + '">') + field("سبب الطلب", '<input id="lr-r" maxlength="300">') + '<p class="err" id="lr-e" hidden></p><button class="btn p" type="submit">' + _t("طلب فتح التسجيل") + '</button></form>') + '</div>'; }
document.addEventListener("change", ev => { if (ev.target.id !== "la" || (REC && (REC.on || REC.url))) return; LS.s("la", ev.target.value); const y = scrollY; draw(); scrollTo(0, y); });
document.addEventListener("submit", async ev => { const f = ev.target; if (!f.dataset || f.dataset.form !== "lrask") return; ev.preventDefault(); ev.stopImmediatePropagation(); const b = f.querySelector("button[type=submit]"); if (b.disabled) return; b.disabled = true;
  try { const j = await rpc("portal_me_rec_ask", { p_s: S_, p_act: f.dataset.act, p_day: $("lr-d").value || null, p_reason: $("lr-r").value.trim() }); if (!j || !j.ok) throw new Error(j && j.msg || ""); LR = null; say(_t("وصل طلبك للقسم")); const y = scrollY; draw(); scrollTo(0, y); }
  catch (x) { b.disabled = false; const er = $("lr-e"); if (er) { er.textContent = _t(x.message || "تعذّر الإرسال. حاول مرة أخرى."); er.hidden = false; } } }, true);

/* ===== التراجع عن تسجيل أُرسل، والاستماع لما حُفظ على الجوال ===== */
document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest("[data-smundo],[data-qplay]"); if (!b || b.disabled) return; ev.preventDefault(); ev.stopPropagation();
  if (b.dataset.qplay) { const q = QL.find(x => String(x.id) === b.dataset.qplay); if (!q) return; const a = document.createElement("audio"); a.controls = true; a.src = URL.createObjectURL(q.buf ? new Blob([q.buf], { type: q.type }) : q.blob); a.style.width = "100%"; b.replaceWith(a); a.play?.().catch(() => { /* المتصفح يشترط ضغطة: زر التشغيل ظاهر */ }); return; }
  if (!arm2(b, _t("اضغط مرة ثانية للتراجع"))) return; b.disabled = true;
  try { const j = await rpc("portal_me_sermon_undo", { p_s: S_, p_id: b.dataset.smundo }); if (!j || !j.ok) throw new Error(j && j.msg || ""); SERMS = null; WIN = null; say(_t("تراجعت عن التسجيل، ويمكنك التسجيل من جديد")); const y = scrollY; draw(); scrollTo(0, y); }
  catch (x) { b.disabled = false; say(_t(x.message || "تعذّر التنفيذ")); } }, true);
(function () { const st = document.createElement("style"); st.textContent = ".kh-a{display:flex;flex-wrap:wrap;gap:8px}.kh-a .btn{width:auto;flex:1 1 auto;min-height:44px}.lr-a{display:grid;gap:10px}"; document.head.appendChild(st); })();

/* v410: «مساجدي» في خدمات البوابة تفتح المساجد مباشرة */
document.addEventListener("click", ev => { if (ev.target.closest && ev.target.closest("[data-mosgo]")) KHV = true; }, true);

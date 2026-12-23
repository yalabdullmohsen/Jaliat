/* ================= v314 (reply-intel، 10/12/2026): هل وصل رد كتابنا الصادر؟ وما نتيجته؟ =================
   لكل كتاب صادر (dir = out في القاعدة) حكم واحد مفهوم، مصادره بالترتيب:
     1) الإجراءات (actions): ملاحظات الجهة على كتابنا نفسه في وثيقة («لا مانع»، «نعتذر»، «يرجى إرفاق…»)، تُقرأ ملاحظة ملاحظة والأحدث يغلب.
     2) نص كتاب الرد المرتبط بربط موثوق (تسلسل وثيقة، رقم فرعي ‎-02‎، رقمنا في المراجع أو في نص الرد أو في نص مرفقه، قرار موظف).
     3) نص مرفقات الرد (att_text) حين لا يحسم نص الرد.
     4) الكتب المضمّنة في الرد (links) حين لا يحسم الرد ولا مرفقه.
   الحالات: none «لم يصل الرد (منذ N يوم)» · ok «وصل: موافقة» · cond «موافقة مشروطة: …» · part «موافقة جزئية: …» · no «اعتذار/رفض: …»
            more «طلب استكمال: …» · edit «طلب تعديل: …» · unclear «وصل رد غير واضح: بحاجة لمراجعة» · weak «رد محتمل بالتشابه: بحاجة لمراجعة».
   الربط بالتشابه وحده لا يُبنى عليه حكم. تعارض الإجراءات مع نص الرد = «غير واضح». النتيجة إبلاغ واقتراح فقط:
   لا تعتمد ولا ترفض ولا تلغي حجزًا أو تصريحًا أو أثرًا ماليًا؛ والأثر الوحيد على المسار القائم تخفيف: موافقة غامضة تصير «بحاجة لمراجعة». */
/*WRI-PURE*/
/* توحيد عربي مع خريطة مواضع للنص الأصلي (لاقتباس الشرط والسبب بحروفه) */
function wriNormMap(s){ s = String(s || ""); let o = "", m = [], sp = true;
  for (let i = 0; i < s.length; i++) { let c = s[i];
    if (/[ً-ٰٟـ​-‏‪-‮⁦-⁩]/.test(c)) continue;
    if (/\s/.test(c)) { if (!sp) { o += " "; m.push(i); sp = true; } continue; }
    c = c.replace(/[إأآٱ]/, "ا").replace("ى", "ي").replace("ة", "ه").replace(/[–—−]/, "-"); o += c; m.push(i); sp = false; }
  return { t:o.trim(), m }; }
const wriNorm = s => wriNormMap(s).t;
/* مفتاح رقم الكتاب بأي ترتيب وبأي شرطة: «4725 – 2607» = «2607-4725» */
const wriKey = n => { const p = String(n || "").match(/\d{4}/g); return p && p.length >= 2 ? [p[0], p[1]].sort().join("-") : ""; };
function wriNos(t){ const out = new Set(), re = /(?:^|\D)(\d{4})\s*[-–—−]\s*(\d{4})(?!\d)/g; let m; t = String(t || "");
  while ((m = re.exec(t))) { out.add([m[1], m[2]].sort().join("-")); re.lastIndex = m.index + m[0].length - 4; }
  return out; }
/* مسار الإجراءات: «الحالة، من، إلى، التأشيرة، التاريخ، الملاحظة». الملاحظة ما بعد التاريخ حتى بداية الصف التالي */
const WRI_TS = /\d{4}\/\d{2}\/\d{2}\s+\d{1,2}:\d{2}/g;
const WRI_ROW = /\s(?:—|\||قيد المعالجة|قيد المعالجه|جديد|مكتمل|محفوظ|منجز|مغلق|إلغاء تأكيد|الغاء تاكيد)(?=\s|$)/;
function wriNotes(a){ const t = String(a || "").replace(/\s+/g, " "), ix = []; let m; WRI_TS.lastIndex = 0;
  while ((m = WRI_TS.exec(t))) ix.push([m.index, m.index + m[0].length]);
  if (!ix.length) return t.trim() && !/^(?:—|\s|إلغاء تأكيد)*$/.test(t) ? [t.trim()] : [];
  const out = [];
  for (let i = 0; i < ix.length; i++) { let s = " " + t.slice(ix[i][1], i + 1 < ix.length ? ix[i + 1][0] : t.length) + " ";
    const k = s.search(WRI_ROW); if (k >= 0) s = s.slice(0, k);
    s = s.replace(/^\s*[—|-]?\s*/, "").trim(); if (s && !/^(?:—|-)$/.test(s)) out.push(s); }
  return out; }
/* قواعد اللغة (على النص الموحّد) */
const WRI_R = {
  noconf:/(?:لا ?يوجد|ولا ?يوجد|عدم وجود|لعدم وجود|بدون|دون) (?:اي )?تعارض/g,
  ok:/(?:لا ?مانع|ليس لدي\S*\s?(?:اي )?مانع|لا ?يوجد (?:لدينا |لديها )?مانع|لا يمنع|نفيدكم بالموافقه|بفيدكم بالموافقه|نحيطكم (?:علما )?بالموافقه|تمت? الموافقه علي|تمت? الموافقه|نوافق علي|الموافقه علي طلبكم|موافق(?:ه)? مبدئي|ابلاغ المنسق بالموافقه|الرد علي الكتاب (?:من قبل )?بالموافقه|تم الحجز|(?:تاريخ الحجز|التاريخ|الموعد|القاعه|المسرح)(?:[^.،]{0,2}|[^.،]{0,37}(?:[^.،ر]|[^.،ي]ر|[^.،غ]ير)) متاح|نفيدكم بامكانيه)/,
  conflict:/(?:يوجد تعارض|وجود تعارض|بسبب التعارض|لوجود (?:تعارض|مسابقه|نشاط|فعاليه|حجز|درس))/,
  no:/(?:بعدم (?:ال)?موافق|عدم (?:ال)?موافق|لا نوافق|لم يتم (?:ال)?موافق|نعتذر|ناسف|يتعذر|بتعذر|تعذر|نرفض|رفض الطلب|تقرر رفض|غير موافق|عدم امكان|لا يمكن (?:ال)?(?:موافق|اقام|تنفيذ|حجز|سماح)|لا يوجد رصيد|غير متاح|غير متوفر|الغاء (?:الموافقه|التصريح|الحجز|الدرس|الدروس|النشاط)|تقرر الغاء)/,
  except:/(?:باستثناء|فيما عدا|ما ?عدا|عدا (?:الدرس|الدروس|مسجد|المسجد|يوم|صلاه)|الا (?:مسجد|الدرس|الدروس)|يسمح [^.،]{0,25}فقط)/,
  cond:/(?:بشرط|شريطه|علي ان |مع (?:ضروره|ضروروه|مراعاه)|مع الالتزام|والالتزام ب|بضروره الالتزام|بعد (?:التنسيق|تعديل)|بالتنسيق مع|يرجي الالتزام|يرجي التنبيه|برجاء تعبئه|يرجي تعبئه| فقط)/,
  more:/(?:استكمال|تزويدنا|بموافاتنا|موافاتنا ب|(?:يرجي|نرجو|برجاء) ارفاق|ارفاق (?:موافقه|المستندات|كشف|صوره)|المستندات المطلوبه|النواقص|استيفاء|(?:يرجي|نرجو|برجاء) (?:اعاده )?مخاطبه|اعاده مخاطبه|ان يتم المخاطبات|عن طريق اداره)/,
  edit:/(?:(?:يرجي|نرجو|برجاء) تعديل|لا ?يوجد مسجد بهذا الاسم|(?:المسجد|مسجد [^ .،]+(?: [^ .،]+)?) غير موجود|الاسم غير صحيح)/,
  fwd:/(?:يرجي|نرجو) التكرم بالموافقه/ };
/* اقتباس من النص الأصلي يبدأ عند الكلمة وينتهي بنهاية الجملة */
function wriQuote(src, at, max){ const { t, m } = src; if (at < 0) return ""; const o0 = m[at] ?? 0, raw = String(src.raw || "");
  let s = raw.slice(o0, o0 + (max || 150)); const e = s.search(/[.؛\n|]|\s—\s|،\s*(?:وتفضلوا|و?مع خالص)/); if (e > 12) s = s.slice(0, e);
  return s.replace(/\s+/g, " ").trim(); }
/* حكم نص واحد: { k: ok|cond|part|no|more|edit|fwd|null, q: اقتباس الشرط/السبب/المطلوب } */
function wriText(raw){ const src = wriNormMap(raw); src.raw = String(raw || ""); const t0 = src.t; if (!t0) return { k:null, q:"" };
  const nc = WRI_R.noconf.test(t0); WRI_R.noconf.lastIndex = 0;
  const t = t0.replace(WRI_R.noconf, s => "#".repeat(s.length)); /* «لا يوجد تعارض» لا تُقرأ تعارضًا */
  const at = re => { const m = re.exec(t); return m ? m.index + (m[0][0] === " " ? 1 : 0) : -1; };
  const f = { ok:at(WRI_R.ok), no:at(WRI_R.no), conflict:at(WRI_R.conflict), except:at(WRI_R.except), cond:at(WRI_R.cond), more:at(WRI_R.more), edit:at(WRI_R.edit), fwd:at(WRI_R.fwd) };
  const has = k => f[k] >= 0, ok = has("ok") || nc, q = k => wriQuote(src, f[k]);
  /* الجزئية: الاقتباس من أول الجملة التي فيها الموافقة والاستثناء معًا */
  const qp = () => { let i = Math.min(...["ok", "except", "conflict", "edit"].map(k => f[k]).filter(x => x >= 0)); const lo = Math.max(0, i - 50);
    for (let j = i - 1; j >= lo; j--) { if (/[.،؛:]/.test(t[j])) { i = j + 1; break; } if (j === 0) i = 0; } while (t[i] === " ") i++; return wriQuote(src, i, 190); };
  if (has("no") && !ok) return { k:"no", q:q("no") };
  if (has("no") && ok) return has("except") || has("conflict") ? { k:"part", q:qp() } : { k:"unclear", q:q("no") };
  if (ok) { if (has("except") || has("conflict") || has("edit")) return { k:"part", q:qp() };
    if (has("cond") || has("more")) return { k:"cond", q:q(has("cond") ? "cond" : "more") };
    return { k:"ok", q:"", weak:!has("ok") }; }
  if (has("conflict")) return { k:"no", q:q("conflict") };
  if (has("more")) return { k:"more", q:q("more") };
  if (has("edit")) return { k:"edit", q:q("edit") };
  if (has("fwd")) return { k:"fwd", q:"" };
  return { k:null, q:"" }; }
const WRI_DECIDED = ["ok", "cond", "part", "no", "more", "edit"];
const wriPol = k => ["ok", "cond", "part"].includes(k) ? 1 : k === "no" ? -1 : 0;
/* ملاحظات الإجراءات بالترتيب: الأحدث الحاسم يغلب، وشرط أو استثناء سابق يبقى مع موافقة لاحقة */
function wriActions(actions){ const N = wriNotes(actions).map(wriText).filter(x => x.k && x.k !== "fwd"); if (!N.length) return null;
  const dec = N.filter(x => wriPol(x.k)), last = dec[dec.length - 1];
  if (!last) { const l = N[N.length - 1]; return WRI_DECIDED.includes(l.k) ? l : null; }
  if (["ok", "cond"].includes(last.k)) { const p = N.find(x => x.k === "part" || x.k === "edit"); if (p) return { k:"part", q:p.q }; }
  if (last.k === "ok") { const c = N.find(x => x.k === "cond"); if (c) return { k:"cond", q:c.q };
    if (last.weak) { const s = dec.find(x => !x.weak); if (s) return s; } }
  return last; }
/* كيف يرتبط الوارد x بكتابنا o (ربط موثوق فقط)؛ "match" = تشابه فقط */
function wriHow(x, o){ const k = wriKey(o.no), xd = wriIso(x.doc_date), od = wriIso(o.doc_date);
  if (String(x.parent || "") === String(o.id) && ["human", "thread", "wqx_thread"].includes(x.parent_by)) return x.parent_by === "human" ? "human" : "thread";
  if (!k || (xd && od && xd < od)) return String(x.parent || "") === String(o.id) ? "match" : "";
  if (o.no && String(x.no || "").startsWith(String(o.no) + "-")) return "sub";
  if ((x.refs || []).some(r => wriKey(r) === k)) return "ref";
  if (wriNos(x.body0 !== undefined ? x.body0 : x.body).has(k)) return "body";
  if (wriNos(x.att_text).has(k)) return "att";
  return String(x.parent || "") === String(o.id) ? "match" : ""; }
const WRI_HOW = { human:"قرار موظف", thread:"تسلسل وثيقة", sub:"رقم فرعي من رقم كتابنا", ref:"رقم كتابنا في مراجع الرد", body:"رقم كتابنا في نص الرد", att:"رقم كتابنا في مرفق الرد", match:"تشابه النص فقط" };
const wriIso = s => { const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(s || "")); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };
/* فهرس الوارد: الأبناء بالـ parent وكل رقم مذكور في المراجع أو النص أو المرفق */
function wriIndex(all){ const byParent = new Map(), byKey = new Map(), byId = new Map();
  for (const x of all || []) { byId.set(String(x.id), x); if (x.dir === "out") continue;
    if (x.parent) { const p = String(x.parent); if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(x); }
    const ks = new Set([...(x.refs || []).map(wriKey).filter(Boolean), ...wriNos(x.body0 !== undefined ? x.body0 : x.body), ...wriNos(x.att_text)]);
    const xk = wriKey(x.no); if (/^\d{4}-\d{4}-\d+$/.test(String(x.no || ""))) ks.add(xk);
    for (const k of ks) { if (k === xk && !/^\d{4}-\d{4}-\d+$/.test(String(x.no || ""))) continue; if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(x); } }
  return { byParent, byKey, byId }; }
/* في الواجهة arCount (add241)؛ البديل لاختبارات node وحدها */
const wriArDays = n => n <= 0 ? "اليوم" : typeof arCount === "function" ? arCount(n, "يوم", { acc:1 }) : n === 1 ? "يوم" : n === 2 ? "يومين" : [n, n <= 10 ? "أيام" : "يومًا"].join(" ");
const WRI_LBL = { ok:"وصل: موافقة", cond:"موافقة مشروطة", part:"موافقة جزئية", no:"اعتذار/رفض", more:"طلب استكمال", edit:"طلب تعديل", unclear:"وصل رد غير واضح: بحاجة لمراجعة", weak:"رد محتمل بالتشابه: بحاجة لمراجعة" };
const WRI_CLS = { ok:"ok", cond:"ok", part:"warn", no:"bad", more:"warn", edit:"warn", unclear:"warn", weak:"warn" };
const WRI_SRC = { actions:"من الإجراءات في وثيقة", body:"من نص الرد", att:"من مرفق الرد", linked:"من كتاب مضمّن في الرد" };
const WRI_NEXT = { none:"بانتظار الرد: تابع الطلب", ok:"سجّل الموافقة ثم أصدر التصاريح وأبلغ المنسق", cond:"سجّل الموافقة وأبلغ المنسق بالشرط", part:"راجع المستثنى ثم سجّل الموافقة على الباقي فقط",
  no:"أبلغ المنسق بعدم الموافقة وسببها", more:"جهّز المطلوب وأرسله للجهة", edit:"صحّح البيانات وأعد الإرسال", unclear:"اقرأ الرد وحدد النتيجة", weak:"تأكد أن الرد على هذا الكتاب ثم اقرأه" };
/* الحكم لكتاب صادر o. ix من wriIndex(all). today بصيغة YYYY-MM-DD */
function wriOutcome(o, ix, today){ const base = { reply:null, replies:[], src:"", how:"", q:"", review:false };
  const d0 = wriIso(o.doc_date), days = d0 && today ? Math.max(0, Math.round((Date.parse(today) - Date.parse(d0)) / 864e5)) : null;
  const seen = new Map();
  for (const x of [...(ix.byParent.get(String(o.id)) || []), ...(ix.byKey.get(wriKey(o.no)) || [])]) { if (String(x.id) === String(o.id) || seen.has(x.id)) continue; const h = wriHow(x, o); if (h) seen.set(x.id, [x, h]); }
  const strong = [...seen.values()].filter(([, h]) => h !== "match").sort((a, b) => (wriIso(a[0].doc_date) + a[0].no).localeCompare(wriIso(b[0].doc_date) + b[0].no));
  const weak = [...seen.values()].filter(([, h]) => h === "match");
  /* 1) الإجراءات */
  const A = wriActions(o.actions);
  /* 2-4) الردود الموثوقة: النص ثم المرفق ثم الكتب المضمّنة؛ الأحدث الحاسم يغلب */
  let R = null;
  for (const [x, h] of strong) { let v = wriText(x.body0 !== undefined ? x.body0 : x.body), src = "body";
    if (!WRI_DECIDED.includes(v.k)) { const a = wriText(x.att_text); if (WRI_DECIDED.includes(a.k)) { v = a; src = "att"; } }
    if (!WRI_DECIDED.includes(v.k)) { const xa = wriActions(x.actions); if (xa && WRI_DECIDED.includes(xa.k)) { v = xa; src = "actions"; } }
    if (!WRI_DECIDED.includes(v.k)) for (const l of x.links || []) { const y = ix.byId.get(String(l)); if (!y || y === o || y.dir === "out") continue; const u = wriText(y.body0 !== undefined ? y.body0 : y.body); if (WRI_DECIDED.includes(u.k)) { v = u; src = "linked"; break; } }
    if (WRI_DECIDED.includes(v.k) || !R) R = { ...v, src, x, h }; }
  const out = (k, extra) => { const r = { ...base, k, ...extra, days }; const lb = WRI_LBL[k];
    r.label = k === "none" ? (days == null ? "لم يصل الرد" : `لم يصل الرد (منذ ${wriArDays(days)})`) : r.q && ["cond", "part", "no", "more", "edit"].includes(k) ? `${lb}: ${r.q}` : lb;
    r.cls = k === "none" ? (days > 14 ? "warn" : "") : WRI_CLS[k]; r.next = WRI_NEXT[k]; r.review = r.review || ["unclear", "weak"].includes(k);
    r.replies = strong.map(([x, h]) => ({ id:x.id, no:x.no, how:h })); r.weak = weak.map(([x]) => ({ id:x.id, no:x.no })); return r; };
  const rDec = R && WRI_DECIDED.includes(R.k);
  if (A && rDec && wriPol(A.k) && wriPol(R.k) && wriPol(A.k) !== wriPol(R.k))
    return out("unclear", { reply:R.x, how:R.h, src:"body", q:"", why:`الإجراءات تقول «${WRI_LBL[A.k]}» ونص الرد يقول «${WRI_LBL[R.k]}»` });
  if (A && WRI_DECIDED.includes(A.k)) { /* الإجراءات أولًا؛ رد موثوق أدق (شرط/استثناء) يكمّلها */
    const pick = rDec && wriPol(R.k) === wriPol(A.k) && ["cond", "part"].includes(R.k) && A.k === "ok" ? R : A;
    return out(pick.k, { q:pick.q, src:pick === A ? "actions" : R.src, reply:R ? R.x : null, how:R ? R.h : "" }); }
  if (rDec) return out(R.k, { q:R.q, src:R.src, reply:R.x, how:R.h });
  if (R) return out("unclear", { reply:R.x, how:R.h, src:"body" });
  if (weak.length) return out("weak", { cand:weak[weak.length - 1][0] });
  return out("none"); }
/*WRI-PURE-END*/
if (typeof module !== "undefined") module.exports = { wriNorm, wriKey, wriNos, wriNotes, wriText, wriActions, wriHow, wriIndex, wriOutcome, WRI_LBL };

if (typeof window !== "undefined") {
  /* فهرس واحد لكل نسخة من قائمة الكتب (liveWq وloadWq يستبدلان المصفوفة) */
  let _wriA = null, _wriN = -1, _wriIx = null;
  const wriIx = () => { if (_wriA !== S.wq || _wriN !== S.wq.length) { _wriA = S.wq; _wriN = S.wq.length; _wriIx = wriIndex(S.wq); } return _wriIx; };
  window.wriOf = w => wriOutcome(w, wriIx(), TODAY);
  /* العرض: كل كتاب صادر (حسب عمود dir) يأخذ الحكم الموحّد */
  const _view314 = wqStateView;
  wqStateView = function(w, reply){ if (w?.dir !== "out") return _view314(w, reply); const R = wriOf(w), L = R.label.length > 72 ? R.label.slice(0, 70).replace(/\s+\S*$/, "") + "…" : R.label; return [L, R.cls, R.reply]; };
  /* السلامة: موافقة كان المسار القائم سيعدّها تلقائية تصير «بحاجة لمراجعة» إن كان الحكم جزئيًا أو رفضًا أو غامضًا. لا يُضاف أي اعتماد جديد */
  const _wqState314 = wqState;
  wqState = function(w, reply){ const r = _wqState314.apply(this, arguments); if (r[1] !== "ok" || w?.dir !== "out") return r;
    const R = wriOf(w); return ["part", "no", "unclear", "edit", "more"].includes(R.k) ? [`بحاجة لمراجعة: ${R.label}`, "warn", r[2]] : r; };
  /* الإجراء التالي في صفحة المعاملة (اقتراح فقط) */
  const _wqxNext314 = wqxNextLocal;
  wqxNextLocal = function(chain){ const o = chain && chain[0]; if (o && o.dir === "out" && S.wq?.length) return wriOf(o).next; return _wqxNext314.apply(this, arguments); };
  /* نافذة الكتاب الصادر: صندوق «نتيجة الرد» بالدليل */
  const box = w => { if (w?.dir !== "out") return ""; const R = wriOf(w), cls = R.k === "none" ? "" : R.cls === "ok" ? "ok" : R.cls === "bad" ? "bad" : "warn";
    const meta = [R.src ? WRI_SRC[R.src] || "" : "", R.how ? "الربط: " + (WRI_HOW[R.how] || R.how) : "", R.why || ""].filter(Boolean).join(" · ") || (R.k === "none" ? "لا ملاحظة حاسمة في الإجراءات ولا كتاب رد مرتبط" : "");
    return `<div class="check ${esc(cls)} wri" role="status"><b>${ei(R.k === "none" ? "hourglass" : R.review ? "warn" : "mail")}نتيجة الرد: ${esc(R.label)}</b>
      <span class="s">${esc(meta)}</span>
      <span class="s wri-n">المقترح: ${esc(R.next)}. ${R.review ? "لا يُبنى عليه اعتماد قبل مراجعتك." : "لا يُعتمد شيء تلقائيًا."}</span>${R.reply ? `<span class="wri-a"><button type="button" class="btn btn-ghost" data-wq="${esc(R.reply.id)}">فتح الرد <bdi dir="ltr" class="num">${esc(R.reply.no || "")}</bdi></button></span>` : ""}${R.cand ? `<span class="wri-a"><button type="button" class="btn btn-ghost" data-wq="${esc(R.cand.id)}">فتح الرد المحتمل <bdi dir="ltr" class="num">${esc(R.cand.no || "")}</bdi></button></span>` : ""}</div>`; };
  const _wqForm314 = wqForm;
  wqForm = function(id){ const r = _wqForm314.apply(this, arguments); const w = wqById(id), h = w && box(w), b = $(".drawer-b");
    if (h && b && !b.querySelector(".wri")) { b.insertAdjacentHTML("afterbegin", h);
      /* لا تناقض داخل النافذة: «بانتظار رد» و«لا يوجد رد بعد» تُستبدلان بالحكم حين وُجد في الإجراءات أو في رد */
      const R = wriOf(w); if (R.k !== "none") { const ws = b.querySelector(".wqs > span"); if (ws && /بانتظار رد/.test(ws.textContent)) ws.textContent = `أُرسل ${fmt(wqDate(w))}، ${R.label}`;
        b.querySelectorAll(".wqk > span.s").forEach(x => { if (/^لا يوجد رد بعد/.test(x.textContent)) x.textContent = `لا يوجد كتاب موافقة مرتبط. ${R.label} (${WRI_SRC[R.src] || "انظر «نتيجة الرد»"}).`; }); } }
    return r; };
}

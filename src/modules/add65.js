/* v87 — تعديل التصريح الصادر: رئيس القسم ومدير النظام يعدّلون البيانات، ويبقى نفس الرقم ورمز التحقق والباركود */
hookOn("permitView", id => { const p = S.permits.find(x => x.id === id); if (!p || !S.admin || p.revoked) return;
  const f = $(".drawer-f");
  if (f && !f.querySelector("[data-pedit]")) { const at = f.querySelector("[data-prevoke]") || f.querySelector("[data-close]");
    at?.insertAdjacentHTML("beforebegin", `<button class="btn" type="button" data-pedit="${esc(p.id)}">تعديل التصريح</button>`); }
  /* v90: تعديل التصريح على الصورة نفسها (دُمج هنا بدل غلاف ثانٍ) */
  const paper = $("#permit-paper"); if (!paper) return;
  window.pFixNums?.(paper); paper.classList.add("editing");
  paper.querySelectorAll("[data-pf]").forEach(n => { try { n.contentEditable = "plaintext-only"; if (n.contentEditable !== "plaintext-only") n.contentEditable = "true"; } catch (_) { n.contentEditable = "true"; } n.setAttribute("spellcheck", "false"); });
  if (!$(".pf-st")) paper.closest(".permit-wrap")?.insertAdjacentHTML("beforebegin", `<div class="pf-st" id="pf-st"><span>✎ اضغط على أي معلومة في التصريح لتعدّلها، وتنحفظ تلقائيًا.</span></div>`); }, "add65:permitView");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-pedit]"); if (!t) return; if (!S.admin) return toast("تعديل التصريح لرئيس القسم أو مدير النظام");
  const p = S.permits.find(x => x.id === t.dataset.pedit); if (!p || p.revoked) return; const d = p.data || {}; closeDrawer();
  setTimeout(() => { const keep = { ...d, act_id:p.act_id || "", _edit:true }; if (d.days?.length) keep.days = d.days; permitForm(keep); if (S.form?.kind !== "permit") return;
    S.form.edit = p.id; S.form.act = p.act_id || ""; S.form.doc = d.book?.no && docBy[d.book.no] ? d.book.no : ""; if (d.book) S.form.book = d.book; const e = $("#p-date2"); if (e && p.until) e.value = p.until; if (d.rep && $("#p-rep")) $("#p-rep").value = d.rep;
    const dr = $("#p-dur"); if (dr && d.dur) { const k = DUR.find(x => x[1] === d.dur); if (k) dr.value = k[0]; }
    if (d.time_mode && $("#p-pray")) { $("#p-pray").value = d.time_mode; if (typeof pTimeSync === "function") pTimeSync(); }
    $("#p-act")?.closest(".p-auto")?.remove();
    const h = $(".drawer-h h3"); if (h) h.textContent = `تعديل التصريح \u2066${p.no}\u2069`;
    const b = $("[data-pissue]"); if (b) b.textContent = "حفظ التعديل";
    $(".drawer-b")?.insertAdjacentHTML("afterbegin", `<span class="hint">يبقى الرقم والباركود نفسهما، ويظهر للإمام بالبيانات الجديدة عند المسح.</span>`); }, 60); });

/* v88 — كتاب موافقة فيه أكثر من مسجد/شيخ/موعد: تصريح مستقل لكل نشاط بضغطة وحدة (ملف PDF لكل تصريح) */
/* كتاب التجديد (أو رده): أنشطته أنشطة الموافقة التي يجددها، وتصريحها يُعدّ صادرًا إن صدر بهذا الكتاب نفسه لا بالموافقة القديمة */
/* الرقم قد يسبق كلمة «تجديد»: «وإلى كتابنا رقم 2605-4217 المنتهية موافقته… يرجى تجديد الدروس». يُقبل في كتاب موضوعه تجديد فقط */
const PRN = new WeakMap(); /* نتيجة كل كتاب محفوظة ما دام نصه لم يتغير */
const pRenOf = x => { if (!x) return ""; const b = x.body0 ?? x.body ?? "", c = PRN.get(x); if (c && c.b === b && c.s === x.subj) return c.v; const t = `${x.subj || ""} ${b}`.replace(/[\u200e\u200f\u2066-\u2069]/g, ""); const v = pNo((t.match(RN443) || (/تجديد/.test(x.subj || "") && t.match(/كتابنا\s*(?:رقم|المرقم)?\s*\(?\s*(\d{4}\s*-\s*\d{4})/)) || [])[1]); PRN.set(x, { b, s:x.subj, v }); return v; };
function pWqItems(w){ return crsMerge(pWqItems0(w), w); }
function pWqItems0(w){ const par = wqParent(w), top = par || w, nos = new Set([w.no, par?.no, ...wqKids(top).map(k => k.no)].filter(Boolean)), ren = pRenOf(top);
  const forThis = p => nos.has(p.data?.book?.no) || [...nos].some(n => String(p.data?.note || "").includes(n));
  const cutE = new Set([top, w].flatMap(x => pauCut(x)).map(x => x.act_id)), T = WC.kind(top.subj) !== "add" && [top, w].map(x => ({ x, R:wtRead(x)?.rows || [] })).find(t => t.R.length);
  /* v692: جدول الكتاب هو المرجع صفًا صفًا: ما له تصريح ساري يُترك ولو كان على نشاط آخر، وما لم يُسجَّل نشاطه يصدر من صفه */
  if (T) { const live = S.E.filter(e => !["ملغى", "مكتمل"].includes(e.status)), near = live.filter(e => nos.has(e.doc) || (ren && e.doc === ren)), own = wqRowActs(T.x);
    /* قرار الصف نفسه في قاعدة البيانات يغلب: المستثنى لا يصدر، وما صدر لا يُعاد */
    const dec = i => (PAU.L || []).find(x => [top.id, w.id].includes(x.letter_id) && x.detail?.row === i + 1), skip = i => { const x = dec(i); return !!x && (x.state === "excluded" || (x.state === "issued" && S.permits.some(p => !p.revoked && (p.id === x.permit_id || (x.act_id && p.act_id === x.act_id))))); };
    return T.R.flatMap((row, i) => { if (skip(i) || pRowPermit(row, w, forThis)) return []; const hit = WC.match(row, near.map(pMini), DAYS) || WC.match(row, live.filter(e => WC.norm(e.time) === WC.norm(row.time) && WC.days(row.day, DAYS).some(d => e.daily || (e.days || []).includes(d))).map(pMini), DAYS), e = hit && S.byId.get(hit.id); return e && cutE.has(e.id) ? [] : [e ? { e, row, top } : { a:own[i], row, w:T.x }]; }); }
  const allE = S.E.filter(e => (nos.has(e.doc) || (ren && e.doc === ren)) && !["ملغى", "مكتمل"].includes(e.status));
  if (allE.length) { const has = new Set(S.permits.filter(p => !p.revoked && p.act_id && (!ren || forThis(p))).map(p => p.act_id)); return allE.filter(e => !has.has(e.id) && !cutE.has(e.id)).map(e => ({ e, top:ren ? top : null })); }
  const out = []; for (const x of [par, w].filter(Boolean)) { let P = null; try { P = wqPlan(x); } catch (e) { logErr("add65:22", e); } for (const a of (P?.acts || [])) out.push({ a, w:x }); }
  return out.filter(it => !S.permits.some(p => !p.revoked && p.data?.sheikh === (it.a.lect || "").split(" / ")[0] && (forThis(p) || String(p.data?.note || "").includes("كتاب " + it.w.no)))); }
/* تصريح ساري لدرس في الكتاب: المحاضر والمسجد واليوم والوقت، وصدر بهذا الكتاب أو يغطي مدته (فرق شهر ونصف مقبول) */
function pRowPermit(r, w, forThis){ const d = WC.days(r.day, DAYS), need = addDays(addMonths(wqDate(w) || TODAY, 6), -45), t = WC.norm(r.time);
  return S.permits.find(p => { const q = p.data || {}; if (p.revoked || (p.until || "") < TODAY || !(forThis?.(p) || p.until >= need)) return false; if (d.length && q.days?.length && !d.some(x => q.days.includes(x))) return false;
    if (t && (q.prayer || q.time) && !WC.norm(`${q.time} ${q.prayer}`).includes(t)) return false; return WC.sub(String(q.mosque || "").split("،")[0], r.mosque) && WC.people(r.lect).some(x => String(q.sheikh || "").split(/\s*\/\s*|\s+و\s+/).some(n => WC.same(n, x.name))); }) || null; }
/* ما يصدر الآن: لا يدخل فيه درس يخالف وقته شرط الرد */
const pReady = w => pWqItems(w).filter(it => !pIshaBad(w, it.row?.time || it.e?.time || it.a?.time));
function pItemForm(it){ if (it.e && !it.top) return permitForm({ act_id:it.e.id }); permitForm({}); if (it.e) return pUse(it.e, it.top, it.row); pFind(it.w.no); $("#p-act-pick")?.remove(); pFillPlan(it.a, it.w); }
async function pBulk(wid){ const w = wqById(wid); if (!w) return; const items = pReady(w); if (!items.length) return toast(pWqItems(w).length ? "الباقي في هذا الكتاب وقته يخالف شرط الرد، اتفق مع المنسق على وقت آخر أولًا" : "كل أنشطة هذا الكتاب صدرت لها تصاريح");
  closeDrawer(); if (items.length === 1) return setTimeout(() => pItemForm(items[0]), 60); const rows = [], fail = []; window.PBULK = rows;
  try { for (let i = 0; i < items.length; i++) { const it = items[i]; toast(`يصدر التصريح ${i + 1} من ${items.length}…`);
      pItemForm(it);
      await new Promise(r => setTimeout(r, 40)); const n = rows.length; try { await permitIssue(); } catch (e) { logErr("add65:28", e); } if (rows.length === n) fail.push(it); } }
  finally { window.PBULK = null; }
  closeDrawer(); render();
  for (let i = 0; i < rows.length; i++) { toast(`يجهّز ملف PDF ${i + 1} من ${rows.length}…`); try { await permitView(rows[i].id); await permitPdf(rows[i].id); } catch (e) { logErr("add65:31", e); } }
  pBulkSummary(w, rows, fail.length); }
function pBulkSummary(w, rows, failed){ S.form = { kind:"pbulk", ids:rows.map(r => r.id) };
  openDrawer(`تصاريح الكتاب ${w.no}`, `<div class="check ${failed ? "warn" : "ok"}"><b>صدر ${arCount(rows.length, "تصريح")}${failed ? ` · تعذّر ${failed}، أصدره من نفس الكتاب` : ""}</b><span>لكل نشاط تصريح مستقل برقمه وباركوده وملف PDF خاص.</span></div>
    <div class="wq-list">${rows.map(p => permitListRow(p, `<button type="button" class="btn btn-ok" data-pone="${esc(p.id)}">${icon("i-wa")} إرسال</button>`)).join("")}</div>`,
    `${rows.length ? `<button class="btn btn-primary" type="button" data-pball>${icon("i-wa")} إرسال الكل PDF</button>` : ""}<button class="btn btn-ghost" data-close>إغلاق</button>`); }
document.addEventListener("click", async ev => { const o = ev.target.closest("[data-pone]"); if (o) { ev.preventDefault(); ev.stopImmediatePropagation();
    const f = await (PPDF.get(o.dataset.pone) || Promise.resolve(null)).catch(() => null); if (!f) return toast("ملف هذا التصريح ما جهز، افتحه من القائمة وأرسله");
    if (navigator.canShare && navigator.canShare({ files:[f] })) { try { await navigator.share({ files:[f], title:permitKind(S.permits.find(x => x.id === o.dataset.pone)).title }); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } return; }
    const l = document.createElement("a"); l.href = URL.createObjectURL(f); l.download = f.name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 4000); return toast("نزل الملف، أرفقه في واتساب"); }
  const a = ev.target.closest("[data-pwball]"); if (a) { ev.preventDefault(); if (!canPermit()) return; return pBulk(a.dataset.pwball); }
  const b = ev.target.closest("[data-pball]"); if (!b || S.form?.kind !== "pbulk") return; ev.preventDefault(); ev.stopImmediatePropagation();
  const ids = S.form.ids || []; const files = []; for (const id of ids) { const f = await (PPDF.get(id) || Promise.resolve(null)).catch(() => null); if (f) files.push(f); }
  if (!files.length) return toast("ملفات PDF ما جهزت، افتح كل تصريح وأرسله");
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
  /* الجوال: مشاركة كل الملفات مرة واحدة. الكمبيوتر: نافذة المشاركة تمرّر ملفًا واحدًا فقط، فتنزَّل الملفات كلها لتحدّدها وترفقها دفعة واحدة */
  if (mobile && navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files, title:"تصاريح الأنشطة", text:ids.map(i => permitKind(S.permits.find(x => x.id === i)).title).filter((t, k, a) => a.indexOf(t) === k).map(t => `${ids.filter(i => permitKind(S.permits.find(x => x.id === i)).title === t).length} ${t}`).join("، ") }); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } return; }
  files.forEach((f, i) => setTimeout(() => { const l = document.createElement("a"); l.href = URL.createObjectURL(f); l.download = f.name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 4000); }, i * 1200));
  toast(`ينزّل ${arCount(files.length, "ملف", { acc:1 })}… إذا سألك كروم «تنزيل عدة ملفات» اضغط «السماح»، ثم حدّدها كلها من مجلد Downloads (Ctrl+A) وأرفقها في واتساب`); }, true);

/* v89 — جولة إصدار التصاريح: شرح على الشاشة خطوة بخطوة، تُفتح من زرها في صفحة التصاريح وحده */
if (typeof GUIDES === "object" && GUIDES.permits && typeof TOURS === "object") {
  GUIDES.permits.s.push(
    { t:"الإصدار التلقائي من وثيقة", x:"الموافقة الصريحة المكتملة تصل مع المزامنة فيصدر تصريحها وحده، ويظهر للمنسق في البوابة مع ملف PDF. الدروس حتى ستة أشهر، والموافقة الجزئية لكل درس وافقت عليه الجهة، والمستثنى يظهر وحده بسببه ونصه والمطلوب، والمشروطة بشروطها على التصريح. الناقص أو الملتبس أو المتعارض لا يصدر، ويظهر سببه في «التصاريح التلقائية من وثيقة» أعلى الصفحة للمخوّل." },
    { sel:"[data-permit]", t:"افتح أي تصريح صادر", x:"من القائمة افتح التصريح: <b>طباعة / PDF</b>، <b>إرسال PDF واتساب</b>، <b>تعديل التصريح</b> (يبقى الرقم والباركود نفسهما)، أو <b>إلغاء التصريح</b>.", none:"افتح أي تصريح صادر: طباعة، إرسال PDF واتساب، تعديل التصريح، أو إلغاؤه." },
    { go:"watheqa", sel:".wq-i", t:"كتاب فيه أكثر من مسجد أو محاضر", x:"افتح كتاب الموافقة من وثيقة، وتجد في أسفله <b>«إصدار تصريح»</b> (تُملأ بياناته من الكتاب). وإذا كان في الكتاب أكثر من مسجد أو محاضر أو موعد ظهر <b>«إصدار كل التصاريح»</b>: تصريح مستقل لكل نشاط بضغطة واحدة، ثم <b>«إرسال الكل PDF»</b>.", none:"في كتاب الموافقة: «إصدار تصريح» يملأ البيانات من الكتاب، و«إصدار كل التصاريح» للكتب التي فيها أكثر من مسجد أو محاضر." });
  TOURS["g-permits"].steps = [TOURS["g-permits"].steps[0], ...GUIDES.permits.s.map(s => ({ go:s.go || "permits", ...s }))];
  TOURS["permits-new"] = { title:"جولة: إصدار التصاريح", steps:[
    { go:"permits", t:"جولة قصيرة في إصدار التصريح", x:"نشرح الشاشة خطوة خطوة: كيف تصدر تصريحًا، وكيف تصدر لكتاب فيه أكثر من مسجد، وكيف تعدّل وترسل. اضغط «التالي»." },
    { go:"watheqa", sel:".wq-i", t:"1. ابدأ من كتاب الموافقة", x:"افتح أي كتاب موافقة من وثيقة. تجد في أسفله <b>«إصدار تصريح»</b>: تُملأ كل البيانات من الكتاب نفسه (المحاضر، المسجد، المحافظة، الأيام، الوقت، المدة)، وتراجعها وتضغط «إصدار التصريح».", none:"افتح أي كتاب موافقة من وثيقة، وتجد في أسفله «إصدار تصريح»: تُملأ بياناته من الكتاب نفسه." },
    { go:"watheqa", sel:".wq-i", t:"2. كتاب فيه أكثر من مسجد أو محاضر", x:"إذا كان في الكتاب أكثر من مسجد أو محاضر أو موعد ظهر زر <b>«إصدار كل التصاريح»</b>: يصدر تصريح مستقل لكل نشاط بضغطة واحدة، ولكل تصريح ملف PDF خاص، ثم <b>«إرسال الكل PDF»</b>.", none:"في الكتاب الذي فيه أكثر من نشاط يظهر زر «إصدار كل التصاريح»: تصريح مستقل لكل مسجد أو محاضر بضغطة واحدة." },
    { go:"permits", sel:"[data-pnew]", t:"3. أو أصدر تصريحًا يدويًا", x:"من هنا تفتح نموذج تصريح فارغ: اكتب رقم الكتاب في الخانة العلوية فتُملأ البيانات، أو اكتبها بنفسك." },
    { go:"permits", sel:"[data-permit]", t:"4. افتح التصريح الصادر", x:"من التصريح يمكنك: <b>طباعة / PDF</b>، <b>إرسال PDF واتساب</b>، <b>تعديل التصريح</b> (يبقى الرقم والباركود نفسهما)، أو <b>إلغاء التصريح</b>.", none:"بعد صدور أول تصريح يظهر هنا، وتفتحه لإرساله أو تعديله." },
    { go:"permits", sel:"[data-passets]", t:"5. التوقيع والختم", x:"ارفع صورة التوقيع والختم مرة واحدة فتظهر على كل التصاريح." },
    { go:"permits", t:"انتهت الجولة ✓", x:"يمكنك إعادة الجولة في أي وقت من زر «جولة التصاريح» أعلى هذه الصفحة، أو من زر «دليل الصفحة»." } ] };
  /* ARC-02: سجل hooks بدل الغلاف (_afterRender89) */
  hookOn("afterRender:chain", function(v){ if (v !== "permits" || !canPermit()) return;
    const tb = $(".toolbar"); if (tb && !$("#pn-tour")) tb.insertAdjacentHTML("beforebegin", `<div class="check ok" id="pn-tour" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span style="flex:1;min-width:200px"><b>جولة التصاريح</b><br><span class="s">شرح على الشاشة: كيف تصدر وتعدّل وترسل، وكيف تصدر لكتاب فيه أكثر من مسجد.</span></span><button class="btn btn-primary" type="button" data-tour="permits-new">ابدأ الجولة</button></div>`); }, "add65:ar1");
}

/* v89 — أرقام الكتب والتصاريح (2610-6707 / JL-…) تُعرض دائمًا بالاتجاه الصحيح في كل الشاشات بدل ما تنعكس وسط العربي */
(function(){ const RE = /\d{4}\s*[-‐-―ـ]\s*\d{4}|JL-\d{4,8}-\d{3,4}/g, SKIP = "bdi,script,style,textarea,input,select,option,[contenteditable],.ij-nw";
  function fix(root){ if (!root) return; const base = root.nodeType === 3 ? root.parentNode : root; if (!base || base.nodeType !== 1) return; const nodes = [], doc = base.ownerDocument || document;
    const w = doc.createTreeWalker(base, NodeFilter.SHOW_TEXT, { acceptNode: n => { RE.lastIndex = 0; const p = RE.test(n.nodeValue) && n.parentElement; /* النص أولًا: الصعود في الشجرة أغلى */ return p && !p.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
    while (w.nextNode()) nodes.push(w.currentNode);
    for (const n of nodes) { const t = n.nodeValue, f = document.createDocumentFragment(); let last = 0, m; RE.lastIndex = 0;
      while ((m = RE.exec(t))) { if (m.index > last) f.appendChild(document.createTextNode(t.slice(last, m.index))); const b = document.createElement("bdi"); b.setAttribute("dir", "ltr"); b.textContent = m[0]; f.appendChild(b); last = m.index + m[0].length; }
      if (last < t.length) f.appendChild(document.createTextNode(t.slice(last))); n.parentNode.replaceChild(f, n); } }
  window.pFixNums = fix;
  let q = false; const pend = new Set();
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) pend.add(n);
    if (q || !pend.size) return; q = true; requestAnimationFrame(() => { const L = [...pend]; pend.clear(); q = false; for (const n of L) if (document.contains(n)) fix(n); }); }).observe(document.body, { childList:true, subtree:true });
  document.addEventListener("DOMContentLoaded", () => fix(document.body)); setTimeout(() => fix(document.body), 1500); })();

/* v90 — تعديل التصريح على الصورة نفسها: اضغط أي معلومة في التصريح وعدّلها، تنحفظ تلقائيًا وتتحدث البيانات والقائمة (منطقه داخل permitView أعلاه) */
const pfSt = (t, bad) => { const e = $("#pf-st"); if (!e) return; e.className = "pf-st" + (bad ? " bad" : ""); e.innerHTML = `<b>${t}</b>`; };
async function pfSave(id, patch, until){ const p = S.permits.find(x => x.id === id); if (!p) return; const next = { ...(p.data || {}), ...patch };
  pfSt("جاري الحفظ…"); let row; try { row = await T.save("permits", id, p.data || {}, next, until ? { until } : {}, until ? { until:p.until } : {}); } catch (e) { pfSt("تعذّر الحفظ", true); return writeFail(e); }
  PPDF.delete(id); pfSt("تم الحفظ ✓"); render(); setTimeout(() => permitPdf(id).catch(() => {}), 500); return row; }
const PFT = {};
document.addEventListener("input", ev => { const n = ev.target.closest?.("#permit-paper [data-pf]"); if (!n || S.form?.kind !== "permitv") return; const k = n.dataset.pf, id = S.form.id, v = n.textContent.replace(/\s+/g, " ").trim();
  document.querySelectorAll(`#permit-paper [data-pf="${k}"]`).forEach(x => { if (x !== n) x.textContent = v; });
  pfSt("…"); clearTimeout(PFT[k]); PFT[k] = setTimeout(() => pfCommit(n, id), 800); });
async function pfCommit(n, id){ const k = n.dataset.pf, v = n.textContent.replace(/\s+/g, " ").trim(), p = S.permits.find(x => x.id === id); if (!p || !document.contains(n)) return;
  if (v === (p.data?.[k] || "")) return pfSt("تم الحفظ ✓"); if ((k === "sheikh" || k === "mosque") && !v) { pfSt("لا يمكن ترك الاسم فارغًا", true); return; } await pfSave(id, { [k]:v }); }
document.addEventListener("focusout", ev => { const n = ev.target.closest?.("#permit-paper [data-pf]"); if (!n || S.form?.kind !== "permitv") return; clearTimeout(PFT[n.dataset.pf]); pfCommit(n, S.form.id); });
document.addEventListener("keydown", ev => { const n = ev.target.closest?.("#permit-paper [data-pf]"); if (n && ev.key === "Enter") { ev.preventDefault(); n.blur(); } });
document.addEventListener("paste", ev => { const n = ev.target.closest?.("#permit-paper [data-pf]"); if (!n) return; ev.preventDefault(); const t = (ev.clipboardData || window.clipboardData).getData("text").replace(/\s+/g, " "); document.execCommand("insertText", false, t); });
document.addEventListener("click", ev => { const c = ev.target.closest?.("#permit-paper.editing [data-pd]"); if (!c || c.querySelector("input") || S.form?.kind !== "permitv") return; const id = S.form.id, p = S.permits.find(x => x.id === id); if (!p) return;
  const k = c.dataset.pd, cur = k === "date" ? p.data?.date : p.until; const i = document.createElement("input"); i.type = "date"; i.value = cur || ""; c.textContent = ""; c.appendChild(i); i.focus(); try { i.showPicker?.(); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ }
  let done = false; const fin = async save => { if (done) return; done = true; const v = i.value;
    if (save && v && v !== cur) { if (k === "date") { const until = p.until && p.until < v ? v : null; await pfSave(id, { date:v }, until); } else { if (v < (p.data?.date || "")) { toast("تاريخ الانتهاء قبل تاريخ الدرس"); } else await pfSave(id, {}, v); } }
    permitView(id); };
  i.addEventListener("change", () => fin(true)); i.addEventListener("blur", () => setTimeout(() => fin(false), 150)); });

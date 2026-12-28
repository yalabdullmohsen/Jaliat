/* ================= v240: طبقة الجداول والنماذج المشتركة ================= */
/* تسري تلقائيًا على كل جداول النظام ونماذجه دون تعديل أي شاشة:
   - الجداول: رأس ثابت عند التمرير، ترتيب بالنقر حيث لا يوجد ترتيب خاص، إظهار/إخفاء الأعمدة وكثافة العرض لكل جدول
     (محفوظة في localStorage بأمان)، بطاقات مقروءة على الجوال (data-label من رأس العمود)، حالة فارغة موحّدة،
     وتلوين الصف وتركيزه بلوحة المفاتيح (Enter يفتح الصف، والأسهم تتنقل بين الصفوف).
   - النماذج: تحقق فوري برسائل عربية، تمييز الإلزامي، تأكيد قبل إغلاق الدرج بتعديلات غير محفوظة، مسودة تلقائية
     للنماذج الطويلة، وتركيز أول حقل خاطئ عند الحفظ.
   الآلية: MutationObserver واحد يجمع التغييرات في إطار رسم واحد (requestAnimationFrame) ولا يمس إلا الجداول الجديدة
   أو التي تغيّرت صفوفها؛ وتُستثنى الشبكات والتقويمات والجداول ذات الخلايا المدمجة من الترتيب والبطاقات.
   للاستثناء اليدوي: data-tx-off على الجدول (أو أحد آبائه)، وdata-tx-nodirty على حقل لا يُعدّ تعديله تغييرًا. */
const TX240 = (() => {
  const AR_DIG = "٠١٢٣٤٥٦٧٨٩";
  const normDigits = s => String(s).replace(/[٠-٩]/g, d => AR_DIG.indexOf(d));
  const coll = (typeof Intl !== "undefined") ? new Intl.Collator("ar", { numeric:true, sensitivity:"base" }) : null;
  /* مفتاح الترتيب لنص خلية: رقم إن كانت رقمًا خالصًا (بالأرقام العربية أو اللاتينية)، وإلا نص */
  function sortKey(txt){
    const t = normDigits(String(txt ?? "").replace(/\s+/g, " ").trim());
    if (!t || t === "—" || t === "-") return { e:1, n:null, s:"" };
    /* v252: التاريخ المعروض dd/mm/yyyy (مع وقت ص/م اختياري) يُرتَّب بقيمته الزمنية لا نصه، وكذلك ISO yyyy-mm-dd */
    const dm = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*م)?(?:[\s،,·]+(\d{1,2}):(\d{2})\s*(ص|م)?)?/) , im = !dm && t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
    if (dm || im) { const [y, mo, d] = dm ? [+dm[3], +dm[2], +dm[1]] : [+im[1], +im[2], +im[3]]; let h = +((dm || im)[4] || 0); const mi = +((dm || im)[5] || 0), ap = dm && dm[6];
      if (ap === "م" && h < 12) h += 12; if (ap === "ص" && h === 12) h = 0; return { e:0, n:y * 1e4 + mo * 100 + d + (h * 60 + mi) / 1e4, s:t }; }
    const m = t.replace(/[,،٬]/g, "").match(/^([-+]?\d+(?:\.\d+)?)\s*(%|٪|د\.ك|يوم|أيام)?$/);
    return { e:0, n: m ? parseFloat(m[1]) : null, s:t };
  }
  /* الفارغ دائمًا في الآخر مهما كان الاتجاه */
  function cmpKeys(a, b, dir){
    if (a.e !== b.e) return a.e ? 1 : -1;
    let r;
    if (a.n !== null && b.n !== null) r = a.n - b.n;
    else if (a.n !== null) r = -1; else if (b.n !== null) r = 1;
    else r = coll ? coll.compare(a.s, b.s) : (a.s < b.s ? -1 : a.s > b.s ? 1 : 0);
    return dir === "desc" ? -r : r;
  }
  /* بصمة قصيرة لمفتاح الجدول/النموذج */
  function hash(s){ let h = 5381; s = String(s); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  /* تفضيلات جدول محفوظة: لا تُقبل إلا بصيغة صحيحة (أعمدة مخفية أرقام 1..40، كثافة 0/1) */
  function cleanPref(p){
    if (!p || typeof p !== "object") return { h:[], d:0 };
    const h = Array.isArray(p.h) ? [...new Set(p.h.filter(n => Number.isInteger(n) && n >= 1 && n <= 40))].sort((a, b) => a - b) : [];
    return { h, d: p.d === 1 ? 1 : 0 };
  }
  /* رسالة عربية من حالة التحقق (ValidityState) */
  function msgFor(v, el){
    el = el || {};
    const type = String(el.type || "").toLowerCase();
    if (!v || v.valid) return "";
    if (v.valueMissing) return type === "checkbox" ? "يلزم تحديد هذا الخيار" : (el.tagName === "SELECT" || type === "radio") ? "اختر قيمة من القائمة" : "هذا الحقل مطلوب";
    if (v.badInput) return type === "number" ? "أدخل رقمًا صحيحًا" : type === "date" ? "أدخل تاريخًا صحيحًا" : "القيمة غير صالحة";
    if (v.typeMismatch) return type === "email" ? "أدخل بريدًا إلكترونيًا صحيحًا مثل name@example.com" : type === "url" ? "أدخل رابطًا صحيحًا يبدأ بـ https://" : "الصيغة غير صحيحة";
    if (v.tooShort) return `أدخل ${el.minLength} أحرف على الأقل (الحالي ${String(el.value || "").length})`;
    if (v.tooLong) return `الحد الأقصى ${el.maxLength} حرفًا`;
    if (v.rangeUnderflow) return `القيمة يجب ألا تقل عن ${el.min}`;
    if (v.rangeOverflow) return `القيمة يجب ألا تزيد على ${el.max}`;
    if (v.patternMismatch) return el.title ? `الصيغة غير صحيحة: ${el.title}` : type === "tel" ? "أدخل رقم هاتف صحيحًا" : "الصيغة غير صحيحة";
    /* stepMismatch وحده لا يُعدّ خطأ: قيم مخزنة مثل 20.5 في حقل رقمي بلا step يجب ألا تمنع الحفظ */
    return v.customError ? (el.validationMessage || "القيمة غير صالحة") : "";
  }
  /* هل المسودة صالحة للاستعادة: حديثة ومختلفة عن القيم الحالية */
  const DRAFT_TTL = 3 * 864e5;
  function draftUsable(d, cur, now){
    if (!d || typeof d !== "object" || !d.v || typeof d.v !== "object" || !(now - (+d.at || 0) < DRAFT_TTL)) return false;
    return Object.keys(d.v).some(k => k in cur && String(cur[k]) !== String(d.v[k]));
  }
  return { sortKey, cmpKeys, hash, cleanPref, msgFor, draftUsable, DRAFT_TTL, normDigits };
})();
if (typeof module !== "undefined") module.exports = TX240;

if (typeof window !== "undefined" && typeof document !== "undefined" && typeof MutationObserver !== "undefined") (() => {
  const P = "tx240:";
  /* مفتاح إيقاف طارئ على الجهاز: localStorage["tx240:off"]="1" */
  try { if (localStorage.getItem(P + "off") === "1") return; } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
  /* v248: المسودات وإعدادات الجداول بمفاتيح المستخدم والقسم (add248: LSP)؛ لا شيء قبل الدخول */
  const lsP = () => typeof LSP !== "undefined" && LSP.get ? LSP : null;
  const lsSc = k => k.startsWith("d:") ? "d" : "p";
  const lsGet = (k, d) => { const L = lsP(); return L ? L.get(lsSc(k), "tx240:" + k, d, k === "t" ? P + "t" : null) : d; };
  const lsSet = (k, v) => { const L = lsP(); if (L) L.set(lsSc(k), "tx240:" + k, v); };
  const lsDel = k => { const L = lsP(); if (L) L.del(lsSc(k), "tx240:" + k); };
  const say = m => { try { toast(m); } catch (_) { /* لا يُسجَّل فشل الإبلاغ نفسه حتى لا يتكرر */ } };
  const MQ = q => window.matchMedia ? window.matchMedia(q) : { matches:false, addEventListener(){} }, narrowMQ = MQ("(max-width:700px)"), tabletMQ = MQ("(min-width:701px) and (max-width:1100px)");
  /* الجوال: بطاقات دائمًا. اللوحي: حين يفيض الجدول عن مكانه فقط (يُقاس وهو جدول) */
  const asCards = t => narrowMQ.matches || tabletMQ.matches && (() => { t.classList.remove("tx-cards"); const w = t.parentElement; return !!w && w.clientWidth > 0 && t.scrollWidth > w.clientWidth + 2; })();
  const CLICK_ROW = "tr[data-open],tr[data-user],tr[data-tkp],tr[data-khid],tr[data-fri],tr[data-comm],tr[data-id]";
  const SKIP_CLS = /(^|[\s-])(grid|mtx|cal|bk|sr-grid)([\s-]|$)/;

  /* ---------------- الجداول ---------------- */
  /* إعدادات الجداول تُقرأ لكل مستخدم وقسم عند أول حاجة (لا عند تحميل الملف قبل الدخول) */
  let prefs0 = {}, prefsK = "";
  const PF = () => { const k = (typeof lsKey === "function" && lsKey("p", "tx240:t")) || ""; if (k !== prefsK) { prefsK = k; prefs0 = k ? lsGet("t", {}) : {};
      if (!prefs0 || typeof prefs0 !== "object" || Array.isArray(prefs0)) prefs0 = {}; } return prefs0; };
  const sortMem = new Map();             // مفتاح الجدول → {c, dir} (في الجلسة)
  const origOrder = new WeakMap();       // tbody → ترتيب الصفوف الأصلي (لإلغاء الترتيب)
  const info = new WeakMap();            // table → {key, heads, simple, sortable, cards}

  const viewName = () => { try { return S.view || ""; } catch (_) { return ""; } };
  function headRow(t){ const th = t.tHead; if (th && th.rows.length) return th.rows[th.rows.length - 1]; const r = t.rows[0]; return r && r.cells.length && [...r.cells].every(c => c.tagName === "TH") ? r : null; }
  function eligible(t){
    if (t.closest("[data-tx-off]") || t.parentElement?.closest("table")) return false;
    if (t.dataset.cards) return !!t.tHead;   /* v408: جدول عريض مركّب الرأس يعطي تسميات أعمدته بنفسه فيصير بطاقات على الجوال */
    if (SKIP_CLS.test(t.className || "") || t.closest(".cal,.cal-grid,#tr-card,.lt-b")) return false;
    return !!headRow(t);
  }
  function setup(t){
    const hr = headRow(t); const heads = [...hr.cells];
    const simple = t.tHead ? t.tHead.rows.length === 1 && heads.every(c => c.colSpan === 1 && c.rowSpan === 1) : false;
    const body = t.tBodies[0];
    const hasSpan = !!(body && body.querySelector("td[rowspan],th[rowspan]"));
    const editable = !!(body && body.querySelector("input,select,textarea,[contenteditable]"));
    const ownSort = !!t.querySelector("th[data-sort],th[aria-sort]");
    const texts = heads.map(h => h.textContent.replace(/\s+/g, " ").trim());
    const key = TX240.hash((t.closest("#drawer") ? "drawer" : viewName()) + "|" + (t.className || "") + "|" + texts.join("|"));
    const customMobile = t.classList.contains("cardify") || !!t.querySelector("td[data-l],td[data-label]");
    const I = { key, heads, texts, simple, sortable: simple && !hasSpan && !editable && !ownSort && !!body, cards: simple && !hasSpan && !customMobile && heads.length >= 3, inView: !!t.closest("#view") };
    if (t.dataset.cards) Object.assign(I, { texts:t.dataset.cards.split("|"), simple:false, sortable:false, cards:true });
    info.set(t, I);
    t.classList.add("tx"); t.dataset.tx = "1";
    const pf = TX240.cleanPref(PF()[key]);
    if (pf.h.length && I.simple) t.dataset.txh = pf.h.join(" ");
    if (pf.d) t.classList.add("tx-compact");
    if (I.sortable) heads.forEach((h, i) => { if (!texts[i]) return; h.classList.add("tx-s"); h.tabIndex = 0; h.setAttribute("aria-sort", "none"); h.title = "رتّب حسب «" + texts[i] + "»"; });
    if (I.inView && I.simple && heads.length >= 4) addColsBtn(t, I);
    refresh(t);
    const s = sortMem.get(key); if (s && I.sortable) applySort(t, s.c, s.dir, true);
  }
  /* يُعاد عند تغيّر صفوف الجدول: بطاقات الجوال، تركيز الصفوف القابلة للفتح، الحالة الفارغة، الرأس الثابت */
  function refresh(t){
    const I = info.get(t); if (!I) return; const body = t.tBodies[0];
    const real = body ? [...body.rows].filter(r => !r.classList.contains("tx-empty")) : [];
    if (body) { const e = body.querySelector("tr.tx-empty"); if (e && real.length) e.remove(); }
    if (!real.length) scheduleEmpty(t);
    const wrap = t.parentElement && t.parentElement.classList.contains("table-wrap") ? t.parentElement : null;
    if (wrap) wrap.classList.toggle("tx-tall", real.length > 14 && !t.closest("#drawer"));
    for (const r of t.querySelectorAll(CLICK_ROW)) if (!r.hasAttribute("tabindex")) r.tabIndex = 0;
    if (I.cards && asCards(t)) labelize(t, I, real);
  }
  function labelize(t, I, rows){
    t.classList.add("tx-cards");
    for (const r of rows) { let ci = 0; for (const c of r.cells) { const span = c.colSpan || 1; if (span === 1 && I.texts[ci] && !c.hasAttribute("data-label")) c.setAttribute("data-label", I.texts[ci]); else if (span > 1) c.classList.add("tx-span"); ci += span; } }
  }
  const emptyT = new WeakMap();
  function scheduleEmpty(t){
    if (emptyT.has(t)) return;
    emptyT.set(t, setTimeout(() => { emptyT.delete(t); if (!t.isConnected) return; let b = t.tBodies[0];
      if (b && [...b.rows].length) return;
      if ([t, t.closest(".table-wrap")].some(x => x?.nextElementSibling?.matches(".empty"))) return; /* للصفحة رسالتها: لا تتكرر */
      if (!b) b = t.createTBody();
      const r = document.createElement("tr"); r.className = "tx-empty";
      r.innerHTML = `<td colspan="${Math.max(1, info.get(t)?.heads.length || 1)}"><div class="tx-state">لا توجد بيانات للعرض</div></td>`;
      b.appendChild(r); obs.takeRecords(); }, 450));
  }
  function applySort(t, c, dir, silent){
    const I = info.get(t); const body = t.tBodies[0]; if (!I || !body) return;
    if (!origOrder.has(body) || origOrder.get(body).some(r => r.parentNode !== body) || origOrder.get(body).length !== body.rows.length) origOrder.set(body, [...body.rows]);
    let rows;
    if (dir === "none") rows = origOrder.get(body);
    else { const all = [...body.rows];
      if (all.some(r => r.cells.length !== I.heads.length && !r.classList.contains("tx-empty"))) { if (!silent) say("هذا الجدول فيه صفوف مجمّعة فلا يُرتّب"); return; }
      const ks = all.map((r, i) => { const cell = r.cells[c]; return [TX240.sortKey(cell?.dataset?.sort ?? cell?.querySelector?.("[data-sort]")?.dataset.sort ?? cell?.textContent), i, r]; });   /* v252: data-sort (ISO) يتقدّم على النص المعروض */
      ks.sort((a, b) => TX240.cmpKeys(a[0], b[0], dir) || a[1] - b[1]); rows = ks.map(x => x[2]); }
    const f = document.createDocumentFragment(); rows.forEach(r => f.appendChild(r)); body.appendChild(f);
    I.heads.forEach((h, i) => { if (h.classList.contains("tx-s")) h.setAttribute("aria-sort", i === c && dir !== "none" ? (dir === "asc" ? "ascending" : "descending") : "none"); });
    if (dir === "none") sortMem.delete(I.key); else sortMem.set(I.key, { c, dir });
    obs.takeRecords();
  }
  function onSortClick(th){
    const t = th.closest("table.tx"); const I = t && info.get(t); if (!I || !I.sortable) return;
    const c = I.heads.indexOf(th); if (c < 0) return;
    const cur = sortMem.get(I.key); const dir = !cur || cur.c !== c ? "asc" : cur.dir === "asc" ? "desc" : "none";
    applySort(t, c, dir);
  }
  function savePref(key, p){ const prefs = PF(); prefs[key] = p; const ks = Object.keys(prefs); if (ks.length > 200) delete prefs[ks[0]]; lsSet("t", prefs); }

  /* زر «الأعمدة»: في شريط أدوات الشاشة إن سبق اللوحة مباشرة، وإلا شريط صغير فوق الجدول */
  function addColsBtn(t, I){
    const wrap = t.parentElement?.classList.contains("table-wrap") ? t.parentElement : t;
    const panel = wrap.parentElement?.classList.contains("panel") && wrap.parentElement.firstElementChild === wrap ? wrap.parentElement : null;
    const tb = panel?.previousElementSibling?.classList.contains("toolbar") ? panel.previousElementSibling : null;
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn btn-ghost tx-colbtn"; b.setAttribute("aria-haspopup", "true"); b.setAttribute("aria-expanded", "false");
    b.title = "إظهار الأعمدة وكثافة العرض"; b.textContent = "الأعمدة";
    b._txTable = t;
    if (tb && !tb.querySelector(".tx-colbtn")) { const cnt = tb.querySelector(".count"); cnt ? tb.insertBefore(b, cnt) : tb.appendChild(b); }
    else if (wrap.previousElementSibling?.classList.contains("panel-h")) { b.classList.add("tx-inh"); wrap.previousElementSibling.appendChild(b); }   /* في سطر العنوان نفسه فلا يأخذ سطرًا وحده */
    else if (wrap.parentElement && !(wrap.previousElementSibling?.classList.contains("tx-bar"))) { const bar = document.createElement("div"); bar.className = "tx-bar"; bar.appendChild(b); wrap.parentElement.insertBefore(bar, wrap); }
    else return;
    obs.takeRecords();
  }
  let pop = null;
  function closePop(){ if (pop) { pop._btn?.setAttribute("aria-expanded", "false"); pop.remove(); pop = null; } }
  function openPop(btn){
    const t = btn._txTable; const I = t && info.get(t); if (!I || !t.isConnected) return;
    if (pop && pop._btn === btn) return closePop(); closePop();
    const pf = TX240.cleanPref(PF()[I.key]); const so = sortMem.get(I.key);
    pop = document.createElement("div"); pop.className = "tx-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "إعداد عرض الجدول"); pop._btn = btn;
    pop.innerHTML = `<b>الأعمدة الظاهرة</b><div class="tx-cols">${I.texts.map((x, i) => `<label><input type="checkbox" data-txc="${i + 1}"${pf.h.includes(i + 1) ? "" : " checked"}> ${x ? esc(x) : "عمود " + (i + 1)}</label>`).join("")}</div>
      <b>كثافة العرض</b><div class="tx-dens"><label><input type="radio" name="txd" value="0"${pf.d ? "" : " checked"}> مريحة</label><label><input type="radio" name="txd" value="1"${pf.d ? " checked" : ""}> مضغوطة</label></div>
      ${I.sortable ? `<b>الترتيب</b><select class="f" data-txsort><option value="">الترتيب الأصلي</option>${I.texts.map((x, i) => x ? `<option value="${i}:asc"${so && so.c === i && so.dir === "asc" ? " selected" : ""}>${esc(x)} تصاعديًا</option><option value="${i}:desc"${so && so.c === i && so.dir === "desc" ? " selected" : ""}>${esc(x)} تنازليًا</option>` : "").join("")}</select>` : ""}
      <button type="button" class="btn btn-ghost" data-txreset>إعادة الضبط</button>`;
    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect(); const w = pop.offsetWidth;
    /* على الجوال يبقى فوق شريط التبويب السفلي ويتمرر داخله */
    const room = window.innerHeight - (narrowMQ.matches ? 96 : 8); const top = Math.max(8, Math.min(room - Math.min(pop.offsetHeight, 260), r.bottom + 6));
    pop.style.top = top + "px"; pop.style.maxHeight = Math.max(220, room - top) + "px";
    pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + "px";
    btn.setAttribute("aria-expanded", "true");
    pop.addEventListener("change", ev => {
      const p = TX240.cleanPref(PF()[I.key]); const c = ev.target;
      if (c.dataset.txc) { const n = +c.dataset.txc;
        if (!c.checked && p.h.length >= I.heads.length - 1) { c.checked = true; return say("يجب أن يبقى عمود واحد ظاهر على الأقل"); }
        p.h = c.checked ? p.h.filter(x => x !== n) : p.h.concat(n); }
      if (c.matches("[data-txsort]")) { const [ci, dir] = c.value.split(":"); return applySort(t, c.value ? +ci : (sortMem.get(I.key)?.c ?? 0), c.value ? dir : "none"); }
      if (c.name === "txd") p.d = c.value === "1" ? 1 : 0;
      apply(p);
    });
    pop.querySelector("[data-txreset]").addEventListener("click", () => { apply({ h:[], d:0 }); pop.querySelectorAll("[data-txc]").forEach(x => x.checked = true); pop.querySelector('[name=txd][value="0"]').checked = true; if (sortMem.has(I.key)) applySort(t, sortMem.get(I.key).c, "none"); const ss = pop.querySelector("[data-txsort]"); if (ss) ss.value = ""; });
    function apply(p){ p = TX240.cleanPref(p); savePref(I.key, p);
      document.querySelectorAll("table.tx").forEach(x => { if (info.get(x)?.key !== I.key) return; if (p.h.length) x.dataset.txh = p.h.join(" "); else delete x.dataset.txh; x.classList.toggle("tx-compact", !!p.d); }); }
    pop.querySelector("input")?.focus();
  }

  /* ---------------- المراقبة ---------------- */
  const dirtyTables = new Set(); let queued = false, scanAll = true;
  function flush(){
    queued = false;
    if (scanAll) { scanAll = false; for (const t of document.querySelectorAll("table:not([data-tx])")) { t.dataset.tx = "0"; if (eligible(t)) { try { setup(t); } catch (e) { console.warn("tx240", e); } } } }
    for (const t of dirtyTables) if (t.isConnected && info.has(t)) { try { refresh(t); const s = sortMem.get(info.get(t).key); if (s && info.get(t).sortable) applySort(t, s.c, s.dir, true); } catch (e) { console.warn("tx240", e); } }
    dirtyTables.clear(); obs.takeRecords();
    markReq(); nameFilters(); formScan();
  }
  /* v715: كل فلتر بلا اسم يأخذ اسمه من خياره الأول («كل الجاليات») أو من نوعه، فيُقرأ بقارئ الشاشة في كل الشاشات */
  const FN = { date:"التاريخ", month:"الشهر", time:"الوقت", number:"العدد" };
  function nameFilters(){ for (const el of document.querySelectorAll("#view select:not([aria-label]),#view input:is([type=date],[type=month],[type=time],[type=number]):not([aria-label])")) if (!el.labels?.length && !el.closest("label")) el.setAttribute("aria-label", el.title || (el.tagName === "SELECT" ? el.options[0]?.text.trim() : FN[el.type]) || "فلتر"); }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(flush); } };
  const obs = new MutationObserver(recs => {
    for (const m of recs) {
      if (m.type !== "childList" || !m.addedNodes.length && !m.removedNodes.length) continue;
      const tg = m.target;
      if (tg.nodeType === 1 && (tg.tagName === "TBODY" || tg.tagName === "TABLE")) { const t = tg.closest("table.tx"); if (t) { dirtyTables.add(t); continue; } }
      for (const n of m.addedNodes) if (n.nodeType === 1 && (n.tagName === "TABLE" || n.firstElementChild && n.getElementsByTagName("table").length || n.tagName === "FORM" || n.tagName === "SELECT" || n.querySelector("input,select"))) { scanAll = true; break; }
    }
    /* في نفس نقطة المهام الدقيقة (قبل أول تخطيط للمحتوى الجديد) لا في إطار لاحق */
    if (scanAll || dirtyTables.size) { try { flush(); } catch (e) { console.warn("tx240", e); } }
  });
  obs.observe(document.body, { childList:true, subtree:true });
  /* الشاشات تُرسم عبر render() ثم يُفرض تخطيط فورًا (scrollTo في go)؛ نحسّن الجداول داخل render نفسها قبل أول تخطيط
     فلا يُعاد حساب جدول من 2000 صف مرتين. المراقب يبقى لما يُرسم خارجها (الدرج، التحميل اللاحق) */
  hookOn("render:post", () => { scanAll = true; flush(); }, "add240:tables");
  for (const q of [narrowMQ, tabletMQ]) q.addEventListener?.("change", () => { document.querySelectorAll("table.tx").forEach(t => { const I = info.get(t); if (!I) return;
    t.classList.remove("tx-cards"); refresh(t); }); obs.takeRecords(); });
  queue();

  document.addEventListener("click", ev => {
    const th = ev.target.closest("th.tx-s"); if (th) return onSortClick(th);
    const b = ev.target.closest(".tx-colbtn"); if (b) return openPop(b);
    if (pop && !pop.contains(ev.target)) closePop();
  });
  document.addEventListener("keydown", ev => {
    const el = ev.target;
    if (ev.key === "Escape" && pop) { const b = pop._btn; closePop(); b?.focus(); ev.stopPropagation(); return; }
    if (!(el instanceof Element)) return;
    if (el.matches("th.tx-s") && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); return onSortClick(el); }
    if (el.tagName === "TR" && el.closest("table.tx")) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); el.click(); }
      else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { let n = el; do { n = ev.key === "ArrowDown" ? n.nextElementSibling : n.previousElementSibling; } while (n && !n.hasAttribute("tabindex"));
        if (n) { ev.preventDefault(); n.focus(); } }
    }
  });
  window.addEventListener("resize", closePop); document.addEventListener("scroll", closePop, true);

  /* حالات موحّدة للشاشات الجديدة: TX.state("loading"|"empty"|"error", نص) */
  window.TX = Object.assign(window.TX || {}, {
    state(kind, msg){ const m = { loading:"جارٍ التحميل…", empty:"لا توجد بيانات للعرض", error:"تعذّر تحميل البيانات" }[kind] || "";
      return `<div class="tx-state is-${kind === "error" ? "err" : kind === "loading" ? "load" : "empty"}" role="${kind === "error" ? "alert" : "status"}">${esc(msg || m)}</div>`; },
    refresh(){ scanAll = true; queue(); }
  });

  /* ---------------- النماذج ---------------- */
  const FIELD = "input,select,textarea";
  /* سجل مركزي للحقول الإلزامية: مرآة لشروط دوال الحفظ القائمة (saveList/saveAct/saveNote والمهام والأسئلة)،
     يضع required على الحقل فيظهر تمييزه والتحقق الفوري دون تعديل أي شاشة. للإضافة: TX.REQ.push(selector) */
  const REQ = ["#drawer .drawer-b > .fld:first-child > [id^='l-']", "#f-comm", "#n-title", "#tk-title", "#q-body", "#q-ans", "#sa-t"];
  window.TX.REQ = REQ;
  function markReq(){ for (const sel of REQ) { let L; try { L = document.querySelectorAll(sel); } catch (_) { continue; } for (const el of L) if (el.matches(FIELD) && !el.required && !el.disabled) el.required = true; } }
  const isData = el => el.matches(FIELD) && !el.disabled && !["hidden","search","button","submit","reset","file","password","image"].includes((el.type || "").toLowerCase())
    && !el.closest("[data-tx-nodirty],.search,.tx-pop") && !el.hasAttribute("data-tx-nodirty") && !/^ابحث/.test(el.placeholder || "");
  const visible = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const touched = new WeakSet();
  const scopeOf = el => el.closest("#drawer") || el.closest("form") || null;
  const constrained = el => el.willValidate && (el.required || el.pattern || el.min || el.max || el.minLength > 0 || el.maxLength > 0 && el.maxLength < 524288 || ["email","url","number","tel","date"].includes(el.type));
  function showErr(el){
    const msg = TX240.msgFor(el.validity, el); const box = el.closest(".fld") || el.parentElement;
    let m = box && box.querySelector(":scope > .tx-msg");
    if (!msg) { if (m) m.remove(); if (el.getAttribute("aria-invalid") === "true") el.removeAttribute("aria-invalid"); return true; }
    el.setAttribute("aria-invalid", "true");
    if (!m && box) { m = document.createElement("span"); m.className = "tx-msg"; m.id = (el.id || "f" + Math.random().toString(36).slice(2, 8)) + "-txm"; box.appendChild(m);
      const d = (el.getAttribute("aria-describedby") || "").split(" ").filter(Boolean); if (!d.includes(m.id)) el.setAttribute("aria-describedby", d.concat(m.id).join(" ")); }
    if (m && m.textContent !== msg) m.textContent = msg;
    return false;
  }
  /* يتحقق من كل حقول النطاق الظاهرة؛ يعيد أول حقل خاطئ */
  function validateScope(sc){
    let first = null;
    for (const el of sc.querySelectorAll(FIELD)) { if (!el.willValidate || !visible(el) || !constrained(el)) continue; touched.add(el); if (!showErr(el) && !first) first = el; }
    return first;
  }
  function focusFirst(el){ try { el.scrollIntoView({ block:"center", behavior:"smooth" }); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } el.focus({ preventScroll:true }); if (!el.closest("#login")) say("يرجى تصحيح الحقول المظلّلة قبل الحفظ"); }
  document.addEventListener("focusout", ev => { const el = ev.target; if (el.matches?.(FIELD) && touched.has(el) && constrained(el)) showErr(el); }, true);
  document.addEventListener("input", ev => { const el = ev.target; if (!el.matches?.(FIELD)) return;
    if (ev.isTrusted) touched.add(el);
    if (el.getAttribute("aria-invalid") === "true" || el.closest(".fld")?.querySelector(":scope > .tx-msg")) showErr(el);
    if (ev.isTrusted && isData(el)) markDirty(el); }, true);
  document.addEventListener("change", ev => { const el = ev.target; if (ev.isTrusted && el.matches?.(FIELD) && isData(el)) { touched.add(el); markDirty(el); } }, true);
  /* حظر الحفظ عند وجود حقل خاطئ: يسبق معالجات الحفظ القائمة (التقاط على window) */
  window.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-save],button[type=submit]"); if (!b) return;
    const sc = b.closest("#drawer") || b.form || b.closest("form"); if (!sc) return;
    const bad = validateScope(sc);
    if (bad) { ev.preventDefault(); ev.stopImmediatePropagation(); focusFirst(bad); return; }
    saving = Date.now();
  }, true);
  window.addEventListener("submit", ev => {
    const f = ev.target; if (!(f instanceof HTMLFormElement) || f.closest("[data-tx-off]")) return;
    const bad = validateScope(f);
    if (bad) { ev.preventDefault(); ev.stopImmediatePropagation(); focusFirst(bad); return; }
    const st = stateOf(f); if (st) { st.dirty = false; drDel(st.key); }
  }, true);
  let invT = 0, invFirst = null;
  window.addEventListener("invalid", ev => { const el = ev.target; ev.preventDefault(); touched.add(el); showErr(el);
    if (!invFirst) invFirst = el; clearTimeout(invT); invT = setTimeout(() => { if (invFirst) focusFirst(invFirst); invFirst = null; }, 0); }, true);

  /* حالة كل نطاق نموذج (الدرج أو form): متسخ؟ ومفتاح المسودة */
  const states = new WeakMap(); let saving = 0;
  function fieldsOf(sc){ return [...sc.querySelectorAll(FIELD)].filter(el => isData(el) && (el.id || el.name)); }
  function snap(sc){ const v = {}; for (const el of fieldsOf(sc)) { const k = el.id || el.name; if (el.type === "checkbox") v[k] = el.checked ? "1" : ""; else if (el.type === "radio") { if (el.checked) v[k] = el.value; else if (!(k in v)) v[k] = ""; } else v[k] = el.value; } return v; }
  function keyOf(sc){ const ttl = sc.id === "drawer" ? (sc.querySelector(".drawer-h h3")?.textContent || "") : (sc.id || sc.className || "");
    return TX240.hash((sc.id === "drawer" ? "dr:" + ((typeof S !== "undefined" && S.form && [S.form.kind, S.form.conf?.ref, S.form.id ?? S.form.key ?? S.form.name ?? S.form.i].join("/")) || "") : "fm") + "|" + ttl + "|" + fieldsOf(sc).map(e => e.id || e.name).join(",")); }
  function stateOf(sc){ return sc && states.get(sc.id === "drawer" ? sc.firstElementChild || sc : sc); }
  /* الدرج يعاد بناؤه بكل فتح: نربط الحالة بأول عنصر فيه (رأس الدرج) فتسقط تلقائيًا بالفتح التالي */
  function ensure(sc){
    const anchor = sc.id === "drawer" ? sc.firstElementChild : sc; if (!anchor) return null;
    let st = states.get(anchor);
    if (!st) { const n = fieldsOf(sc).length; st = { dirty:false, key:keyOf(sc), long: n >= 6, t:0, base:snap(sc) }; states.set(anchor, st); }
    return st;
  }
  const drDel = k => { lsDel("d:" + k); TabVault.del(k); };
  function hasSaveBtn(sc){ return !!sc.querySelector("[data-save],button[type=submit],.btn-primary"); }
  /* المسودة هي ما غيّره الموظف وحده، ومع كل حقل بصمة قيمته الأصلية (o): إن غيّره زميل بعد ذلك لا تُعاد القيمة فوق تعديله */
  const changedOf = st => v => { const c = {}, o = {}; for (const [k, x] of Object.entries(v)) if (String(x) !== String(st.base[k] ?? "")) { c[k] = x; o[k] = TX240.hash(String(st.base[k] ?? "")); } return { v:c, o }; };
  document.addEventListener("focusin", ev => { const sc = ev.target instanceof Element && scopeOf(ev.target), st = sc && stateOf(sc); if (st && !st.dirty) st.base = snap(sc); });
  function markDirty(el){
    const sc = scopeOf(el); if (!sc || sc.closest("[data-tx-off]") || !hasSaveBtn(sc)) return;
    const st = ensure(sc); if (!st) return; st.dirty = true;
    clearTimeout(st.tv); st.tv = setTimeout(() => { if (sc.isConnected && st.dirty) void TabVault.put(st.key, sc.querySelector(".drawer-h h3")?.textContent || "", changedOf(st)(snap(sc))); }, 500);   /* كل الحقول، مشفّرة في هذه الصفحة وحدها */
    if (st.long) { clearTimeout(st.t); st.t = setTimeout(() => { if (!sc.isConnected || !st.dirty) return; const v = safeSnap(sc), c = v && changedOf(st)(v), raw = v && snap(sc); if (c) for (const k of Object.keys(c.v)) if (v[k] !== raw[k]) { delete c.v[k]; delete c.o[k]; } if (c && Object.keys(c.v).length) lsSet("d:" + st.key, { at:Date.now(), ...c }); else lsDel("d:" + st.key); pruneDrafts(); }, 700); }
  }
  /* v248: لا مسودة لنماذج المكافآت والبنوك والمستخدمين، ولا حقول محظورة (الآيبان، المدني، الهاتف، البريد، المبالغ، كلمات المرور) */
  function safeSnap(sc){ if (typeof LSP === "undefined" || !LSP.scrubDraft) return null;
    const lab = el => (el.labels?.[0]?.textContent || el.closest("label")?.textContent || el.getAttribute("aria-label") || el.placeholder || "").trim().slice(0, 80);
    const fields = fieldsOf(sc).map(el => ({ k: el.id || el.name, type: el.type || "", ac: el.getAttribute("autocomplete") || "", im: el.getAttribute("inputmode") || "", label: lab(el) }));
    const title = sc.id === "drawer" ? (sc.querySelector(".drawer-h h3")?.textContent || "") : (sc.getAttribute("aria-label") || sc.id || "");
    return LSP.scrubDraft({ title, view: (typeof S !== "undefined" && S.view) || "", fields }, snap(sc)); }
  function pruneDrafts(){ try { const pre = typeof LSP !== "undefined" && LSP.prefix ? LSP.prefix("d", "tx240:d:") : null; if (!pre) return;
    const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(pre)) ks.push(k); }
    const now = Date.now(); const items = ks.map(k => { let at = 0; try { const x = JSON.parse(localStorage.getItem(k)); at = +(x.v && x.v.at) || +x._t || 0; } catch (_) { /* قيمة محفوظة تالفة: تبقى القيمة الافتراضية */ } return [k, at]; });
    items.forEach(([k, at]) => { if (!(now - at < TX240.DRAFT_TTL)) localStorage.removeItem(k); });
    items.filter(([, at]) => now - at < TX240.DRAFT_TTL).sort((a, b) => b[1] - a[1]).slice(30).forEach(([k]) => localStorage.removeItem(k)); } catch (_) { /* قيمة محفوظة تالفة: تبقى القيمة الافتراضية */ } }
  pruneDrafts();
  /* عرض المسودة للاستعادة: كاملة من خزنة الصفحة بعد التحديث (وفيها الحقول الحساسة)، وإلا من مسودة الجهاز للنماذج الطويلة */
  function formScan(){
    const scopes = []; const d = document.getElementById("drawer"); if (d && !d.hidden && d.firstElementChild) scopes.push(d);
    document.querySelectorAll("#view form").forEach(f => scopes.push(f));
    for (const sc of scopes) {
      if (sc.closest("[data-tx-off]") || !hasSaveBtn(sc)) continue;
      const st = ensure(sc); if (!st || st.offered) continue; st.offered = true;
      void TabVault.get(st.key).then(full => { if (sc.isConnected && !st.dirty && stateOf(sc) === st) offerDraft(sc, st, full); });
    }
  }
  function offerDraft(sc, st, full){
    const cur = snap(sc); let dr = full;
    if (!TX240.draftUsable(dr, cur, Date.now())) { if (full) TabVault.del(st.key); dr = st.long ? lsGet("d:" + st.key, null) : null; }
    if (!TX240.draftUsable(dr, cur, Date.now())) { if (dr) drDel(st.key); return; }
    const moved = Object.keys(dr.v).filter(k => dr.o?.[k] !== undefined && k in cur && dr.o[k] !== TX240.hash(String(cur[k])) && String(cur[k]) !== String(dr.v[k]));
    const bar = document.createElement("div"); bar.className = "tx-draft"; bar.setAttribute("role", "status");
    bar.innerHTML = `<span>توجد مسودة غير محفوظة لهذا النموذج (${arAgo(+dr.at)}).${moved.length ? ` غيّر زميلك ${esc(arCount(moved.length, "حقل", { acc:1 }))} منها بعدك، فيبقى تعديله.` : ""}</span><button type="button" class="btn btn-primary" data-txdraft="1">استعادة</button><button type="button" class="btn btn-ghost" data-txdraft="0">تجاهل</button>`;
    const host = sc.id === "drawer" ? sc.querySelector(".drawer-b") || sc : sc; host.insertBefore(bar, host.firstChild);
    bar.addEventListener("click", ev => { const b = ev.target.closest("[data-txdraft]"); if (!b) return;
      if (b.dataset.txdraft === "1") { for (const el of fieldsOf(sc)) { const k = el.id || el.name; if (!(k in dr.v) || moved.includes(k)) continue;
          if (el.type === "checkbox") el.checked = dr.v[k] === "1"; else if (el.type === "radio") el.checked = el.value === dr.v[k]; else el.value = dr.v[k];
          el.dispatchEvent(new Event("input", { bubbles:true })); el.dispatchEvent(new Event("change", { bubbles:true })); }
        st.dirty = true; say("استُعيدت المسودة؛ راجعها ثم احفظ"); }
      else drDel(st.key);
      bar.remove(); obs.takeRecords(); });
    obs.takeRecords();
  }
  /* تأكيد قبل الإغلاق بتعديلات غير محفوظة: يعترض طرق الإغلاق التي يبدؤها المستخدم فقط (× وإلغاء والخلفية وEsc)،
     ولا يعترض الإغلاق البرمجي بعد الحفظ الناجح */
  const drawerDirty = () => { const d = document.getElementById("drawer"); if (!d || d.hidden) return null; const st = stateOf(d); return st && st.dirty ? st : null; };
  /* v253 UX-01: نافذة تأكيد داخل الواجهة (غير متزامنة): يُوقَف الحدث دائمًا، وعند الموافقة يُمسح «غير محفوظ» ثم يُعاد الإجراء نفسه */
  const ASK_CLOSE = { title:"تجاهل التعديلات غير المحفوظة؟", ok:"إغلاق وتجاهلها", cancel:"متابعة التعديل", danger:true };
  function guard(ev, redo){
    if (typeof uiConfirmOpen === "function" && uiConfirmOpen()) return;
    const st = drawerDirty(); if (!st) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    uiConfirm("لديك تعديلات غير محفوظة في هذا النموذج.", ASK_CLOSE).then(ok => { if (!ok) return; st.dirty = false; drDel(st.key); redo(); });
  }
  window.addEventListener("click", ev => { const t = ev.target; if (!(t instanceof Element)) return;
    if (t.id === "scrim" || t.closest("#drawer [data-close]")) { const el = t.id === "scrim" ? t : t.closest("#drawer [data-close]"); guard(ev, () => el.click()); }
    else if (t.closest("[data-nav],[data-go]") && !t.closest("#drawer")) { const f = [...document.querySelectorAll("#view form")].find(x => stateOf(x)?.dirty);
      if (f) { ev.preventDefault(); ev.stopImmediatePropagation(); const el = t.closest("[data-nav],[data-go]");
        uiConfirm("لديك تعديلات غير محفوظة في هذه الصفحة.", { ...ASK_CLOSE, title:"الانتقال وتجاهل التعديلات؟", ok:"انتقال وتجاهلها" }).then(ok => { if (!ok) return; const st = stateOf(f); st.dirty = false; drDel(st.key); el.click(); }); } } }, true);
  window.addEventListener("keydown", ev => { if (ev.key === "Escape" && !pop) guard(ev, () => closeDrawer()); }, true);
  window.addEventListener("beforeunload", ev => { if (UPD.go) return; /* التحديث الإجباري بلا سؤال، وما كُتب محفوظ في الخزنة */ if (drawerDirty() || [...document.querySelectorAll("#view form")].some(x => stateOf(x)?.dirty)) { ev.preventDefault(); ev.returnValue = ""; } });
  /* الإغلاق البرمجي (بعد الحفظ) يمسح مسودة النموذج */
  if (typeof closeDrawer === "function") { const _cd240 = closeDrawer; closeDrawer = function(){ const d = document.getElementById("drawer"); const st = d && stateOf(d);
    if (st) { clearTimeout(st.t); if (st.dirty && Date.now() - saving < 15000) drDel(st.key); st.dirty = false; } return _cd240.apply(this, arguments); }; }
})();

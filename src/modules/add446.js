/* add446 (21/12/2026، شكوى يوسف: لوحة المفاتيح تختفي مع كل حرف في بحث الخطباء وقاعدة بياناتهم، وزر البحث لا يبحث).
   قاعدة عامة لكل خانات الكتابة في الصفحة: أي رسم للصفحة أثناء الكتابة يُبنى في نسخة مخفية، ثم يُنقل كل ما تغيّر
   ما عدا الخانة المكتوب فيها وما يحتويها، فلا تُستبدل ولا تفقد التركيز ولا تُغلق لوحة المفاتيح. وزر «بحث/إدخال» يُظهر النتائج. */
function morph446(o, n, a, root){ if (o === a) return true; if (!o.contains(a) || o.nodeName !== n.nodeName) return false;
  if (!root && o.attributes && n.attributes) { [...o.attributes].forEach(x => { if (!n.hasAttribute(x.name)) o.removeAttribute(x.name); }); [...n.attributes].forEach(x => { if (o.getAttribute(x.name) !== x.value) o.setAttribute(x.name, x.value); }); }
  const oc = [...o.childNodes], nc = [...n.childNodes], k = oc.findIndex(c => c.contains(a)); if (!nc[k] || nc[k].nodeName !== oc[k].nodeName) return false;
  if (!morph446(oc[k], nc[k], a)) return false;
  oc.forEach((c, i) => { if (i !== k) { if (nc[i]) c.replaceWith(nc[i]); else c.remove(); } }); nc.slice(oc.length).forEach(x => o.appendChild(x)); return true; }
const R446 = { busy:false };
/* v664 (أمر يوسف: بلا ومضات ولا قفزات): رسم في الخلفية (تحديث حي أو مزامنة، بلا لمسة قريبة من المستخدم) والشاشة نفسها مفتوحة:
   تُبنى النسخة الجديدة خارج النظر ثم لا يُبدَّل على الشاشة إلا ما اختلف. ما لم يتغيّر يبقى عنصره نفسه: لا وميض ولا قفزة ولا إغلاق لما فتحه المستخدم. رسم المستخدم نفسه (نقر أو كتابة) كما هو. */
for (const e of ["pointerdown", "pointerup", "keydown", "input", "change", "click"]) addEventListener(e, () => { R446.at = performance.now(); }, { capture:true, passive:true });
const quiet446 = v => !R446.busy && !!v?.__b && R446.view === S.view && R446.comm === S.comm && S.got.size >= 7 && !S.focus && performance.now() - (R446.at || 0) > 1200 && !v.contains(document.activeElement) && !v.querySelector(":scope > .loading,canvas,iframe,video,.leaflet-container");
const SOLID446 = /^(INPUT|TEXTAREA|SELECT|BUTTON|SVG|TABLE|AUDIO|IMG|P|H[1-6])$/i;
function sync446(o, n){ const O = o.matches?.("input,textarea,select") ? [o] : [...(o.querySelectorAll?.("input,textarea,select") || [])], N = n.matches?.("input,textarea,select") ? [n] : [...(n.querySelectorAll?.("input,textarea,select") || [])];
  O.forEach((x, i) => { const y = N[i]; if (!y || x.type === "file") return; if (x.checked !== y.checked) x.checked = y.checked; if (x.value !== y.value) x.value = y.value; }); }
/* الأصل: نسخة من الصفحة كما بناها الكود قبل اللمسات اللاحقة (ألوان الحالات، ترتيب الأعمدة، علامات الشرح). المقارنة أصل بأصل، وكل عنصر في الأصل يعرف نظيره على الشاشة */
function base446(live){ const b = live.cloneNode(true), W = [[live, b]]; for (let k = 0; k < W.length; k++) { const [x, c] = W[k]; x.__b = c; c.__l = x; let y = x.firstChild, d = c.firstChild; while (y) { W.push([y, d]); y = y.nextSibling; d = d.nextSibling; } } }
const attrs446 = (x, y) => x.attributes.length === y.attributes.length && [...x.attributes].every(t => y.getAttribute(t.name) === t.value);
/* المتطابق من أول القائمة وآخرها يبقى كما هو، فإضافة صف لا تُبدّل بقية الصفوف. والعنصر الذي تغيّرت صفاته يُستبدل كاملًا مع ما رُبط به. false: تعذّر التطابق فيُستبدل الأب */
function diff446(o, n){ const O = [...o.__b.childNodes], N = [...n.childNodes]; if (O.some(c => c.__l?.parentNode !== o)) return false;
  const twin446 = (c, y) => { if (!c.isEqualNode(y)) return false; if (y.nodeType === 1) sync446(c.__l, y); return true; };
  o.__b = n.__b; o.__b.__l = o; const keep = (c, y) => { const x = c.__l; x.__b = c; const b = y.__b; b.replaceWith(c); };
  while (O.length && N.length && twin446(O[0], N[0])) keep(O.shift(), N.shift()); let end = null; while (O.length && N.length && twin446(O.at(-1), N.at(-1))) { const c = O.pop(); end = c.__l; keep(c, N.pop()); }
  if (O.length !== N.length) [...o.childNodes].forEach(x => { if (!x.__b) x.remove(); });   // إضافة لاحقة قد يحملها البناء الجديد، ووحدتها تعيدها إن لزم
  N.forEach((y, i) => { const c = O[i], x = c?.__l; if (!c) return void o.insertBefore(y, end); if (twin446(c, y)) return keep(c, y);
    if (x.nodeName === "DETAILS" && x.open && y.nodeName === "DETAILS") y.open = true;
    if (x.nodeType !== 1 || x.nodeName !== y.nodeName || SOLID446.test(x.nodeName) || !c.childElementCount || !y.childElementCount || !attrs446(c, y) || !diff446(x, y)) x.replaceWith(y); });
  O.slice(N.length).forEach(c => c.__l.remove()); return true; }
/* أثناء البناء خارج النظر: كل بحث في المستند يرى النسخة الجديدة وحدها، لا المعروضة */
function build446(v, draw){ const D = document, all = D.querySelectorAll, one = D.querySelector, away446 = x => !v.contains(x), pick446 = s => { const f = one.call(D, s); if (!f || away446(f)) return f; for (const x of all.call(D, s)) if (away446(x)) return x; return null; };
  D.querySelectorAll = s => [...all.call(D, s)].filter(away446); D.querySelector = pick446; D.getElementById = id => pick446("#" + CSS.escape(id));
  try { return draw(); } finally { delete D.querySelectorAll; delete D.querySelector; delete D.getElementById; } }
/* v715: موضع الصفحة وعرضها يُعرفان من المتصفح حين يتغيران، بلا قياس قسري يعيد ترتيب الصفحة كلها قبل كل رسم */
const B446 = { x:0, w:0 }, seen446 = new ResizeObserver(L => { const r = L[0].target; B446.w = r.offsetWidth; B446.x = r.getBoundingClientRect().left; });
function patch446(v, draw){ if (!B446.w) { seen446.observe(v); B446.x = v.getBoundingClientRect().left; B446.w = v.offsetWidth; } R446.busy = true; v.id = "view-live"; const t = document.createElement("section"); t.className = v.className; t.id = "view"; t.setAttribute("aria-hidden", "true"); t.style.cssText = `position:fixed;top:0;left:${B446.x}px;width:${B446.w}px;height:0;overflow:hidden;visibility:hidden;pointer-events:none`; v.after(t); let out;
  try { out = build446(v, draw); } finally { t.remove(); v.id = "view"; R446.busy = false; }
  if (S.view === R446.view) { base446(t); if (diff446(v, t)) return out; }
  v.replaceChildren(...t.childNodes); R446.view = S.view; base446(v); return out; }
/* الإقلاع: كل جدول يصل كان يرسم الرئيسية كاملة (نحو 16 مرة). ما دام المستخدم لم يلمس الصفحة تُجمع الرسمات المتتالية في رسمة واحدة */
for (const e of ["pointerdown", "keydown", "wheel"]) addEventListener(e, () => { R446.used = true; }, { once:true, capture:true, passive:true });
const boot446 = () => !R446.used && R446.home && S.view === "home" && document.body.dataset.view === "home" && performance.now() < 2e4;
function render(){ const a = document.activeElement, v = $("#view");
  if (boot446() && !R446.now) { R446.t ||= setTimeout(() => { R446.t = 0; R446.now = true; try { render(); } finally { R446.now = false; } }, 300); return; }
  clearTimeout(R446.t); R446.t = 0; if (S.view === "home" && S.got.size >= 7) R446.home = true;
  if (quiet446(v)) return patch446(v, () => renderNow());
  R446.view = S.view; R446.comm = S.comm; if (v) v.__b = null;
  if (R446.busy || !a || !/^(INPUT|TEXTAREA)$/.test(a.tagName) || /^(checkbox|radio|file|button|submit)$/.test(a.type || "") || !v?.contains(a) || !a.id) { const out = renderNow(); if (!R446.busy && v && S.got.size >= 7) { R446.view = S.view; base446(v); } return out; }
  R446.busy = true; const val = a.value, ss = a.selectionStart, se = a.selectionEnd; v.id = "view-live"; const t = document.createElement("section"); t.className = v.className; t.id = "view"; t.hidden = true; v.after(t); let out;
  try { out = build446(v, () => renderNow()); } finally { t.remove(); v.id = "view"; R446.busy = false; }
  if (!morph446(v, t, a, true)) { v.replaceChildren(...t.childNodes); const b = document.getElementById(a.id); if (b) { b.value = val; b.focus(); } return out; }
  if (a.value !== val) a.value = val; if (document.activeElement !== a) a.focus({ preventScroll:true }); try { a.setSelectionRange(ss, se); } catch (e) { /* خانة بلا مؤشر (مثل البريد): لا أثر */ }
  return out; }
/* «بحث» في لوحة مفاتيح الجوال أو Enter: نتائج فورية وإغلاق اللوحة لرؤيتها */
document.addEventListener("keydown", ev => { const el = ev.target; if (ev.key !== "Enter" || el.tagName !== "INPUT" || !$("#view")?.contains(el) || el.closest("form")) return;
  if (!(el.dataset?.fk || el.type === "search" || /q$/.test(el.id || ""))) return; ev.preventDefault(); if (el.dataset?.fk) S.f[el.dataset.fk] = el.value; el.dispatchEvent(new Event("input", { bubbles:true })); setTimeout(() => { render(); el.blur(); }, 0); });

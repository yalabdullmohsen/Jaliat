/* add446 (21/12/2026، شكوى يوسف: لوحة المفاتيح تختفي مع كل حرف في بحث الخطباء وقاعدة بياناتهم، وزر البحث لا يبحث).
   قاعدة عامة لكل خانات الكتابة في الصفحة: أي رسم للصفحة أثناء الكتابة يُبنى في نسخة مخفية، ثم يُنقل كل ما تغيّر
   ما عدا الخانة المكتوب فيها وما يحتويها، فلا تُستبدل ولا تفقد التركيز ولا تُغلق لوحة المفاتيح. وزر «بحث/إدخال» يُظهر النتائج. */
function morph446(o, n, a, root){ if (o === a) return true; if (!o.contains(a) || o.nodeName !== n.nodeName) return false;
  if (!root && o.attributes && n.attributes) { [...o.attributes].forEach(x => { if (!n.hasAttribute(x.name)) o.removeAttribute(x.name); }); [...n.attributes].forEach(x => { if (o.getAttribute(x.name) !== x.value) o.setAttribute(x.name, x.value); }); }
  const oc = [...o.childNodes], nc = [...n.childNodes], k = oc.findIndex(c => c.contains(a)); if (!nc[k] || nc[k].nodeName !== oc[k].nodeName) return false;
  if (!morph446(oc[k], nc[k], a)) return false;
  oc.forEach((c, i) => { if (i !== k) { if (nc[i]) c.replaceWith(nc[i]); else c.remove(); } }); nc.slice(oc.length).forEach(x => o.appendChild(x)); return true; }
const R446 = { busy:false };
const _render446 = render;
/* الإقلاع: كل جدول يصل كان يرسم الرئيسية كاملة (نحو 16 مرة). ما دام المستخدم لم يلمس الصفحة تُجمع الرسمات المتتالية في رسمة واحدة */
for (const e of ["pointerdown", "keydown", "wheel"]) addEventListener(e, () => { R446.used = true; }, { once:true, capture:true, passive:true });
const boot446 = () => !R446.used && R446.home && S.view === "home" && document.body.dataset.view === "home" && performance.now() < 2e4;
render = function(){ const a = document.activeElement, v = $("#view");
  if (boot446() && !R446.now) { R446.t ||= setTimeout(() => { R446.t = 0; R446.now = true; try { render(); } finally { R446.now = false; } }, 150); return; }
  clearTimeout(R446.t); R446.t = 0; if (S.view === "home" && S.got.size >= 7) R446.home = true;
  if (R446.busy || !a || !/^(INPUT|TEXTAREA)$/.test(a.tagName) || /^(checkbox|radio|file|button|submit)$/.test(a.type || "") || !v?.contains(a) || !a.id) return _render446.apply(this, arguments);
  R446.busy = true; const val = a.value, ss = a.selectionStart, se = a.selectionEnd; v.id = "view-live"; const t = document.createElement("section"); t.className = v.className; t.id = "view"; t.hidden = true; v.after(t); let out;
  try { out = _render446.apply(this, arguments); } finally { t.remove(); v.id = "view"; R446.busy = false; }
  if (!morph446(v, t, a, true)) { v.replaceChildren(...t.childNodes); const b = document.getElementById(a.id); if (b) { b.value = val; b.focus(); } return out; }
  if (a.value !== val) a.value = val; if (document.activeElement !== a) a.focus({ preventScroll:true }); try { a.setSelectionRange(ss, se); } catch (e) { /* خانة بلا مؤشر (مثل البريد): لا أثر */ }
  return out; };
/* «بحث» في لوحة مفاتيح الجوال أو Enter: نتائج فورية وإغلاق اللوحة لرؤيتها */
document.addEventListener("keydown", ev => { const el = ev.target; if (ev.key !== "Enter" || el.tagName !== "INPUT" || !$("#view")?.contains(el) || el.closest("form")) return;
  if (!(el.dataset?.fk || el.type === "search" || /q$/.test(el.id || ""))) return; ev.preventDefault(); if (el.dataset?.fk) S.f[el.dataset.fk] = el.value; el.dispatchEvent(new Event("input", { bubbles:true })); setTimeout(() => { render(); el.blur(); }, 0); });

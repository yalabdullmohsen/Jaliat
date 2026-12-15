/* ================= v379 (طلب يوسف 15/12/2026): كل موظف يرتّب قائمته بيده =================
   «ترتيب القائمة» أسفل القائمة الجانبية ولوحة الأوامر: سحب أو سهمان لترتيب الصفحات والمجموعات، ونجمة تنقل الصفحة إلى «الأكثر استخدامًا» أو تعيدها.
   يُحفظ في notif_prefs.nav لصاحبه فقط فيتبعه على كل جهاز، ونسخة محلية للفتح السريع. لا يظهر للموظف ما ليس من صلاحيته،
   وأي صفحة جديدة تُضاف لاحقًا تأتي في آخر مجموعتها. الشكل: { top:[صفحات], g:[مجموعات], o:{ مجموعة:[صفحات] } }. */
const NO351 = { cfg:null, d:null, top0:NAV339_TOP.slice(), g0:NAV230.map(x => x[0]) };
const no351Key = () => "navord:" + (S.me?.id || "");
const no351Of = b => b.dataset.nav || "wq-ext";
const no351Arr = x => Array.isArray(x) ? [...new Set(x.filter(k => typeof k === "string" && k.length < 40))] : [];
function no351Clean(c){ if (!c || typeof c !== "object" || (!c.top && !c.g && !c.o)) return null;
  return { top:Array.isArray(c.top) ? no351Arr(c.top) : null, g:no351Arr(c.g).filter(k => NO351.g0.includes(k)), o:Object.fromEntries(Object.entries(c.o || {}).filter(([g]) => NO351.g0.includes(g)).map(([g, L]) => [g, no351Arr(L)])) }; }
function no351Set(c){ NO351.cfg = no351Clean(c); const top = NO351.cfg?.top || NO351.top0, g = NO351.cfg?.g?.length ? NO351.cfg.g : NO351.g0;
  NAV339_TOP.splice(0, NAV339_TOP.length, ...top);
  const at = k => { const i = g.indexOf(k); return i < 0 ? 50 + NO351.g0.indexOf(k) : i; };
  NAV230.sort((a, b) => at(a[0]) - at(b[0])); }
function no351Apply(){ if (!$("#nav")) return; nav230(); nav339(); nvRun(); }
const _nvLayout351 = nvLayout;
nvLayout = function(){ _nvLayout351.apply(this, arguments); const nav = $("#nav"), o = NO351.cfg?.o; if (!nav) return;
  if (o) for (const [g, L] of Object.entries(o)) { const box = nav.querySelector(`.ng230[data-g="n230-${g}"] > .ng-b`); if (!box || !L.length) continue;
    box.querySelectorAll(":scope > button[data-nav], :scope > button[data-ext]").forEach(b => { const i = L.indexOf(no351Of(b)); b.classList.remove("nv-2"); b.style.order = String(i < 0 ? 80 : i); });
    const more = box.querySelector(":scope > .nv-more"); if (more) more.hidden = true; }
  no351Btn(nav); };
function no351Btn(nav){ let b = nav.querySelector(":scope > .no351-b"); if (!b) { b = document.createElement("button"); b.type = "button"; b.className = "no351-b"; b.dataset.navord = "";
    b.innerHTML = `<svg aria-hidden="true"><use href="#i-menu"/></svg><span>ترتيب القائمة</span>`; }
  if (nav.lastElementChild !== b) nav.appendChild(b); }

/* التحميل: النسخة المحلية فورًا، ثم المحفوظ في الحساب */
const _loadPrefs351 = loadPrefs;
loadPrefs = async function(){ await _loadPrefs351.apply(this, arguments); const c = no351Clean(S.prefs?.nav);
  if (JSON.stringify(c) !== JSON.stringify(NO351.cfg)) { no351Set(c); no351Apply(); } if (c) LS.set(no351Key(), c); else { try { localStorage.removeItem(no351Key()); } catch (_) { /* بلا تخزين محلي */ } } };
const _start351 = start;
start = async function(session){ try { const id = session?.user?.id; if (id) no351Set(LS.get("navord:" + id, null)); } catch (e) { logErr("add351:boot", e); } return _start351.apply(this, arguments); };

/* ---------- نافذة الترتيب ---------- */
const no351Shown = b => !b.hidden && !b.matches(".vg-off,.nv339-off") && !(b.classList.contains("admin-only") && !S.admin);
function no351Label(b){ const c = b.cloneNode(true); c.querySelectorAll(".nb,svg,.chip,i").forEach(x => x.remove()); return c.textContent.trim(); }
function no351Read(){ const nav = $("#nav"), d = { names:{}, icons:{}, home:{}, top:[], g:NAV230.map(x => x[0]), o:{} };
  const take = (box, g) => [...(box?.querySelectorAll(":scope > button[data-nav], :scope > button[data-ext]") || [])].filter(no351Shown).sort((a, b) => (+a.style.order || 0) - (+b.style.order || 0)).map(b => { const k = no351Of(b);
    d.names[k] = no351Label(b); d.icons[k] = b.querySelector("use")?.getAttribute("href") || "#i-list"; d.home[k] = g || NAV230_OF[k] || (k === "wq-ext" ? "msgs" : "work"); return k; });
  d.top = take(nav.querySelector(".ng339-b"), ""); for (const g of d.g) d.o[g] = take(nav.querySelector(`.ng230[data-g="n230-${g}"] > .ng-b`), g);
  return d; }
function no351Row(k, g, i, n){ const d = NO351.d, nm = d.names[k] || k, top = g === "top";
  return `<li class="no351-r" data-nok="${esc(k)}" data-nog="${esc(g)}"><button type="button" class="no351-h" data-nodrag aria-label="${esc("اسحب لترتيب " + nm)}"><svg aria-hidden="true"><use href="#i-menu"/></svg></button>
    <svg class="no351-i" aria-hidden="true"><use href="${esc(d.icons[k])}"/></svg><span class="no351-n">${esc(nm)}</span>
    <button type="button" class="no351-s${top ? " on" : ""}" data-nostar aria-pressed="${top}" title="${top ? "إعادتها إلى مجموعتها" : "نقلها إلى الأكثر استخدامًا"}" aria-label="${esc((top ? "إعادة " : "تثبيت ") + nm)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg></button>
    <button type="button" class="no351-m" data-nomv="-1"${i ? "" : " disabled"} aria-label="${esc("تقديم " + nm)}"><svg class="up" aria-hidden="true"><use href="#i-chev"/></svg></button><button type="button" class="no351-m" data-nomv="1"${i < n - 1 ? "" : " disabled"} aria-label="${esc("تأخير " + nm)}"><svg class="dn" aria-hidden="true"><use href="#i-chev"/></svg></button></li>`; }
function no351Body(){ const d = NO351.d, T = Object.fromEntries(NAV230.map(x => [x[0], x[1]]));
  const sec = (g, title, L, i, n) => `<section class="no351-g" data-nosec="${esc(g)}"><div class="no351-gh"><h3>${esc(title)}</h3>${g === "top" ? `<span class="s">تظهر أول القائمة</span>` : `<button type="button" class="no351-m" data-nogmv="-1"${i ? "" : " disabled"} aria-label="${esc("تقديم مجموعة " + title)}"><svg class="up" aria-hidden="true"><use href="#i-chev"/></svg></button><button type="button" class="no351-m" data-nogmv="1"${i < n - 1 ? "" : " disabled"} aria-label="${esc("تأخير مجموعة " + title)}"><svg class="dn" aria-hidden="true"><use href="#i-chev"/></svg></button>`}</div>
    <ul class="no351-l">${L.map((k, j) => no351Row(k, g, j, L.length)).join("") || `<li class="no351-e">اضغط النجمة بجانب أي صفحة لتظهر هنا</li>`}</ul></section>`;
  const G = d.g.filter(g => d.o[g].length);
  return `<p class="hint">اسحب الصفحة من يمينها أو استعمل السهمين. النجمة تنقل الصفحة إلى «الأكثر استخدامًا». الترتيب لك وحدك ويتبعك على كل أجهزتك.</p>` + [sec("top", "الأكثر استخدامًا", d.top, 0, 1), ...G.map((g, i) => sec(g, T[g], d.o[g], i, G.length))].join(""); }
function no351Paint(focus){ const b = $("#drawer .drawer-b"); if (!b || S.form?.kind !== "navord") return; const y = b.scrollTop; b.innerHTML = no351Body(); b.scrollTop = y; if (focus) b.querySelector(focus)?.focus({ preventScroll:true }); }
function no351Open(){ if (!$("#nav")) return; NO351.d = no351Read(); S.form = { kind:"navord" };
  openDrawer("ترتيب القائمة", no351Body(), `<button class="btn btn-primary" type="button" data-nosave>حفظ الترتيب</button><button class="btn btn-ghost" type="button" data-noreset>الترتيب الأصلي</button><button class="btn btn-ghost" type="button" data-close>إلغاء</button>`);
  S.form = { kind:"navord" }; }
const no351List = g => g === "top" ? NO351.d.top : NO351.d.o[g];
const no351Swap = (L, i, j) => { if (i < 0 || j < 0 || j >= L.length) return; const [x] = L.splice(i, 1); L.splice(j, 0, x); };
async function no351Save(reset, btn){ const d = NO351.d, nav = reset ? null : { top:d.top, g:d.g, o:Object.fromEntries(Object.entries(d.o).filter(([, L]) => L.length)) };
  btn.disabled = true; const { error } = await sb.from("notif_prefs").upsert({ user_id:S.me.id, off:S.prefs?.off || [], nav }, { onConflict:"user_id" }); btn.disabled = false;
  if (error) return writeFail(error);
  S.prefs = { ...(S.prefs || { off:[] }), nav }; no351Set(nav); if (nav) LS.set(no351Key(), NO351.cfg); else { try { localStorage.removeItem(no351Key()); } catch (_) { /* بلا تخزين محلي */ } }
  closeDrawer(); no351Apply(); toast(reset ? "عادت القائمة إلى ترتيبها الأصلي" : "حُفظ ترتيب قائمتك ✓"); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("button"); if (!t) return; const D = t.dataset;
  if (D.navord !== undefined) { ev.preventDefault(); return no351Open(); }
  if (S.form?.kind !== "navord") return;
  if (D.nosave !== undefined) return no351Save(false, t);
  if (D.noreset !== undefined) return no351Save(true, t);
  if (D.nogmv) { const g = t.closest("[data-nosec]").dataset.nosec, V = NO351.d.g.filter(x => NO351.d.o[x].length), i = V.indexOf(g), o = V[i + +D.nogmv]; if (!o) return;
    const A = NO351.d.g, a = A.indexOf(g), b = A.indexOf(o); [A[a], A[b]] = [A[b], A[a]]; return no351Paint(`[data-nosec="${g}"] [data-nogmv="${D.nogmv}"]`); }
  const r = t.closest(".no351-r"); if (!r) return; const k = r.dataset.nok, g = r.dataset.nog, L = no351List(g), i = L.indexOf(k);
  if (D.nomv) { no351Swap(L, i, i + +D.nomv); return no351Paint(`[data-nok="${k}"] [data-nomv="${D.nomv}"]`); }
  if (D.nostar !== undefined) { L.splice(i, 1); if (g === "top") { const h = NAV230_OF[k] || NO351.d.home[k] || "work"; NO351.d.home[k] = h; NO351.d.o[h].push(k); } else NO351.d.top.push(k); return no351Paint(`[data-nok="${k}"] [data-nostar]`); } });
/* السحب بالإصبع أو الفأرة داخل المجموعة نفسها؛ الاستماع على الصفحة لأن نقل الصف أثناء السحب يُسقط التقاط المؤشر */
document.addEventListener("pointerdown", ev => { const h = ev.target.closest && ev.target.closest("[data-nodrag]"); if (!h || S.form?.kind !== "navord") return; ev.preventDefault();
  const r = h.closest(".no351-r"), ul = r.parentElement, g = r.dataset.nog; r.classList.add("drag");
  const mv = e => { const sib = [...ul.querySelectorAll(".no351-r:not(.drag)")], next = sib.find(x => { const q = x.getBoundingClientRect(); return e.clientY < q.top + q.height / 2; }); if (next) { if (r.nextElementSibling !== next) ul.insertBefore(r, next); } else if (ul.lastElementChild !== r) ul.appendChild(r); };
  const up = () => { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
    const L = [...ul.querySelectorAll(".no351-r")].map(x => x.dataset.nok); if (g === "top") NO351.d.top = L; else NO351.d.o[g] = L; no351Paint(); };
  document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up); });
hookOn("palAll", A0 => { const A = A0; A.push({ g:"إجراءات", t:"ترتيب القائمة الجانبية", s:"رتّب الصفحات كما تريد", ic:"i-menu", run:no351Open, txt:"ترتيب القائمه الجانبيه الصفحات الاقسام سحب تثبيت تقديم تاخير" }); return A; }, "add351:pal");

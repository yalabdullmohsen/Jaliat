/* ================= v196 (JL-LINKS): كل شيء مربوط ببعض (طلب يوسف 1/12/2026)
   روابط عامة تُستعمل في أي بطاقة: الجالية ← صفحتها، المسجد ← بطاقته، الخطيب ← سجله، النشاط ← تفاصيله.
   وفي صفحة الجالية شريط «كل ما يخص الجالية»: الأنشطة، الموافقات، التصاريح، الخطباء، التسجيلات، حسابات البوابة، الطلبات،
   كل عنصر بعدده ويفتح مكانه مفلترًا على الجالية. ================= */
const lnkN = s => nkey(String(s || "").replace(/^مسجد\s+/, ""));
function lnkComm(c){ if (!c) return ""; return (S.comms || []).some(x => x.name === c) ? `<button type="button" class="xl" data-comm="${esc(c)}">${esc(c)}</button>` : esc(c); }
function lnkMos(name){ if (!name) return ""; const k = lnkN(name), m = (S.mosques || []).find(x => lnkN(x.name) === k); return m ? `<button type="button" class="xl" data-open="mos:${esc(m.id)}">${esc(name)}</button>` : esc(name); }
function lnkKh(name){ const n = String(name || "").trim(); if (!n) return "خطيب"; const k = nkey(n);
  for (const [id, x] of S.khatibs) if ([x.pri, x.bak].some(v => v && (nkey(v) === k || nkey(v).includes(k) || k.includes(nkey(v))))) return `<button type="button" class="xl" data-open="kh:${esc(id)}">${esc(n)}</button>`;
  return esc(n); }
function lnkAct(id){ const a = S.acts.get?.(id); return a ? `<button type="button" class="xl" data-open="act:${esc(id)}">${esc(a.type || "النشاط")}</button>` : ""; }

/* شريط «كل ما يخص الجالية» في صفحة الجالية */
function commHub196(c){ const fam = typeof isGroupName === "function" ? null : null; const E = (S.E || []).filter(e => e.comm === c), ids = new Set(E.map(e => e.id));
  const docs = (S.docs || []).filter(d => d.comm === c), perms = (S.permits || []).filter(p => ids.has(p.act_id) && !p.revoked), kh = [...S.khatibs.values()].filter(k => k.comm === c);
  const rec = (S.srecs || []).filter(r => r.comm === c), recNew = rec.filter(r => !r.reviewed_at).length, acc = (S.pacc || []).filter(a => a.comm === c), reqs = (S.reqs || []).filter(r => (r.data?.comm || r.comm) === c), open = reqs.filter(r => OPEN_ST(r.status)).length;
  const it = (k, l, n, sub) => `<button type="button" class="ch-i" data-chgo="${k}"><b class="num">${n}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ""}</button>`;
  return `<div class="panel ch-hub"><div class="ch-h"><b>كل ما يخص الجالية</b><span class="s">اضغط أي عنصر لفتحه</span></div><div class="ch-g">
    ${it("acts", "الأنشطة", E.length)}${it("docs", "الموافقات", docs.length)}${it("permits", "التصاريح", perms.length)}${it("khatibs", "خطباء الجمعة", kh.length)}
    ${it("srec", "التسجيلات", rec.length, recNew ? recNew + " جديد" : "")}${it("reqs", "الطلبات", reqs.length, open ? open + " مفتوح" : "")}${it("portal", "حسابات البوابة", acc.length, acc.filter(a => a.ready).length + " مفعّل")}</div></div>`; }
const _vComm196 = vComm;
vComm = function(){ const h = _vComm196(), c = S.comm; if (!c) return h; const hub = commHub196(c);
  const i = h.indexOf("</div>"); return i > 0 ? h.slice(0, i + 6) + hub + h.slice(i + 6) : hub + h; };
document.addEventListener("click", ev => { const b = ev.target.closest("[data-chgo]"); if (!b) return; const c = S.comm, k = b.dataset.chgo;
  if (k === "srec") { S.f.srtab = "rec"; S.f.srcm = c; return go("sermrec"); }
  if (k === "portal") { S.f.pvt = "accs"; const q = c; go("portal"); setTimeout(() => { const i = $("#pv-q"); if (i) { i.value = q; i.dispatchEvent(new Event("input", { bubbles:true })); } }, 60); return; }
  if (k === "acts") { const el = document.querySelector("#view .acts-list, #view table, #view .alist"); return el ? el.scrollIntoView({ behavior:"smooth", block:"start" }) : null; }
  const q = c, nav = { docs:"docs", permits:"permits", khatibs:"khatibs", reqs:"inbox" }[k]; if (!nav) return;
  go(nav); setTimeout(() => { const i = document.querySelector("#view input[type=search], #view .search input, #view input.f[placeholder*='ابحث']"); if (i) { i.value = q; i.dispatchEvent(new Event("input", { bubbles:true })); } }, 80); });

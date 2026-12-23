/* ================= v195 (JL-SREC-GROUP): التسجيلات مجمّعة حسب الجالية/المنسق (طلب يوسف 1/12/2026)
   في صفحة «تسجيلات الخطب» وتبويب «التسجيلات» في بوابة إنجاز: سطر لكل جالية (المنسق، العدد، الجديد، آخر تسجيل)،
   والضغط عليه يفتح كل تسجيلاته تحته. قاعدة عامة على قائمة .sr-l أينما ظهرت. وأزرار البطاقة أصغر (add195.css). ================= */
S.srOpen = S.srOpen || new Set();
function srGroup195(){ document.querySelectorAll("#view .sr-l").forEach(L => { if (L.dataset.grp) return; const cards = [...L.querySelectorAll(":scope > .sr-i")]; if (!cards.length) return;
  const G = new Map(); cards.forEach(c => { const k = c.dataset.cm || "—"; if (!G.has(k)) G.set(k, []); G.get(k).push(c); });
  const co = k => (S.coords || []).find(x => x.comm === k && x.role === "منسق" && x.status !== "سابق")?.name || "";
  const frag = document.createDocumentFragment();
  [...G.entries()].sort((a, b) => (b[1][0].dataset.at || "").localeCompare(a[1][0].dataset.at || "")).forEach(([k, C]) => {
    const nw = C.filter(c => c.classList.contains("sr-new")).length, last = C.map(c => c.dataset.at).filter(Boolean).sort().pop() || "";
    const d = document.createElement("details"); d.className = "sr-g"; d.dataset.cm = k; if (S.srOpen.has(k) || G.size === 1) d.open = true;
    d.innerHTML = `<summary><span class="sr-gt"><b>${esc(k)}</b><small>${esc(co(k) || "")}${last ? `${co(k) ? " · " : ""}آخر تسجيل ${fmt(last)}` : ""}</small></span><span class="sr-gc"><span class="chip">${arCount(C.length, "تسجيل")}</span>${nw ? `<span class="chip bad">${nw} جديد</span>` : ""}</span></summary><div class="sr-gb"></div>`;
    const b = d.querySelector(".sr-gb"); C.forEach(c => b.appendChild(c)); frag.appendChild(d); });
  L.appendChild(frag); L.dataset.grp = "1"; }); }
document.addEventListener("toggle", ev => { const d = ev.target; if (!d?.classList?.contains("sr-g")) return; d.open ? S.srOpen.add(d.dataset.cm) : S.srOpen.delete(d.dataset.cm); }, true);
/* ARC-02: سجل hooks بدل الغلاف (_afterRender195) */
hookOn("afterRender:chain", function(v){ try { srGroup195(); } catch (e) { console.warn("sr group", e); } }, "add195:ar1");

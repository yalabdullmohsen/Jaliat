/* ================= التسجيلات مجمّعة حسب الجالية (طلب يوسف 1/12/2026) =================
   سطر لكل جالية: المنسق، والعدد، والجديد، وآخر تسجيل. والضغط عليه يفتح تسجيلاتها. والأحدث أولًا. ================= */
S.srOpen = S.srOpen || new Set();
const srDay = r => kwIso(r.created_at);
function srGroups(L){ const G = new Map(); for (const r of L) { const k = r.comm || "—"; if (!G.has(k)) G.set(k, []); G.get(k).push(r); }
  return [...G].sort((a, b) => srDay(b[1][0]).localeCompare(srDay(a[1][0]))).map(([k, C]) => { const nw = C.filter(srIsNew).length, last = C.map(srDay).sort().pop(), co = (S.coords || []).find(x => x.comm === k && x.role === "منسق" && x.status !== "سابق")?.name || "";
    return `<details class="sr-g" data-cm="${esc(k)}"${S.srOpen.has(k) || G.size === 1 ? " open" : ""}><summary><span class="sr-gt"><b>${esc(k)}</b><small>${esc([co, last ? "آخر تسجيل " + fmt(last) : ""].filter(Boolean).join(" · "))}</small></span><span class="sr-gc"><span class="chip">${esc(arCount(C.length, "تسجيل"))}</span>${nw ? `<span class="chip bad">${esc(nw + " جديد")}</span>` : ""}</span></summary><div class="sr-gb">` + C.map(srCardSafe).join("") + `</div></details>`; }).join(""); }
document.addEventListener("toggle", ev => { const d = ev.target; if (!d?.classList?.contains("sr-g")) return; d.open ? S.srOpen.add(d.dataset.cm) : S.srOpen.delete(d.dataset.cm); }, true);

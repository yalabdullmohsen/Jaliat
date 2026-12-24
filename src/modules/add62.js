/* ================= v82: Watheqa — every approval sits with its original letter =================
   An approval/reply (the "child") is linked to the letter we sent (the "parent") in the database (parent column).
   The original letter is where the times, mosques and lecturers are, so it is always shown next to the approval,
   and activities are read from it when the approval letter itself has no table.
   Approval written only in the procedures («لا مانع») → shown as such, with «لا يوجد كتاب موافقة». */
const wqById = id => S.wq.find(x => x.id === id);
/* v313 (B17 البند 4): الربط بثقة. wqParent/wqKids لا تعيد إلا الروابط عالية الثقة (تسلسل وثيقة، رقم مرجعي مطابق، قرار موظف)،
   فلا يُبنى عليها تسجيل موافقة أو تصاريح أو أنشطة تلقائيًا؛ والربط بالتشابه وحده يظهر «بحاجة لمراجعة» عبر wqParentAny (add313). */
const wqParentAny = w => w?.parent ? wqById(w.parent) : null;
const wqParent = w => { const p = wqParentAny(w); return p && wqLinkOk(w, p) ? p : null; };
const wqKids = o => S.wq.filter(x => x.parent === o.id && wqLinkOk(x, o));
const wqActSnip = w => { const t = String(w.actions || ""); const m = t.match(/[^\n]*(لا\s*مانع|لا يوجد تعارض|موافق)[^\n]*/); return (m ? m[0] : "").trim().slice(0, 160); };
/* حكم الكتاب الصادر. ما بعد الأساس يخفّف فقط: حكم «نتيجة الرد» الجزئي أو الرافض أو الغامض، ثم الاتجاه غير المؤكد، ثم rxGuard. لا يُضاف اعتماد جديد */
function wqState(w, reply){ let r = wqStateBase(w, reply); const out = w?.dir === "out"; if (wqDir(w) === "out" && !r[2] && w.act_ok) r = ["تمت الموافقة (بالإجراءات)", "ok", null];
  if (out && r[1] === "ok") { const R = wriOf(w); if (["part", "no", "unclear", "edit", "more"].includes(R.k)) r = [`بحاجة لمراجعة: ${R.label}`, "warn", r[2]]; }
  r = wqDirGuardState(r, w, S.wqDirRev); return out ? rxGuard(r, rxOf(w)) : r; }
function wqDocBox(o, title, open){ if (!o) return "";
  return `<details class="wqp"${open ? " open" : ""}><summary><b>${title}</b><span class="num">${esc(o.no || "")}</span><span class="s">${fmt(wqDate(o))}</span><button type="button" class="lnk" data-wq="${esc(o.id)}">فتح</button></summary>
    <div class="wqp-m"><b>${esc(o.subj || "")}</b><span class="s">${wqDir(o) === "out" ? "إلى" : "من"}: ${esc(wqClean(wqDir(o) === "out" ? o.to_whom : (wqFrom(o) || o.sender || "")) || "—")}</span></div>
    ` + wqBody(o) + `</details>`; }
/* activities come from the original letter when the approval has no table; the approval number stays the reference */
/* لا يُسجَّل نشاط ناقص، ولا نشاط ثانٍ لدرس مسجّل: التجديد أنشطته قائمة، والجالية من كتابنا لا من اسم مسجد في الرد («فارس الوقيان» ليس الجالية الفارسية) */
function wqPlan(w){ const P = wqPlanBase(w), p = wqParent(w), top = p || w, nos = new Set([w.no, p?.no, pRenOf(top)].filter(Boolean));
  if (p) { const Q = wqPlanBase(p); if (Q.acts.length > P.acts.length) { P.acts = Q.acts; P.from = p.no; } P.comm = Q.comm || P.comm; }
  P.have = S.E.filter(e => nos.has(e.doc) && !["ملغى", "مكتمل"].includes(e.status)); if (P.have.length) { P.acts = []; P.from = ""; P.comm = P.have[0].comm || P.comm; }
  const whole = a => a.mosque && a.lect && a.time && ((a.days || []).length || a.daily || a.start); P.bad = P.acts.filter(a => !whole(a)); P.acts = P.acts.filter(whole); return P; }
/* list: incoming replies show which letter they answer */
hookOn("vWatheqa", h => h.replace(/(<[^>]*class="wq-i[^>]*data-wq="([^"]+)"[^>]*>(?:(?!class="wq-i)[\s\S])*?<span class="wq-t"><b>[\s\S]*?<\/b>)/g, (m, x, id) => { const w = wqById(id), p = w && wqDir(w) === "in" ? wqParentAny(w) : null, lc = p && wqLinkConf(w, p);
    return p ? `${x}<span class="wq-r">↰ على كتابنا ${esc(p.no || "")} · ${fmt(wqDate(p))}${wqLinkChip(lc)}</span>` : m; }), "add62:vWatheqa");
/* approval documents in «الوثائق»: show the original letter and the approval letter of each other */
hookOn("listForm:done", (kind, key) => { if (kind !== "doc") return;
  setTimeout(() => { const d = docBy[key], b = $(".drawer-b"); if (!d || !b || b.querySelector(".doc-ln")) return;
    const w = wqByNo(key), p = d.orig || (w && wqParent(w)?.no), kids = d.appr ? String(d.appr).split("،") : (w ? wqKids(w).map(k => k.no) : []);
    if (!p && !kids.length) return;
    const btn = no => { const x = wqByNo(no); return x ? `<button type="button" class="chip t1" data-wq="${esc(x.id)}">${esc(no)}</button>` : `<span class="chip">${esc(no)}</span>`; };
    b.insertAdjacentHTML("afterbegin", `<div class="check ok doc-ln">${p ? `<b>كتاب موافقة على كتابنا الأصلي ${btn(p)}</b><span>الأوقات والمساجد والمحاضرون من الكتاب الأصلي.</span>` : `<b>كتاب الموافقة: ${kids.map(btn).join(" ")}</b><span>هذا كتابنا الأصلي، والموافقة وصلت عليه.</span>`}</div>`); }, 0); }, "add62:listForm");

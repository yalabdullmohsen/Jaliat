/* ================= v150 (JL-10): لوحة إشعارات نظيفة ومرتبة (طلب يوسف «رتبها وهندسها وجملها») ================= */
/* عرض واحد يحلّ محل طبقات add14/add21/add95 المتراكبة (البيانات والأزرار نفسها):
   ترويسة بسطر، وشريط تصفية واحد (الكل، عاجل، يحتاج إجراء، للعلم)، وتفعيل الإشعارات سطرًا رفيعًا يُغلق،
   وبطاقات بأيقونة دائرية بلون الدرجة وعنوان ووصف بسطرين ووقت نسبي، وتجميع حسب الدرجة، ودمج المتشابه تحت عنوان واحد بعدده.
   v653: غير المقروء وحده في الأقسام، والمقروء مطوي آخر القائمة، وكل عدد (الجرس والشرائح والأقسام) هو عدد غير المقروء نفسه.
   تأخّر المهمة يُحسب الآن من المهمة نفسها لا من نص الإشعار (كان «متأخرة 1 يوم» يبقى بعد شهر لأن النص يُكتب يوم الإنشاء). */
const NT_TIERS = [["urgent", "عاجل", "--bad"], ["action", "يحتاج إجراء", "--gold"], ["info", "للعلم", "--n2"]];
const ntReqId = n => (String(n.link || "").match(/^#?req:([0-9a-f-]{36})$/i) || [])[1] || "";
function ntVisible(n){
  if(n.archived_at)return false;
  const id=ntReqId(n), created=Date.parse(n.created_at || "");
  return !(id && S.reqLoadedScope && S.reqLoadedScope===reqAccountScope() && created<=S.reqLoadedAt && !(S.reqs||[]).some(r=>String(r.id)===id));
}
const ntActionLabel = n => ntReqId(n) ? "فتح الطلب" : /^#?inbox$/.test(n.link || "") ? "عرض الطلبات" : "";
const ntRel = iso => arAgo(iso); /* v247: الدالة المركزية بدل الصياغة المكررة */
/* المهمة الحية لإشعار مهمة: التأخر الآن، أو «أُنجزت»، أو «حُذفت» */
const ntTask = n => { const m = String(n.link || "").match(/^#task:(.+)$/); return m ? (S.tasks || []).find(t => String(t.id) === m[1]) || null : undefined; };
const NT_LATE = /\s*[،—-]?\s*متأخرة\s+\d+\s+يوم/;
const ntTitle = n => n.kind === "request_waiting" ? "طلبات تنتظر المراجعة" : n.kind === "task_due" ? String(n.title || "").replace(/^(مهمة متأخرة)\s+\d+\s+يوم$/, "$1") : n.title === "إنجاز" ? (n.kind === "act_changed" ? "تعديل على نشاط" : nKind(n.kind)[3]) : ntGram(n.title);
/* نص الخادم «14 يوم» و«3 نشاط مرتبط بها» بصيغة العدد الصحيحة */
const ntGram = s => String(s || "").replace(/(^|\s)(\d+) نشاط مرتبط بها/g, (_, a, n) => a + arCount(+n, "نشاط", { adj:"مرتبط" }) + " بها").replace(/(^|\s)(\d+) (يوم|ساعة|مرة|خطبة|طلب)(?=$|[\s،.)])(?! مزامنة)/g, (_, a, n, w) => a + arCount(+n, w, { acc:/يوم|ساعة/.test(w) ? 1 : 0 }));
/* رقم الكتاب أو الطلب كتلة واحدة لا تنكسر بين سطرين */
const ntNo = s => esc(s).replace(/\d{4}-\d{4,5}(?:-\d{1,2})?/g, m => `<bdi dir="ltr" class="nt-no">${m}</bdi>`);
/* عنوان المجموعة لما يتكرر نوعه */
const NT_GROUP = { wq_new:"كتب جديدة في وثيقة", wq_ok:"موافقات جديدة من وثيقة", wqx_approval:"موافقات جديدة من وثيقة", wq_no:"اعتذارات من وثيقة", permit_missing:"موافقات تحتاج استكمالًا قبل التصريح", booking_new:"حجوزات جديدة", kh_missing:"بيانات خطباء ناقصة", health:"تنبيهات صحة النظام", act_changed:"تعديلات على الأنشطة", account_request:"طلبات إنشاء حساب", sermon_rec:"تسجيلات جديدة" };
/* عدة دروس في إشعار واحد: العدد والسبب مرة واحدة ثم الأسماء، لا سطر كامل لكل درس */
function ntPermit(b){ const L = [...new Set(b.split("\n").map(x => x.trim()).filter(Boolean))].map(x => x.split(" · ")), R = L.filter(x => x.length > 2);
  const why = [...new Set(L.map(x => x.slice(x.length > 2 ? 2 : 0).join("، ").replace("على النشاط ملاحظة تحذير تحتاج قرارًا: ", "")))].join("؛ ");
  return R.length > 1 ? `${arCount(R.length, "درس")}: ${why}. ${R.map(x => x[0]).join("، ")}` : R.length ? `${R[0][0]}، ${R[0][1]}: ${why}` : why; }
function ntBody(n){ let b = String(n.body || ""); if (n.kind === "permit_missing") return ntPermit(b); if (n.kind !== "task_due") return ntGram(b); const t = ntTask(n); b = b.replace(NT_LATE, "").trim(); const j = x => (b ? b + "، " : "") + x;
  if (t === null) return j("المهمة لم تعد موجودة");
  if (t && /منجز/.test(t.status || "")) return j("أُنجزت");
  if (t?.due) { const late = diffDays(t.due, TODAY); if (late > 0) return j(`متأخرة ${arCount(late, "يوم", { acc:1 })}`); }
  return b; }
/* دمج المتشابه: إشعارات المهمة الواحدة تبقى واحدة (الأحدث)، ثم عنوان واحد لما تكرر عنوانه */
function ntMerge(L){ const seen = new Set(), U = [];
  for (const n of L) { const k = n.kind === "task_due" && n.link ? "t|" + n.link : "n|" + n.id; if (seen.has(k)) continue; seen.add(k); U.push(n); }
  const by = new Map(); for (const n of U) { const id=ntReqId(n), k = id ? "request|" + n.id : n.kind === "request_waiting" ? "waiting|" + (n.link || "") : NT_GROUP[n.kind] ? "g|" + NT_GROUP[n.kind] : n.kind + "|" + String(n.title || "").replace(/\d+/g, "#"); if (!by.has(k)) by.set(k, []); by.get(k).push(n); }
  return [...by.values()]; }
const ntPlural = G => { const m = String(G[0].title || "").match(/^مهمة متأخرة عند (.+)$/);
  return m ? `مهام متأخرة عند ${m[1]}` : NT_GROUP[G[0].kind] || ntTitle(G[0]); };
/* وصف المجموعة: أرقام الكتب إن كانت في العناوين، وإلا أول وصفين */
function ntGroupBody(G){ const no = [...new Set(G.map(n => (String(n.title || "").match(/\d{4}-\d{4,5}(?:-\d{1,2})?/) || [])[0]).filter(Boolean))], L = no.length > 1 ? no : [...new Set(G.map(ntBody).filter(Boolean))], k = no.length > 1 ? 4 : 2;
  return L.slice(0, k).join(no.length > 1 ? "، " : "؛ ") + (L.length > k ? " وغيرها" : ""); }
function ntCard(n, col){ const b = ntBody(n), cta=ntActionLabel(n), req=ntReqId(n) ? (S.reqs||[]).find(r=>String(r.id)===ntReqId(n)) : null;
  return `<button type="button" class="nt-i${n.read_at ? "" : " new"}" data-nlink="${esc(n.link || "")}" data-nid="${n.id}" style="--c:var(${col})">
    <span class="nt-ic"><svg><use href="#${nKind(n.kind)[1]}"/></svg></span>
    <span class="nt-b"><span class="nt-t">${ntNo(ntTitle(n))}${req?.no && !String(ntTitle(n)).includes(rqNo(req)) ? ` <bdi class="nt-req-no">${esc(rqNo(req))}</bdi>` : ""}</span>${b ? `<span class="nt-d">${ntNo(b)}</span>` : ""}<span class="nt-m"><time>${ntRel(n.created_at)}</time>${cta ? `<span class="nt-cta">${esc(cta)} ‹</span>` : ""}</span></span>${n.read_at ? "" : `<i class="nt-dot" aria-label="غير مقروء"></i>`}</button>`; }
function ntGroup(G, col){ if (G.length === 1) return ntCard(G[0], col); const u = G.some(x => !x.read_at);
  return `<details class="nt-grp"><summary class="nt-i${u ? " new" : ""}" style="--c:var(${col})"><span class="nt-ic"><svg><use href="#${nKind(G[0].kind)[1]}"/></svg></span>
    <span class="nt-b"><span class="nt-t">${ntNo(ntPlural(G))} <span class="nt-c">${G.length}</span></span><span class="nt-d">${ntNo(ntGroupBody(G))}</span><span class="nt-m"><time>${ntRel(G[0].created_at)}</time></span></span><i class="nt-ch" aria-hidden="true"></i></summary>
    <div class="nt-gl">${G.map(x => ntCard(x, col)).join("")}</div></details>`; }
const ntPushOff = () => { try { return localStorage.getItem("ntPushX") === "1"; } catch (_) { return false; } };
/* إغلاق واحد للوحة: زرها، وEscape، والانتقال إلى صفحة، وفتح نافذة */
function bellClose(){ const p = $("#bell-pop"); p?.remove(); $("#nc-scrim")?.remove(); return !!p; }
hookOn("go:pre", bellClose, "add150:close");
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && bellClose()) { ev.stopPropagation(); $("#bell")?.focus(); } }, true);
function bellOpen(){
  if (bellClose()) return;
  const f = ["all", "urgent", "action", "info"].includes(S.ncF) ? S.ncF : "all", A = alerts().filter(a => !/^[٠0]\s/.test(String(a.t || ""))), u = ntfUnread();
  const T = { urgent:[], action:[], info:[] }; S.ntf.filter(ntVisible).forEach(n => (T[nTier(n)] || T.info).push(n));
  const ntRowsOf = (k, read) => T[k].filter(n => !n.read_at !== read), cnt = k => ntRowsOf(k, false).length + (k === "action" ? rq340Notices().filter(n => n.unread).length : 0);
  const chips = [["all", "الكل", ""], ["urgent", "عاجل", cnt("urgent")], ["action", "يحتاج إجراء", cnt("action")], ["info", "للعلم", ""]];
  const sec = ([k, l, col], head) => { const G = ntMerge(ntRowsOf(k, false)); if (!G.length) return "";
    return `${head ? `<div class="nt-h">${l} <span>${ntRowsOf(k, false).length}</span></div>` : ""}<div class="nt-l">${G.map(g => ntGroup(g, col)).join("")}</div>`; };
  const ntSeenHtml = L => { const G = L.map(t => ntMerge(ntRowsOf(t[0], true)).map(g => ntGroup(g, t[2])).join("")).join(""), c = L.reduce((x, t) => x + ntRowsOf(t[0], true).length, 0);
    return c ? `<details class="nt-read"><summary class="nt-h">اطّلعت عليها <span>${c}</span><i class="nt-ch" aria-hidden="true"></i></summary><div class="nt-l">${G}</div></details>` : ""; };
  const done = `<div class="nt-empty"><svg viewBox="0 0 24 24"><path d="M4 12.5l4.5 4.5L20 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${f === "all" ? "لا شيء يحتاجك الآن ✓" : "لا جديد هنا ✓"}</b></div>`;
  let body;
  /* v350: «الكل» يضم ما يحتاجك اليوم (نفس ما في الرئيسية) ثم الإشعارات، فلا تظهر «لا شيء يحتاجك» والرئيسية فيها أمور */
  if (f === "all") body = NT_TIERS.map(t => sec(t, true)).join("") + (A.length ? `<div class="nt-h">ملخص العمل</div><div class="nt-l nt-now">${A.map(aItem).join("")}</div>` : "");
  else body = sec(NT_TIERS.find(t => t[0] === f), false);
  if (f === "all" || f === "action") body = rq340NoticeHtml(f === "all") + body;
  body = (body || done) + ntSeenHtml(f === "all" ? NT_TIERS : NT_TIERS.filter(t => t[0] === f));
  const p = document.createElement("div"); p.id = "bell-pop"; p.className = "nc nt"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "الإشعارات");
  p.innerHTML = `<div class="nt-top"><b>الإشعارات</b>${u ? `<span class="nt-n">${u > 99 ? "99+" : u}</span>` : ""}<span class="nt-sp"></span>
      ${u ? `<button type="button" class="nt-ib" data-nall title="تعليم الكل مقروءًا" aria-label="تعليم الكل مقروءًا"><svg viewBox="0 0 24 24"><path d="M4 12.5l4.5 4.5L20 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ""}
      <button type="button" class="nt-ib" data-nset title="إعدادات الإشعارات" aria-label="إعدادات الإشعارات"><svg><use href="#i-gear"/></svg></button>
      <button type="button" class="nt-ib" data-ncx title="إغلاق" aria-label="إغلاق"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div>
    <div class="nt-f" role="tablist">${chips.map(([k, l, n]) => `<button type="button" role="tab" aria-selected="${k === f}" class="${k === f ? "on" : ""}" data-ncf="${k}">${l}${n ? ` <span>${n}</span>` : ""}</button>`).join("")}</div>
    ${!S.push.on && S.push.sup && !ntPushOff() ? `<div class="nt-push"><svg><use href="#i-bell"/></svg><span>فعّل الإشعارات على هذا الجهاز</span><button type="button" class="nt-pb" data-pushon>تفعيل</button><button type="button" class="nt-ib sm" data-ntpushx aria-label="إخفاء"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div>` : ""}
    <div class="nt-body">${body}</div>`;
  $("#nc-scrim")?.remove(); if (matchMedia("(max-width:700px)").matches) { const s = document.createElement("div"); s.id = "nc-scrim"; s.className = "nc-scrim"; s.addEventListener("click", () => { p.remove(); s.remove(); }); document.body.appendChild(s); }
  document.body.appendChild(p);
  const out = ev => { if (!document.body.contains(p)) return document.removeEventListener("mousedown", out, true); if (!p.contains(ev.target) && !ev.target.closest("#bell")) { p.remove(); $("#nc-scrim")?.remove(); document.removeEventListener("mousedown", out, true); } };
  setTimeout(() => document.addEventListener("mousedown", out, true));
}
document.addEventListener("click", ev => { const t = ev.target.closest("[data-ntpushx]"); if (!t) return; ev.stopPropagation(); try { localStorage.setItem("ntPushX", "1"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } t.closest(".nt-push")?.remove(); }, true);
/* سطر الشرح القديم ينتقل إلى الإعدادات */

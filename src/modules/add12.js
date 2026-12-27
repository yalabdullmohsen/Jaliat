/* ================= v11: hall bookings ================= */
TITLES.halls = "حجز القاعات";
const HALLS = [
  { id:"thunayan", venue:"مركز ثنيان الغانم", name:"المسرح", c:"t1" },
  { id:"gm-women", venue:"المسجد الكبير", name:"مسرح النساء", c:"t2" },
  { id:"gm-hall", venue:"المسجد الكبير", name:"القاعة الكبرى", c:"gold" },
  { id:"gm-admin", venue:"المسجد الكبير", name:"مسرح الإدارة", c:"t3" },
  // JL-HALLS-3: من كتب الحجز نفسها (2607-4734)، في مبنى مسرح ثنيان الغانم؛ القائمة نفسها في جدول halls بقاعدة البيانات
  { id:"tic-omar", venue:"مبنى تدريب الأئمة والمؤذنين", name:"قاعة عمر بن الخطاب", c:"t1" },
  { id:"tic-othman", venue:"مبنى تدريب الأئمة والمؤذنين", name:"قاعة عثمان بن عفان", c:"t2" }];
const BK_PAUSE = "حجز قاعات المسجد الكبير موقوف مؤقتًا حتى إشعار آخر.";
const bkPaused = id => ["gm-women","gm-hall","gm-admin"].includes(id);
const bkPausedChange = (f,b) => bkPaused(f.hall) && f.day >= TODAY && !["ملغى","منتهٍ"].includes(f.status) &&
  (!b || f.hall !== b.hall || f.day !== b.day || hm(f.t_from) !== hm(b.t_from) || hm(f.t_to) !== hm(b.t_to) || f.status !== b.status);
const hallBy = Object.fromEntries(HALLS.map(h => [h.id, h]));
const hallName = id => { const h = hallBy[id]; return h ? `${h.name}، ${h.venue}` : id; };
const BK_TYPES = ["محاضرة", "دورة", "ندوة", "حفل", "اجتماع", "مسابقة", "أخرى"];
const BK_EQ = ["نظام صوت", "بروجكتر وشاشة", "ترجمة فورية", "ضيافة", "تصوير", "منصة"];
S.bks = [];
const hm = t => { const [h, m] = String(t || "0:0").slice(0, 5).split(":").map(Number); return h * 60 + (m || 0); };
const t12 = t => { if (!t) return ""; let [h, m] = String(t).slice(0, 5).split(":").map(Number); const ap = h < 12 ? "ص" : "م"; h = h % 12 || 12; return `${h}:${pad(m || 0)} ${ap}`; };
const bkSpan = b => `${t12(b.t_from)}، ${t12(b.t_to)}`;
async function loadBks(){ const now = latest("bks"), { data, error } = await sb.from("bookings").select("*").gte("day", addDays(TODAY, -120)).order("day").order("t_from"); if (!now()) return; S.bksErr = !!error; if (error) logErr("bks", error); else S.bks = data || S.bks || []; }
let bkChannel = null;
function liveBks(){
  if (bkChannel) sb.removeChannel(bkChannel);
  bkChannel = sb.channel("bk").on("postgres_changes", { event:"*", schema:"public", table:"bookings" }, p => {
    S.bks = p.eventType === "DELETE" ? S.bks.filter(x => x.id !== p.old?.id) : [...S.bks.filter(x => x.id !== p.new.id), p.new].sort((a, b) => (a.day + a.t_from).localeCompare(b.day + b.t_from));
    if (p.eventType === "INSERT" && p.new.created_by !== S.me?.id) toast(`حجز جديد: ${hallName(p.new.hall)} ${fmt(p.new.day)}`);
    bellRefresh(); if (S.view === "halls" && $("#drawer").hidden) render();
  }).subscribe();
}
/* JL-HALLS-4: «طلب بلا موافقة» و«منتهٍ» لا تحجز القاعة (مثل «ملغى»)، كقيد bookings_no_overlap */
const BK_OFF = ["ملغى", "طلب بلا موافقة", "منتهٍ"];
const bkLive = () => S.bks.filter(b => !BK_OFF.includes(b.status));
function bkClash(hall, day, from, to, skipId){ return bkLive().filter(b => b.id !== skipId && b.hall === hall && b.day === day && hm(from) < hm(b.t_to) && hm(b.t_from) < hm(to)); }
function bkFree(hall, day, len){ /* free windows 8:00–22:00 for a hall on a day */
  const busy = bkLive().filter(b => b.hall === hall && b.day === day).map(b => [hm(b.t_from), hm(b.t_to)]).sort((a, b) => a[0] - b[0]);
  const out = []; let cur = 8 * 60; for (const [a, z] of busy) { if (a - cur >= (len || 60)) out.push([cur, a]); cur = Math.max(cur, z); } if (22 * 60 - cur >= (len || 60)) out.push([cur, 22 * 60]);
  const f = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; return out.map(([a, z]) => [f(a), f(z)]);
}

/* ---------- page ---------- */
function vHalls(){ return hookPipe("vHalls", vHalls0); }
function vHalls0(){
  const s = weekStart(S.f.hwo), days = [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return isoOf(d); });
  const kn = kwNow(), nowM = kn.getHours() * 60 + kn.getMinutes();
  const card = h => { const paused = bkPaused(h.id), today = bkLive().filter(b => b.hall === h.id && b.day === TODAY); const cur = today.find(b => hm(b.t_from) <= nowM && nowM < hm(b.t_to)); const next = today.find(b => hm(b.t_from) > nowM); const wk = bkLive().filter(b => b.hall === h.id && b.day >= days[0] && b.day <= days[6]).length;
    return `<button type="button" class="hall-c ${h.c}" data-bknew="${h.id}"${paused ? " disabled" : ""}><span class="s">${esc(h.venue)}</span><b>${esc(h.name)}</b>
      <span class="hall-st ${paused ? "paused" : cur ? "busy" : ""}">${paused ? "الحجز موقوف مؤقتًا" : cur ? `محجوز الآن حتى ${t12(cur.t_to)}` : next ? `متاح، الحجز القادم ${t12(next.t_from)}` : "متاح اليوم"}</span><span class="s">${arCount(wk, "حجز")} هذا الأسبوع</span></button>`; };
  const venues = [...new Set(HALLS.map(h => h.venue))];
  const up = bkLive().filter(b => b.day >= TODAY && b.day <= addDays(TODAY, 30));
  const bad = S.bksErr ? `<div class="check bad" role="alert"><b>تعذّر تحميل الحجوزات</b><span>القائمة قد تكون ناقصة، فلا تعتمد على «متاح» قبل التحديث.</span></div>` : "";
  return bad + `<div class="check warn" role="status"><b>${esc(BK_PAUSE)}</b><span>الحجوزات القائمة تبقى مسجّلة، وبقية القاعات متاحة حسب جدولها.</span></div><div class="hall-cards">${HALLS.map(card).join("")}</div>
  <div class="toolbar"><div class="seg"><button type="button" data-hwo="-1">‹ السابق</button><button type="button" data-hwo="0" class="${!S.f.hwo ? "on" : ""}">هذا الأسبوع</button><button type="button" data-hwo="1">التالي ›</button></div>
    <span class="count">من ${fmt(days[0])} إلى ${fmt(days[6])}</span>
    ${S.canWrite ? `<button class="btn btn-primary" type="button" data-bknew="">${icon("i-plus")} حجز جديد</button>` : ""}<button class="btn" type="button" data-bkprint>${icon("i-down")} طباعة</button></div>
  <div class="panel print-area" id="bk-sheet"><div class="panel-b">
    <div class="sr-h only-print"><div><b>وزارة الشؤون الإسلامية</b><span>${esc(secOrg())}</span></div><div style="text-align:end"><h2>جدول حجز القاعات</h2><span>من ${fmt(days[0])} إلى ${fmt(days[6])} م</span></div></div>
    <div class="table-wrap"><table class="bk-grid" data-cards="القاعة|${days.map(d => `${DAYS[dOf(d).getDay()]} ${fmt(d).slice(0, 5)}`).join("|")}"><thead><tr><th>القاعة</th>${days.map(d => `<th class="${d === TODAY ? "today" : ""}">${DAYS[dOf(d).getDay()]}<br><span class="num">${fmt(d).slice(0, 5)}</span></th>`).join("")}</tr></thead>
    <tbody>${venues.map(v => `<tr class="bk-v"><td colspan="8">${esc(v)}</td></tr>` + HALLS.filter(h => h.venue === v).map(h => `<tr><th class="${h.c}">${esc(h.name)}</th>${days.map(d => { const L = bkLive().filter(b => b.hall === h.id && b.day === d);
      return `<td class="${d === TODAY ? "today" : ""}${d < TODAY ? " past" : ""}">${L.map(b => `<button type="button" class="bk-chip ${h.c}${b.status === "مبدئي" ? " tent" : ""}" data-bk="${b.id}"><b class="num">${bkSpan(b)}</b><span>${esc(b.data?.title || b.data?.comm || "حجز")}</span></button>`).join("")}${S.canWrite && d >= TODAY && !bkPaused(h.id) ? `<button type="button" class="bk-add" data-bknew="${h.id}" data-bkday="${d}" aria-label="حجز">+</button>` : ""}</td>`; }).join("")}</tr>`).join("")).join("")}</tbody></table></div>
  </div></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h3>الحجوزات القادمة (30 يومًا)</h3><span class="chip">${up.length}</span></div><div class="list">${up.map(b => `<button class="li" data-bk="${b.id}"><span><span class="t">${esc(b.data?.title || "حجز")}، ${esc(hallName(b.hall))}</span><br><span class="s">${esc([DAYS[dOf(b.day).getDay()] + " " + fmt(b.day), bkSpan(b), b.data?.comm, b.data?.coord].filter(Boolean).join(" · "))}</span></span>${b.status === "مبدئي" ? `<span class="chip warn">مبدئي</span>` : `<span class="chip ok">مؤكد</span>`}</button>`).join("") || `<div class="empty">لا توجد حجوزات قادمة</div>`}</div></div>`;
}

/* ---------- سبب الإلغاء والاعتذار (طلب يوسف 27/12/2026): اختيار جاهز أو كتابة أو بلا سبب ----------
   السبب يُحفظ مع الحجز (off_reason)، ويضيفه الخادم إلى رد المنسق وإشعاره (hall_bk_sync). */
const HO_WHY = ["تعارض مع حجز آخر في الوقت نفسه", "القاعة موقوفة مؤقتًا", "القاعة غير متاحة في هذا اليوم", "الطلب مقدّم متأخرًا", "بيانات الطلب غير مكتملة", "العدد لا يناسب القاعة", "بطلب من المنسق"];
const hoAuto = b => bkPaused(b.hall) ? HO_WHY[1] : bkClash(b.hall, b.day, b.t_from, b.t_to, b.id).length ? HO_WHY[0] : "";
const hoReq = b => b?.data?.src === "portal" && !!b.data.req;
function hoPanel(b, val){ const v = val ?? b.data?.off_reason ?? (b.status === "ملغى" ? "" : hoAuto(b)), pick = HO_WHY.find(x => v === x || v.startsWith(x + "، ")) || "", txt = pick ? v.slice(pick.length + 2) : v;
  return `<div class="ho-p" data-hop="${esc(b.id)}"><b>سبب الإلغاء</b><div class="ho-c" role="group" aria-label="سبب الإلغاء">${HO_WHY.map(x => `<button type="button" class="av-f" data-howhy="${esc(x)}" aria-pressed="${x === pick}">${esc(x)}</button>`).join("")}</div>
    <textarea class="f" rows="2" maxlength="200" data-hotxt aria-label="تفاصيل السبب" placeholder="سبب آخر أو تفاصيل (اختياري)">${esc(txt)}</textarea>${hoReq(b) && b.status !== "ملغى" ? `<p class="s ho-m" aria-live="polite">${esc(hoMsg(v))}</p>` : ""}</div>`; }
const hoRead = root => { const p = (root || document).querySelector("[data-hop]"); return p ? [p.querySelector("[data-howhy][aria-pressed=true]")?.dataset.howhy, p.querySelector("[data-hotxt]").value.trim().replace(/\s+/g, " ").replace(/[.،\s]+$/, "")].filter(Boolean).join("، ") : ""; };
const hoMsg = v => `يصل المنسق: نعتذر عن حجز القاعة في الموعد المطلوب.${v ? ` السبب: ${v}.` : ""}${v.startsWith(HO_WHY[6]) ? "" : " يمكنكم اختيار موعد آخر."}`;
const hoSync = p => { const m = p.querySelector(".ho-m"); if (m) m.textContent = hoMsg(hoRead(p.parentElement)); };
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-howhy]"); if (!t) return; const p = t.closest("[data-hop]"), on = t.getAttribute("aria-pressed") !== "true"; p.querySelectorAll("[data-howhy]").forEach(x => x.setAttribute("aria-pressed", String(x === t && on))); hoSync(p); });
document.addEventListener("input", ev => { if (ev.target.matches?.("[data-hotxt]")) hoSync(ev.target.closest("[data-hop]")); });
/* إلغاء حجز قائم: يُقرأ من الخادم أولًا فلا يضيع تعديل غيره، ويُكتب مع سببه مرة واحدة. only: حالة لا يُلغى إلا منها */
async function hallOff(b, why, only){ const { data:c, error:e0 } = await sb.from("bookings").select("status,data,updated_at").eq("id", b.id).maybeSingle(); if (e0) { bkErr(e0); return false; }
  if (!c || c.status === "ملغى" || (only && c.status !== only)) { toast("تغيّرت حالة الحجز. أعد فتحه للاطلاع"); return false; }
  const d = { ...c.data }; if (why) d.off_reason = why; else delete d.off_reason;
  const { data, error } = await sb.from("bookings").update({ status:"ملغى", data:d, updated_at:new Date().toISOString() }).eq("id", b.id).eq("status", c.status).eq("updated_at", c.updated_at).select("*").maybeSingle();
  if (error) { bkErr(error); return false; } if (!data) { toast("تغيّر الحجز الآن. أعد فتحه للاطلاع"); return false; }
  Object.assign(b, data); await bkReqSync(b); return true; }

/* ---------- form ---------- */
function bkFormBase(id, preset){
  if (!id && bkPaused(preset?.hall)) return toast(BK_PAUSE);
  const b = id ? S.bks.find(x => x.id === id) : null; const d = { ...(b?.data || {}), ...(preset?.data || {}) };
  const v = { hall:b?.hall || preset?.hall || HALLS[0].id, day:b?.day || preset?.day || TODAY, t_from:(b?.t_from || preset?.t_from || "18:00").slice(0, 5), t_to:(b?.t_to || preset?.t_to || "20:00").slice(0, 5), status:b?.status || "مؤكد" };
  d.count ||= d.people || ""; d.coord ||= d.contact || "";   /* حجوزات البوابة تحفظهما باسمي people وcontact */
  S.form = { kind:"bk", id:id || null };
  const ro = S.canWrite ? "" : " disabled";
  const opt = `${[...new Set(HALLS.map(h => h.venue))].map(vn => `<optgroup label="${esc(vn)}">${HALLS.filter(h => h.venue === vn).map(h => `<option value="${h.id}"${h.id === v.hall ? " selected" : ""}${bkPaused(h.id) && h.id !== b?.hall ? " disabled" : ""}>${esc(h.name + (bkPaused(h.id) ? " · موقوف مؤقتًا" : ""))}</option>`).join("")}</optgroup>`).join("")}`;
  openDrawer(id ? "تفاصيل الحجز" : "حجز قاعة", `
    <div class="g2">${fld("bk-hall", "القاعة", `<select class="f" id="bk-hall"${ro}>${opt}</select>`)}${fld("bk-day", "التاريخ", `<input class="f" type="date" id="bk-day" value="${v.day}"${ro}>`)}</div>
    <div class="g3">${fld("bk-from", "من الساعة", `<input class="f" type="time" id="bk-from" value="${esc(v.t_from)}" step="900"${ro}>`)}${fld("bk-to", "إلى الساعة", `<input class="f" type="time" id="bk-to" value="${esc(v.t_to)}" step="900"${ro}>`)}${fld("bk-st", "الحالة", sel("bk-st", ["مؤكد", "مبدئي", "ملغى"], v.status).replace("<option value=\"\">—</option>", ""))}</div>
    <div id="bk-av"></div>
    <div id="bk-ho">${b && b.status === "ملغى" ? hoPanel(b) : ""}</div>
    ${fld("bk-title", "عنوان الفعالية", `<input class="f" id="bk-title" value="${esc(d.title || "")}" placeholder="مثال: محاضرة للجالية الفلبينية"${ro}>`)}
    <div class="g2">${fld("bk-type", "نوع الفعالية", sel("bk-type", BK_TYPES, d.type))}${fld("bk-comm", "الجالية", sel("bk-comm", commNames, d.comm))}</div>
    <div class="g2">${fld("bk-org", "الجهة المنظمة", `<input class="f" id="bk-org" value="${esc(d.org || "")}"${ro}>`)}${fld("bk-cnt", "العدد المتوقع", `<input class="f num" type="number" min="0" id="bk-cnt" value="${esc(d.count || "")}"${ro}>`)}</div>
    <div class="g2">${fld("bk-coord", "المسؤول / المنسق", `<input class="f" id="bk-coord" value="${esc(d.coord || "")}" list="bk-cl"${ro}><datalist id="bk-cl">${S.coords.map(c => `<option value="${esc(c.name)}">${esc(c.comm || "")}</option>`).join("")}</datalist>`)}${fld("bk-phone", "الهاتف", `<input class="f num" dir="ltr" id="bk-phone" value="${esc(d.phone || "")}"${ro}>`)}</div>
    <div class="fld"><label>التجهيزات المطلوبة</label><div class="bk-eq">${BK_EQ.map(e => `<label><input type="checkbox" value="${esc(e)}"${(d.equip || []).includes(e) ? " checked" : ""}${ro}> ${esc(e)}</label>`).join("")}</div></div>
    ${!id ? fld("bk-rep", "تكرار أسبوعي", `<select class="f" id="bk-rep">${[1, 2, 3, 4, 6, 8, 12].map(n => `<option value="${n}">${n === 1 ? "مرة واحدة" : `${arCount(n, "أسبوع")} (نفس اليوم والوقت)`}</option>`).join("")}</select>`) : ""}
    ${fld("bk-notes", "ملاحظات", `<textarea class="f" id="bk-notes" rows="2"${ro}>${esc(d.notes || "")}</textarea>`)}
    ${id && b?.created_by ? `<span class="hint">أُنشئ بواسطة ${esc(whoName(b.created_by))}، ${fmtTime(b.created_at)}</span>` : ""}
    ${id ? `<div class="rq-tools">${BK_OFF.includes(v.status) ? "" : `<button type="button" class="btn" data-bkwa>${icon("i-wa")} واتساب تأكيد الحجز</button>`}${S.canWrite ? `<button type="button" class="btn" data-bkdup>نسخ كحجز جديد</button><button type="button" class="btn btn-ghost bad-t" data-bkdel>حذف</button>` : ""}</div>` : ""}`,
    S.canWrite ? `<button class="btn btn-primary" data-bksave>${id ? "حفظ" : "تأكيد الحجز"}</button><button class="btn btn-ghost" data-close>إلغاء</button>` : `<button class="btn btn-ghost" data-close>إغلاق</button>`);
  /* v382: حالة لا تضمها القائمة (طلب بلا موافقة، منتهٍ) تُعرض كما هي؛ كانت القائمة تقع على «مؤكد» فيؤكد الحفظ حجزًا بلا قرار */
  const st = $("#bk-st"); if (st && st.value !== v.status) st.prepend(new Option(v.status, v.status, true, true));
  bkAvail();
}
function bkRead(){
  const v = id => $("#" + id)?.value.trim() || "";
  return { hall:v("bk-hall"), day:v("bk-day"), t_from:v("bk-from"), t_to:v("bk-to"), status:v("bk-st") || "مؤكد",
    data:{ title:v("bk-title"), type:v("bk-type"), comm:v("bk-comm"), org:v("bk-org"), count:v("bk-cnt"), coord:v("bk-coord"), phone:v("bk-phone"), notes:v("bk-notes"), equip:[...document.querySelectorAll(".bk-eq input:checked")].map(x => x.value) } };
}
function bkAvail0(){
  const box = $("#bk-av"); if (!box) return; const f = bkRead();
  const old = S.bks.find(b => b.id === S.form?.id), blocked = bkPausedChange(f,old), save = document.querySelector("[data-bksave]");
  if (save) save.disabled = blocked;
  if (bkPaused(f.hall)) return box.innerHTML = `<div class="check warn"><b>${esc(BK_PAUSE)}</b></div>`;
  if (!f.day || !f.t_from || !f.t_to) return box.innerHTML = "";
  if (hm(f.t_to) <= hm(f.t_from)) return box.innerHTML = `<div class="check bad"><b>الوقت غير صحيح</b><span>وقت النهاية يجب أن يكون بعد وقت البداية</span></div>`;
  const c = bkClash(f.hall, f.day, f.t_from, f.t_to, S.form?.id);
  const len = hm(f.t_to) - hm(f.t_from);
  if (!c.length) return box.innerHTML = `<div class="check ok"><b>القاعة متاحة ✓</b><span>${esc(hallName(f.hall))}، ${DAYS[dOf(f.day).getDay()]} ${fmt(f.day)}، ${t12(f.t_from)} إلى ${t12(f.t_to)}</span></div>`;
  const free = bkFree(f.hall, f.day, len);
  const other = HALLS.filter(h => h.id !== f.hall && !bkPaused(h.id) && !bkClash(h.id, f.day, f.t_from, f.t_to).length);
  box.innerHTML = `<div class="check bad"><b>القاعة محجوزة في هذا الوقت</b><span>${c.map(b => `${esc(b.data?.title || "حجز")} (${bkSpan(b)})`).join("، ")}</span>
    ${free.length ? `<span>أوقات متاحة في نفس اليوم: ${free.map(([a, z]) => `<button type="button" class="chip ok" data-bkslot="${a}|${z}">${t12(a)}، ${t12(z)}</button>`).join(" ")}</span>` : ""}
    ${other.length ? `<span>قاعات متاحة في نفس الوقت: ${other.map(h => `<button type="button" class="chip" data-bkhall="${h.id}">${esc(h.name)}، ${esc(h.venue)}</button>`).join(" ")}</span>` : ""}</div>`;
}
/* نشاط قائم ما زال مرتبطًا بحجز أُلغي: يُنبَّه الموظف ولا يُغيَّر النشاط وحده */
const bkOrphan = id => { const a = [...S.acts.values()].find(x => x.bk === id && !["ملغى", "مكتمل"].includes(x.status)); return a ? `، والنشاط رقم ${a.n} ما زال مجدولًا في القاعة، راجعه` : ""; };
async function bkSave(){ const F = S.form; return saveOnce(F, () => bkSave1(F)); }
async function bkSave1(F){
  const f = bkRead(); if (!f.day || !f.t_from || !f.t_to) return toast("حدّد التاريخ والوقت"); if (hm(f.t_to) <= hm(f.t_from)) return toast("وقت النهاية قبل البداية");
  if (!f.data.title && !f.data.comm) return toast("اكتب عنوان الفعالية أو اختر الجالية");
  const id = F.id;
  if (f.status === "ملغى") f.data.off_reason = hoRead($("#bk-ho"));
  if (bkPausedChange(f,S.bks.find(b => b.id === id)) || (!id && bkPaused(f.hall))) return toast(BK_PAUSE);
  /* v382: ما لا يعرضه النموذج (ربط الطلب والمصدر ورقم وثيقة) يبقى، وكان الحفظ يمسحه */
  if (id) { const o0 = T.row("bookings", id); f.data = { ...(o0?.data || {}), ...f.data }; if (!f.data.off_reason || f.status !== "ملغى") delete f.data.off_reason;
    if (!BK_OFF.includes(f.status) && bkClash(f.hall, f.day, f.t_from, f.t_to, id).length) return toast("القاعة محجوزة في هذا الوقت");
    const o = S.bks.find(x => x.id === id), was = o?.status, { data:fd, ...fc } = f;
    try { await T.save("bookings", id, o0.data, fd, fc, Object.fromEntries(Object.keys(fc).map(k => [k, o0[k]]))); } catch (e) { return bkErr(e); } if (was !== f.status) await bkReqSync(o); closeForm(F); render(); return toast("حُفظ الحجز" + (BK_OFF.includes(f.status) ? bkOrphan(id) : "")); }
  const rep = +($("#bk-rep")?.value || 1); const rows = [], skipped = [];
  for (let i = 0; i < rep; i++) { const day = addDays(f.day, 7 * i); if (f.status !== "ملغى" && bkClash(f.hall, day, f.t_from, f.t_to, F["nid" + i]).length) { skipped.push(day); continue; } rows.push({ ...f, day, id:formId(F, "nid" + i) }); }
  if (!rows.length) return toast("القاعة محجوزة في هذا الوقت");
  const same = sentSame(F.nid0, rows); let { data, error } = await sb.from("bookings").insert(rows).select();
  if (error) { const w = await sb.from("bookings").select("*").in("id", rows.map(r => r.id)); if (w.data?.length) { if (!same || w.data.length !== rows.length) return writeFail(SENT_OLD); data = w.data; error = null; } }   /* حُفظت في محاولة ضاع ردها */
  if (error) return bkErr(error); const ids = new Set(rows.map(r => r.id));
  S.bks = [...S.bks.filter(b => !ids.has(b.id)), ...(data || rows)].sort((a, b) => (a.day + a.t_from).localeCompare(b.day + b.t_from));
  closeForm(F); render(); toast(rows.length > 1 ? `تم ${arCount(rows.length, "حجز")}${skipped.length ? `، تُخطّي ${skipped.length} لوجود تعارض (${skipped.map(fmt).join("، ")})` : ""}` : "تم الحجز ✓");
}
function bkErr(e){ if (/المسجد الكبير موقوف/.test(e?.message || "")) return toast(BK_PAUSE); if (e?.code === "23P01" || /overlap/.test(e?.message || "")) { toast("القاعة محجوزة في هذا الوقت، حدّث الصفحة"); loadBks().then(() => { render(); bkAvail(); }); } else writeFail(e); }
function bkWaText(b){ const d = b.data || {};
  return waMsg({ t:"تأكيد حجز القاعة", who:waTo(d.coord), s:"تم تأكيد حجز القاعة.", n:"نرجو الالتزام بالموعد وترك القاعة كما كانت.", end:WA_W,
    d:[["القاعة", hallName(b.hall)], ["اليوم", `${DAYS[dOf(b.day).getDay()]} ${fmt(b.day)}`], ["الوقت", `من ${t12(b.t_from)} إلى ${t12(b.t_to)}`], ["الفعالية", d.title], ["العدد المتوقع", d.count], ["التجهيزات", (d.equip || []).join("، ")]] }); }

/* ---------- Copilot, palette, alerts, data file ---------- */
const hallByText = t => { const k = nkey(t || ""); return HALLS.find(h => k && (nkey(h.name + h.venue).includes(k) || k.includes(nkey(h.name)))) || (/ثنيان|الغانم/.test(t) ? HALLS[0] : null); };
hookOn("palAll", A0 => { const A = A0; if (S.canWrite) A.unshift({ g:"إجراءات", t:"حجز قاعة", s:"ثنيان الغانم · المسجد الكبير", ic:"i-hall", run:() => bkForm(), txt:"حجز قاعه مسرح ثنيان الغانم المسجد الكبير النساء الاداره" });
  for (const b of bkLive().filter(x => x.day >= TODAY).slice(0, 100)) A.push({ g:"حجوزات القاعات", t:`${b.data?.title || "حجز"}، ${hallBy[b.hall]?.name || "قاعة"}`, s:`${fmt(b.day)} · ${bkSpan(b)}`, ic:"i-hall", run:() => bkForm(b.id), txt:[b.data?.title, b.data?.comm, b.data?.coord, hallName(b.hall)].join(" ") });
  return A; }, "add12:_palAll12");
hookOn("boot9", () => { loadBks().then(() => { liveBks(); bellRefresh(); if (S.view === "halls" && $("#drawer").hidden) render(); }); }, "add12:_boot9h");

document.addEventListener("click", async ev => { const shut = drawerNow();
  const t = ev.target.closest("button"); if (!t) return; const D = t.dataset;
  if (D.bknew !== undefined) { if (!S.canWrite) return toast("صلاحيتك عرض فقط"); return bkForm(null, { hall:D.bknew || undefined, day:D.bkday }); }
  if (D.bk) return bkForm(D.bk);
  if (D.bksave !== undefined) return bkSave();
  if (D.hwo !== undefined) { S.f.hwo = D.hwo === "0" ? 0 : (S.f.hwo || 0) + +D.hwo; return render(); }
  if (D.bkprint !== undefined) return printArea("#bk-sheet");
  if (D.bkslot) { const [a, z] = D.bkslot.split("|"); const len = hm($("#bk-to").value) - hm($("#bk-from").value); $("#bk-from").value = a; const e = Math.min(hm(z), hm(a) + len); $("#bk-to").value = `${pad(Math.floor(e / 60))}:${pad(e % 60)}`; return bkAvail(); }
  if (D.bkhall) { $("#bk-hall").value = D.bkhall; return bkAvail(); }
  if (D.bkwa !== undefined) { const b = S.bks.find(x => x.id === S.form?.id); if (!b) return; const ph = b.data?.phone || S.coords.find(c => c.name === b.data?.coord)?.phone; if (!ph) { const ok = await cpCopy(bkWaText(b)); return toast(ok ? "لا يوجد رقم، نُسخت الرسالة" : "لا يوجد رقم هاتف"); } return waOpen(ph, bkWaText(b)); }
  if (D.bkdup !== undefined) { const b = S.bks.find(x => x.id === S.form?.id); if (b) bkForm(null, { hall:b.hall, day:addDays(b.day, 7), t_from:b.t_from, t_to:b.t_to, data:b.data }); return; }
  /* حجز جاء من طلب منسق يُلغى بسببه ولا يُحذف، فيصل المنسق الاعتذار ويبقى الطلب مطابقًا للقاعة */
  if (D.bkdel !== undefined) { const id = S.form?.id, b = S.bks.find(x => x.id === id), off = hoReq(b) && b.status !== "ملغى";
    if (D.sure !== "1") { D.sure = "1"; t.textContent = off ? "تأكيد الإلغاء والاعتذار" : "اضغط مرة أخرى للتأكيد"; if (off && !$("#bk-ho [data-hop]")) { const h = $("#bk-ho"); h.innerHTML = hoPanel(b); t.closest(".rq-tools").before(h); t.scrollIntoView({ block:"end" }); } return; }
    const left = bkOrphan(id);
    if (off) { t.disabled = true; if (!await hallOff(b, hoRead($("#bk-ho")))) { t.disabled = false; return; } shut(); render(); return toast("أُلغي الحجز وأُبلغ المنسق" + left); }
    const { error } = await dbHit(sb.from("bookings").delete().eq("id", id)); if (error) return writeFail(error); S.bks = S.bks.filter(x => x.id !== id); shut(); render(); return toast("حُذف الحجز" + left); }
});
document.addEventListener("input", ev => { if (/^bk-(hall|day|from|to|st)$/.test(ev.target.id)) bkAvail(); });
document.addEventListener("change", ev => { if (/^bk-(hall|day|from|to|st)$/.test(ev.target.id)) bkAvail(); if (ev.target.id === "bk-st" && S.form?.id) { const b = S.bks.find(x => x.id === S.form.id); if (b) $("#bk-ho").innerHTML = ev.target.value === "ملغى" ? hoPanel(b) : ""; } if (ev.target.id === "bk-coord") { const c = S.coords.find(x => x.name === ev.target.value); if (c) { if (c.phone && !$("#bk-phone").value) $("#bk-phone").value = c.phone; if (c.comm && !$("#bk-comm").value) $("#bk-comm").value = c.comm; } } });

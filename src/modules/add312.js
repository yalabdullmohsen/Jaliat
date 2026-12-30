/* ================= v312 (B17 1.1.1، 10/12/2026): مراقبة مزامنة وثيقة + جسر 3.0.1 =================
   1) لوحة «سلامة مزامنة وثيقة» داخل صفحة وثيقة، مصدرها الوحيد wq_sync_health(p_dept): تظهر لمن يقبله الخادم (المالك ورئيس القسم ومدير القسم
      لقسمه)، وتخفي نفسها إن لم توجد الدالة بعد (قبل تطبيق B17) أو رفضها الخادم. أعداد فقط: لا مسارات ملفات ولا نصوص كتب ولا رسائل أخطاء.
      الموعد القادم يُحسب هنا من settings.wq_sync_schedule بالدالة نفسها التي يستعملها الجسر (bridge/sched.js، نسخة مطابقة أدناه يفحصها الاختبار).
   2) المحجوز للمراجعة (تغيّر «الموافقة» لكتاب موجود أثناء الاستدراك): القرار «تطبيق/رفض» بـ wq_review_release للمالك ورئيس القسم فقط
      (الخادم يحكم؛ الأزرار تظهر حين تعيد wq_sync_health حقل المعزول، وهو للمالك ورئيس القسم وحدهما). القائمة من wq_review_list إن وُجدت.
   3) الجسر 3.0.1: يسأل صفحة «إنجاز» عن الجلسة عند موعد المزامنة (الرمز يُمرَّر للدورة فقط ولا يخزّنه الجسر)، ويُبلَّغ بالدخول الجديد،
      وروابط وثيقة تُفتح من خلفية الجسر (كعكة جلسة وثيقة SameSite=Strict تجعل الفتح من «إنجاز» يهبط على صفحة الدخول). */
/*WQS-PURE*/
const WQS_PLAN = (() => {
  const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || "")); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
  const offMin = (tz, t) => { try { const p = {}; for (const x of new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(t))) p[x.type] = x.value;
    return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(t / 60000) * 60000) / 60000); } catch (_) { return 180; } };
  const every = (s, t, off) => { const L = new Date(t + off * 60000), day = L.getUTCDay(), m = L.getUTCHours() * 60 + L.getUTCMinutes(), a = hm(s.work_from), b = hm(s.work_to);
    const work = (Array.isArray(s.work_days) ? s.work_days : []).map(Number).includes(day) && a != null && b != null && m >= a && m < b;
    return Math.max(5, Math.min(1440, Math.round(+(work ? s.work_every_min : s.off_every_min)) || (work ? 15 : 60))); };
  return function plan(s, lastIso, now) {
    if (!s || typeof s !== "object" || s.enabled !== true) return { enabled: false, due: false, next: null };
    // 3.0.2: daily_at «HH:MM» مرة واحدة في أيام العمل (work_days)، ولا شيء في غيرها؛ وتعويض في اليوم نفسه إن فات الموعد (الجهاز نائم)
    const dm = hm(s.daily_at);
    if (dm != null) {
      const dn = Date.parse(lastIso || ""), lastOk = dn > 0 && dn <= now + 3600e3 ? dn : 0, off0 = offMin(s.tz || "Asia/Kuwait", now), L = new Date(now + off0 * 60000);
      const days = (Array.isArray(s.work_days) ? s.work_days : []).map(Number), mid = k => Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), L.getUTCDate() + k);
      const slot = k => mid(k) - off0 * 60000 + dm * 60000, isDay = k => days.includes(new Date(mid(k)).getUTCDay());
      const today = isDay(0) && slot(0) <= now ? slot(0) : null, due = today != null && lastOk < today;
      let next = null; for (let k = 0; k < 8 && next == null; k++) if (isDay(k) && slot(k) > now) next = slot(k);
      return { enabled: true, due, next: due ? now : next };
    }
    const last = Date.parse(lastIso || "");
    if (!(last > 0) || last > now + 3600e3) return { enabled: true, due: true, next: now };
    const off = offMin(s.tz || "Asia/Kuwait", now), end = last + 2 * 864e5;
    let t = last + 5 * 60000;
    while (t < end && t - last < every(s, t, off) * 60000) t += 60000;
    return { enabled: true, due: now >= t, next: t };
  };
})();
/* مزامنة كل ساعة وقت الدوام (قرار يوسف 27/12/2026): hourly_to آخر ساعة. تُترجم إلى موعد الساعة الجارية، أو القادمة إن تمت الجارية، فيفهمها الجسر المثبّت كما هو. ولا مزامنة خارج work_days */
const wqsHour = (s, last, now) => { const hr24 = x => /^(\d{1,2}):00$/.exec(String(x || ""))?.[1], a = hr24(s?.daily_at), b = hr24(s?.hourly_to); if (a == null || b == null) return s;
  const k = new Date(now + 108e5), slot = Math.min(Math.max(k.getUTCHours(), +a), +b), at = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate(), slot) - 108e5, h = Date.parse(last || "") >= at ? (slot < +b ? slot + 1 : +a) : slot;
  return { ...s, daily_at: String(h).padStart(2, "0") + ":00" }; };
const WQS_RUN = [["inserted", "جديد"], ["updated", "محدَّث"], ["unchanged", "بلا تغيير"], ["excluded", "مستبعد"], ["incomplete", "ناقص"], ["denied_dept", "لقسم آخر"], ["failed", "فشل"]];
const WQS_EXCL = { excluded:"ليس من شأن القسم", incomplete:"بلا محتوى", denied_dept:"لقسم آخر", failed:"فشل الحفظ", held_review:"محجوز للمراجعة" };
const WQS_Q = [["unchecked", "لم يُفحص"], ["in_progress", "جارٍ"], ["complete", "مكتمل"], ["none_verified", "بلا مرفقات (متحقق)"], ["temp_failed", "فشل مؤقت"], ["needs_review", "بحاجة لمراجعة"]];
const WQS_OUT = { complete:"مكتملة", partial:"جزئية", att_pending:"مرفقات معلّقة", failed_retryable:"فشل يُعاد", failed_final:"فشل نهائي", auth_wait:"بانتظار الدخول",
  no_new:"لا جديد", superseded:"مغطاة بمزامنة أخرى", unverified:"غير متحقق", done:"تمت", failed:"فشل", pending:"بانتظار جهاز", running:"جارية" };
/* بطاقات اللوحة من رد wq_sync_health وحده (دالة صرفة تُختبر). لا تقرأ إلا الأعداد والأوقات والحالات المعروفة؛ أي مفتاح غير معروف يُهمل */
function wqsCards(H, sched, now){ if (!H || typeof H !== "object") return null;
  const N = v => Math.max(0, Math.round(+v || 0)), C = H.last_run?.counts || {}, Q = H.att_queue || {}, X = H.excluded_24h || {}, R = H.requests_24h || {};
  const pl = WQS_PLAN(wqsHour(sched, H.last_sync, now), H.last_sync, now), lastMs = Date.parse(H.last_sync || ""), ageH = lastMs > 0 ? (now - lastMs) / 36e5 : null;
  const sum = o => Object.values(o).reduce((a, b) => a + N(b), 0);
  return {
    last: { at: lastMs > 0 ? new Date(lastMs).toISOString() : null, tone: ageH == null ? "" : ageH < 6 ? "ok" : ageH < 24 ? "warn" : "bad" },
    mode: H.mode === "primary" ? "أساسي" : H.mode === "shadow" ? "مقارنة" : "—",
    sched: { on: H.schedule_enabled === true && pl.enabled, next: H.schedule_enabled === true && pl.next ? new Date(Math.max(pl.next, now)).toISOString() : null },
    run: { at: H.last_run?.at || null, rows: WQS_RUN.map(([k, t]) => [t, N(C[k])]), held: N(C.held_review) },
    excl: Object.keys(WQS_EXCL).filter(k => N(X[k])).map(k => [WQS_EXCL[k], N(X[k])]),
    queue: WQS_Q.map(([k, t]) => [t, N(Q[k]), k]), qBad: N(Q.needs_review) + N(Q.temp_failed),
    quar: H.att_quarantined == null ? null : N(H.att_quarantined),
    held: H.held_review == null ? null : N(H.held_review),
    reqOpen: N(H.requests_open), req24: Object.keys(WQS_OUT).filter(k => N(R[k])).map(k => [WQS_OUT[k], N(R[k])]), req24n: sum(Object.fromEntries(Object.keys(WQS_OUT).map(k => [k, R[k]]))),
    docs: N(H.docs) }; }
/*WQS-PURE-END*/
if (typeof module !== "undefined") module.exports = { hour: wqsHour, plan: WQS_PLAN, cards: wqsCards };

if (typeof window !== "undefined") {
  const WQS = { h:null, at:0, busy:false, off:false, sched:null, holds:null, hAt:0, hOff:false };
  async function wqsLoad(force){
    if (WQS.off || WQS.busy || !S.canWrite || (!force && WQS.at && Date.now() - WQS.at < 6e4)) return;
    WQS.busy = true;
    try {
      const { data, error } = await sb.rpc("wq_sync_health", { p_dept:null });
      if (error) { if (["PGRST202", "42883", "42501"].includes(error.code) || /forbidden|function/i.test(error.message || "")) WQS.off = true; WQS.h = null; }
      else WQS.h = data && typeof data === "object" ? data : null;
      if (WQS.h) { const { data: st } = await sb.from("settings").select("value").eq("key", "wq_sync_schedule").maybeSingle(); WQS.sched = st?.value || null; }
      if (WQS.h && WQS.h.att_quarantined != null && (+WQS.h.held_review || 0) > 0) await wqsHolds();
    } catch (e) { logErr("add312:health", e); }
    finally { WQS.busy = false; WQS.at = Date.now(); }
    if (S.view === "watheqa" && $("#drawer").hidden) render(); }
  /* قائمة المحجوز (المالك ورئيس القسم): wq_review_list إن وُجدت؛ وإلا يبقى العدد وحده */
  async function wqsHolds(){ if (WQS.hOff) return;
    const { data, error } = await sb.rpc("wq_review_list", { p_dept:null });
    if (error) { WQS.hOff = true; WQS.holds = null; return; }
    WQS.holds = (Array.isArray(data) ? data : []).filter(x => x && x.id != null).slice(0, 50); }
  const pairs = L => L.length ? `<div class="wqs-l">${L.map(([t, n]) => `<span class="chip">${esc(t)} <b class="num">${n}</b></span>`).join("")}</div>` : `<span class="s">لا شيء</span>`;
  function wqsHoldsHTML(c){ if (!c.held) return "";
    const boss = c.quar != null, L = WQS.holds;
    const row = h => { const w = (S.wq || []).find(x => String(x.id) === String(h.doc_id)), no = w?.no || h.doc_id;
      return `<div class="wqx-fi"><span><b>الكتاب <bdi dir="ltr" class="num">${esc(no)}</bdi></b><span class="s">«الموافقة»: ${h.approval_from ? "نعم" : "لا"} ← ${h.approval_to ? "نعم" : "لا"} · ${wqxWhen(h.at)}</span></span>
        ${w ? `<button type="button" class="btn btn-ghost" data-wq="${esc(w.id)}">فتح الكتاب</button>` : ""}
        <button type="button" class="btn" data-wqshold="${esc(h.id)}" data-ok="1">تطبيق التغيير</button><button type="button" class="btn btn-ghost" data-wqshold="${esc(h.id)}" data-ok="0">رفض</button></div>`; };
    return `<div class="wqs-hold"><b>${ei("shield")}بحاجة لمراجعة: تغيّر «الموافقة» في كتب موجودة <span class="num">${c.held}</span></b>
      <span class="s">لم يُطبَّق التغيير ولم يصدر عنه إشعار أو تصريح. «تطبيق» يعتمده ويطلق آثاره، و«رفض» يبقي الكتاب كما هو.</span>
      ${!boss ? `<span class="s">القرار للمالك ورئيس القسم.</span>` : L ? L.map(row).join("") : `<span class="s">قائمة القرار تُفعَّل بعد تحديث قاعدة البيانات.</span>`}</div>`; }
  function wqsPanel(){ if (!S.canWrite || WQS.off) return ""; wqsLoad(); const c = wqsCards(WQS.h, WQS.sched, Date.now()); if (!c) return "";
    const bad = c.last.tone === "bad" || c.qBad > 0 || c.held > 0 || c.run.rows[6][1] > 0;
    const br = S.brSched?.state === "login" ? `<p class="s bad-t">${ei("warn")}الجدولة متوقفة على هذا الجهاز حتى تسجّل الدخول من جديد (في إنجاز أو وثيقة).</p>` : "";
    return `<details class="panel wqx-mon wqs" ${bad ? "open" : ""}><summary class="panel-b"><b>${ei("chart")}سلامة مزامنة وثيقة</b><span class="chip ${c.last.tone}">${c.last.at ? "آخر مزامنة " + wqxWhen(c.last.at) : "لم تُسجَّل مزامنة"}</span></summary><div class="panel-b">${br}
      <div class="wqx-kpis">${[wqxTile("آخر مزامنة", c.last.at ? wqxWhen(c.last.at) : "—", "", c.last.tone), wqxTile("الوضع", c.mode, c.mode === "أساسي" ? "المحرك الجديد يكتب" : "المسار القديم يكتب والجديد يقارن"),
        wqxTile("الجدولة", c.sched.on ? "مفعّلة" : "معطّلة", c.sched.on ? "الموعد القادم " + wqxWhen(c.sched.next) : "المزامنة بضغطة «مزامنة الآن»", c.sched.on ? "ok" : ""),
        wqxTile("الكتب", String(c.docs), "في القسم"), wqxTile("طلبات مفتوحة", String(c.reqOpen), "", c.reqOpen ? "warn" : ""),
        ...(c.quar != null ? [wqxTile("ملفات معزولة", String(c.quar), "بانتظار قرار الاحتفاظ", c.quar ? "warn" : "")] : [])].join("")}</div>
      <div class="wqs-g"><b>آخر دورة</b><span class="s">${c.run.at ? wqxWhen(c.run.at) : "لم تُسجَّل دورة بعد"}</span>${pairs(c.run.rows.filter(([, n]) => n).concat(c.run.held ? [["محجوز للمراجعة", c.run.held]] : []))}</div>
      <div class="wqs-g"><b>المستبعد خلال 24 ساعة</b>${pairs(c.excl)}</div>
      <div class="wqs-g"><b>طابور المرفقات</b>${pairs(c.queue.filter(([, n]) => n).map(([t, n]) => [t, n]))}</div>
      <div class="wqs-g"><b>طلبات المزامنة خلال 24 ساعة</b>${pairs(c.req24)}</div>
      ${wqsHoldsHTML(c)}</div></details>`; }

  hookOn("vWatheqa", h => { const p = wqsPanel(); if (!p) return h; const i = h.indexOf('<details class="panel wqx-mon"');
    return i < 0 ? p + h : h.slice(0, i) + p + h.slice(i); }, "add312:vWatheqa");

  document.addEventListener("click", async ev => { const b = ev.target.closest("[data-wqshold]"); if (!b) return; ev.preventDefault();
    const apply = b.dataset.ok === "1";
    if (apply && !(await uiConfirm("ستعمل آثاره (الإشعارات وفحص التصاريح) كأنه وصل الآن.", { title:"تطبيق تغيّر «الموافقة» على هذا الكتاب؟", ok:"تطبيق التغيير", tone:"warn" }))) return;
    b.disabled = true;
    const { data, error } = await sb.rpc("wq_review_release", { p_hold:+b.dataset.wqshold, p_apply:apply });
    if (error) { b.disabled = false; return toast(error.code === "42501" ? "القرار للمالك ورئيس القسم" : "تعذّر حفظ القرار، حاول مرة أخرى"); }
    toast(data === "applied" ? "طُبّق التغيير ✓" : data === "rejected" ? "رُفض التغيير، وبقي الكتاب كما هو ✓" : "سبق اتخاذ قرار فيه");
    WQS.hOff = false; await wqsLoad(true); if (apply && typeof loadWq === "function") loadWq().then(() => render(), e => logErr("add312:loadWq", e)); });

  /* ---------- الجسر 3.0.1 ---------- */
  const br301 = () => { const d = document.documentElement.dataset; return d.copilotBridge === "ready" && d.copilotBridgeSched === "1"; };
  /* الجسر يسأل كل دقيقة: الجدولة وآخر مزامنة تُقرآن من الخادم كل 5 دقائق، وفورًا إن حان الموعد حتى لا تتكرر دورة تمت على جهاز آخر */
  let brC = null;
  const brSc = by => wqsHour(by.wq_sync_schedule, by.watheqa_sync?.last || "", Date.now()), brDue = by => !!WQS_PLAN(brSc(by), by.watheqa_sync?.last || "", Date.now()).due;
  async function brRows(){ const by = brC?.by; if (by && Date.now() - brC.at < 3e5 && !brDue(by)) return by;
    const { data, error } = await sb.from("settings").select("key,value").in("key", ["wq_sync_schedule", "watheqa_sync"]); if (error) { brC = null; return {}; }
    brC = { at:Date.now(), by:Object.fromEntries((data || []).map(r => [r.key, r.value])) }; return brC.by; }
  // سؤال الجسر عند موعد المزامنة: الجلسة الحالية والجدولة وآخر مزامنة. للكاتبين فقط؛ الرمز لا يُحفظ في الإضافة
  window.addEventListener("message", async e => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== "jaliyat-auth-req" || typeof e.data.n !== "string") return;
    const n = e.data.n, post = o => window.postMessage({ type:"jaliyat-auth", n, ...o }, location.origin);
    const was = S.brSched?.due; S.brSched = { state:e.data.state === "login" ? "login" : "ok", at:Date.now(), due:was };
    try {
      if (!S.me || !S.canWrite || S.me.active === false || !wqOn()) return post({ none:true });
      const { data: { session } } = await sb.auth.getSession(); if (!session?.access_token) return post({ none:true });
      const by = await brRows(); WQS.sched = by.wq_sync_schedule || WQS.sched;
      S.brSched.due = S.brSched.state === "login" && brDue(by); if (!!was !== S.brSched.due && S.view === "home" && $("#drawer").hidden) render();
      post({ token:session.access_token, anon:SB_KEY, dev:devId311(), sched:brSc(by) || null, last:by.watheqa_sync?.last || "", since:WQNOW.since(by.watheqa_sync || null, S.wq), ids:await wqHeldIds(by.watheqa_sync?.last) });
    } catch (er) { logErr("add312:auth", er); post({ none:true }); } });
  // دخول جديد في «إنجاز» يرفع إيقاف الجدولة على هذا الجهاز
  try { Promise.resolve(typeof $P === "undefined" || $P).then(() => sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_IN" && br301()) window.postMessage({ type:"jaliyat-signed-in" }, location.origin); })); } catch (e) { logErr("add312:auth-ev", e); }
  // روابط وثيقة: من خلفية الجسر حين يتوفر 3.0.1 (قاعدة عامة لكل رابط في النظام)
  document.addEventListener("click", ev => { const a = ev.target.closest('a[href^="https://watheqa.awqaf.gov.kw/"]'); if (!a || !br301() || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
    const u = new URL(a.href); ev.preventDefault(); window.postMessage({ type:"jaliyat-wq-open", path:u.pathname + u.search }, location.origin); }, true);
}

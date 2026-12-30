/* JL-SYNC / JL-SYNC-2 (طلب يوسف 2026-11-28): «مزامنة الآن» في بطاقة وثيقة وصفحتها، من أي جهاز.
   يسجّل طلبًا (wq_sync_now). إن كان جسر إنجاز 2.6 على هذا الجهاز: يلتقط الطلب بنفسه (wq_sync_claim_me)، ويقرأ وثيقة
   بجلسة الموظف فيها، ويرسل الكتب إلى watheqa-ingest بجلسة المستخدم في «إنجاز»؛ وإلا بقي الطلب لأي جهاز متصل بوثيقة (wq_sync_poll).
   المحفّز يغلق الطلب «تم» حين تصل المزامنة. المزامنة الدورية متوقفة مؤقتًا بعلَم settings.wq_sync_auto. */
const WQNOW = {
  CLAIM_S: 120,   // لا جسر على هذا الجهاز: ينتظر دقيقتين أن يلتقطه جهاز آخر متصل بوثيقة
  RUN_S: 600,     // والمزامنة تكتمل خلال 10 دقائق من التقاطها
  POLL_MS: 4000,
  BRIDGE_V: 2.6,
  LOGIN: "جلسة وثيقة منتهية على هذا الجهاز: افتح وثيقة وسجّل الدخول ثم أعد «مزامنة الآن»",
  /* حالة الطلب للواجهة (دالة صرفة تُختبر): idle | pending | running | done | failed. step: خطوة الجسر الجارية إن وُجدت */
  state(req, sync, now, step){
    if (!req) return { phase:"idle", text:"" };
    const t = s => s ? new Date(s).getTime() : NaN, at = t(req.requested_at), last = t(sync && sync.last);
    if (req.status === "done" || (last >= at)) return { phase:"done", text:"✓ تمت المزامنة الآن" };
    /* ضغطة ثانية ومزامنة سابقة تعمل: ليس عطلًا، والكتب وصلت أو تصل من السابقة */
    if (req.status === "failed" && /مزامنة أخرى جارية/.test(req.error || "")) return { phase:"done", text:at - last < 6e5 ? "✓ اكتملت المزامنة قبل قليل، لا حاجة لإعادتها" : "المزامنة السابقة ما زالت تعمل على هذا الجهاز، وتظهر الكتب عند اكتمالها" };
    if (req.status === "failed") return { phase:"failed", text:`✗ ${req.error === "login" ? WQNOW.LOGIN : req.error || "تعذّرت المزامنة"}` };
    if (sync && sync.state === "login") return { phase:"failed", text:`✗ ${WQNOW.LOGIN}` };
    if (req.status === "pending")
      return (now - at) / 1e3 > WQNOW.CLAIM_S
        ? { phase:"failed", text:`✗ لم تبدأ المزامنة: لا كمبيوتر متصل بوثيقة الآن. افتح «إنجاز» ووثيقة على كمبيوتر عليه الجسر، واضغط «مزامنة الآن» منه` }
        : { phase:"pending", text:"جارٍ… بانتظار جهاز متصل بوثيقة" };
    // B15-bridge: عقد إيجار على الخادم؛ انتهاؤه = الجهاز الذي التقط الطلب توقف (إغلاق المتصفح مثلًا)، فيُستأنف بضغطة جديدة من أي جهاز
    if (req.status === "running" && req.lease_until && t(req.lease_until) < now)
      return { phase:"failed", text:"✗ توقفت المزامنة على الجهاز الذي التقطها. اضغط «مزامنة الآن» لاستئنافها" };
    if (req.status === "running")
      return (now - (t(req.claimed_at) || at)) / 1e3 > WQNOW.RUN_S
        ? { phase:"failed", text:"✗ بدأت المزامنة ولم تكتمل خلال 10 دقائق" }
        : { phase:"running", text:`جارٍ… ${step || "المزامنة تعمل الآن"}` };
    return { phase:"idle", text:"" };
  },
  /* يزامن هذا الجهاز بنفسه إن كان عليه جسر 2.6 فأعلى */
  bridgeOk(ds){ return !!ds && ds.copilotBridge === "ready" && parseFloat(ds.copilotBridgeV || "0") >= WQNOW.BRIDGE_V; },
  /* بداية نافذة القراءة: يومان قبل آخر مزامنة (بتوقيت الكويت كما يعرضه وارد وثيقة)، وبلا مزامنة سابقة يقرأ الكل */
  /* الجسر يفتح ما تغيّر «آخر إجراء» فيه بعد هذا الموعد فقط، وكتابنا يبقى تاريخه يوم إرساله ولو وصل رده. فتبدأ النافذة من أقدم كتاب
     ينتظر ردًا خلال 25 يومًا (حد الجسر 150 كتابًا في المزامنة)، فيُفتح كل كتاب بلا رد في كل مزامنة */
  OPEN_DAYS: 25,
  since(sync, docs, now){ const l = sync && sync.last ? new Date(sync.last).getTime() : NaN; if (!(l > 0)) return "";
    const wqT = t => new Date(t + 3 * 36e5).toISOString().slice(0, 16), base = wqT(l - 2 * 864e5), min = wqT((now || Date.now()) - WQNOW.OPEN_DAYS * 864e5);
    const L = Array.isArray(docs) ? docs : [], wnD = s => String(s || "").replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, "$3-$2-$1"), rep = new Map(L.filter(w => w.dir === "in" && w.parent).map(w => [String(w.parent), wnD(w.doc_date)]));
    /* وصل رده وحركة كتابه عندنا أقدم من الرد: كُتب ولم نرَ رجوعه، فيبقى في النافذة حتى تُقرأ عودته (وعليها ينتظر تصريحه) */
    const wnD0 = min.slice(0, 10), done = { has:id => rep.has(id) && !(rep.get(id) >= wnD0 && rep.get(id) >= wnA(L.find(w => String(w.id) === id)?.last_action)) }, wnA = s => String(s || "").slice(0, 10).replace(/\//g, "-");
    return L.filter(w => w.dir === "out" && /^\d{4}-\d{4}$/.test(w.no || "") && !done.has(String(w.id)))
      .map(w => (/^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}:\d{2})/.exec(w.last_action || "") || []).slice(1)).filter(m => m.length).map(m => `${m[0]}-${m[1]}-${m[2]}T${m[3]}`)
      .filter(t => t >= min).reduce((a, t) => t < a ? t : a, base); },
  /* كتبنا التي تذكر صفحتها ردًا ليس عندنا (2611-5140 وافقت الجهة عليه في 23/11/2026 ولم يصل): يفتحها الجسر مهما قدمت، الأحدث أولًا.
     وما بقي ناقصًا بعد المزامنة في ثلاثة أيام لا يُطلب ثانية (tried: رقم الكتاب ← أيام آخر مزامنة ناجحة وقت طلبه، وأولها يسبق المحاولة) */
  kids(docs, tried, day){ const L = Array.isArray(docs) ? docs : [], have = new Set(L.map(w => String(w.id)));
    return L.filter(w => w.dir === "out" && (w.links || []).some(k => /^\d{1,12}$/.test(k) && !have.has(String(k)))).map(w => String(w.id))
      .filter(id => { const d = tried[id] || []; return d.includes(day) || d.length < 4; }).sort((a, b) => b - a); }
};
if (typeof module !== "undefined") module.exports = WQNOW;

let wqNowBtn, wqNowLine, wqNowGo;   /* زر «مزامنة الآن» وسطر حالته: بطاقة الرئيسية (add95) وصفحة وثيقة */
if (typeof window !== "undefined") {
  S.wqReq = null; S.wqStep = "";
  const busy = () => ["pending", "running"].includes(WQNOW.state(S.wqReq, S.wqSync, Date.now()).phase);
  wqNowBtn = () => !S.canWrite || !wqOn() ? "" : `<button type="button" class="btn" data-wqnow ${busy() ? "disabled" : ""}>${busy() ? "جارٍ…" : "مزامنة الآن"}</button>`;
  wqNowLine = () => { if (!S.canWrite || !wqOn()) return ""; const st = WQNOW.state(S.wqReq, S.wqSync, Date.now(), S.wqStep);
    return st.text ? `<span class="s wqnow ${st.phase === "failed" ? "bad-t" : ""}" role="status">${esc(st.text)}</span>` : ""; };

  let timer = null;
  async function wqNowTick(){
    try {
      const { data } = await sb.from("watheqa_sync_requests").select("*").eq("id", S.wqReq.id).maybeSingle();
      if (data) S.wqReq = data;
      await woSyncLoad();
    } catch (e) { logErr("add161", e); }
    if (!busy()) { clearInterval(timer); timer = null; S.wqStep = ""; WQNOW.after?.(WQNOW.state(S.wqReq, S.wqSync, Date.now()).phase === "done"); }
    render();
  }
  // الجسر يبلّغ بخطواته: «فتح وثيقة» ← «قراءة الكتب…» ← تمّ/تعذّر (الفشل يُسجَّل على الطلب ليراه الجميع)
  window.addEventListener("message", async e => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== "jaliyat-wq-sync-status" || !S.wqReq || String(S.wqReq.id) !== String(e.data.id)) return;
    if (e.data.state === "working") { S.wqStep = String(e.data.step || ""); wqRenew(); render(); return; }
    if (e.data.state === "failed") await sb.rpc("wq_sync_fail_me", S.wqLease ? { p_id: S.wqReq.id, p_error: String(e.data.error || ""), p_token: S.wqLease } : { p_id: S.wqReq.id, p_error: String(e.data.error || "") });
    S.wqLease = null;
    if (e.data.state === "done") toast(e.data.miss?.length ? `تمت المزامنة، ولم يُفتح ${arCount(e.data.miss.length, "رد")}: ${e.data.miss.join("، ")}` : `✓ تمت المزامنة: قُرئ ${arCount(e.data.read || 0, "كتاب")}${e.data.subs ? `، والردود كلها (${e.data.subs} من ${e.data.subs})` : ""}`);
    wqNowTick();
  });
  // تجديد عقد الإيجار ما دام الجسر يبلّغ بخطوات (كل دقيقة على الأكثر)
  let renewAt = 0;
  async function wqRenew(){ if (!S.wqLease || Date.now() - renewAt < 60000) return; renewAt = Date.now();
    const { error } = await sb.rpc("wq_sync_renew", { p_id: S.wqReq.id, p_token: S.wqLease }); if (error) logErr("add161:renew", error); }
  async function syncHere(req){
    // B15-bridge: التقاط بعقد إيجار ومعرّف هذا الجهاز؛ لا يبدأ الجسر إلا إن التقطه هذا الجهاز فعلًا
    let { data: c, error } = await sb.rpc("wq_sync_claim_me", { p_id: req.id, p_device: devId311() });
    if (error?.code === "PGRST202") ({ data: c, error } = await sb.rpc("wq_sync_claim_me", { p_id: req.id })); // قبل تطبيق B15-bridge
    if (error) { logErr("add161:claim", error); return; }
    if (!c || (c.claim_device !== undefined && c.claim_device !== devId311())) { toast("المزامنة جارية على جهاز آخر، تُستأنف هنا إن توقف"); return; }
    S.wqReq = c; S.wqLease = c.claim_token || null; renewAt = Date.now();
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.access_token) return;
    S.wqStep = "فتح وثيقة على هذا الجهاز"; render();
    window.postMessage({ type: "jaliyat-wq-sync", job: { id: req.id, url: `${SB_URL}/functions/v1/watheqa-ingest`, token: session.access_token, anon: SB_KEY, since: WQNOW.since(S.wqSync, S.wq), max: 300, ids: await wqHeldIds(S.wqSync?.last) } }, location.origin);
  }
  /* يطلب المزامنة (زر وثيقة وزر التصاريح)؛ يعيد false إن لم يُسجَّل الطلب */
  wqNowGo = async () => { if (!wqOn()) return false; if (busy()) return true;
    const { data, error } = await sb.rpc("wq_sync_now");
    if (error || !data) { toast(error?.code === "42501" ? "لا تملك صلاحية طلب المزامنة" : "تعذّر تسجيل طلب المزامنة، حاول مرة أخرى"); return false; }
    S.wqReq = data; S.wqStep = ""; render();
    if (WQNOW.bridgeOk(document.documentElement.dataset)) await syncHere(data);
    clearInterval(timer); timer = setInterval(wqNowTick, WQNOW.POLL_MS); return true; };
  document.addEventListener("click", async ev => { const b = ev.target.closest("[data-wqnow]"); if (!b) return; ev.preventDefault(); if (busy()) return;
    b.disabled = true; if (!await wqNowGo()) b.disabled = false; });
}

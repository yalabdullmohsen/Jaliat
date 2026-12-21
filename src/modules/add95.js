/* ================= v95 (JL-4): تراكم الإشعارات + حالة مزامنة وثيقة ================= */
/* 1) ثلاث درجات بنفس تصنيف الخادم notif_tier: عاجل / يحتاج إجراء / للعلم (للعلم بلا شارة، في ملخص يومي) */
const NT_URGENT = ["wq_sync_late", "wq_no", "task_due", "booking_today", "request_waiting"];
const NT_INFO = ["wq_ok", "weekly", "monthly_report", "task_progress", "task_seen", "task_done", "question_seen", "permit_issued", "request_status", "act_changed", "note_new", "sermon_rec", "test", "chat_team"];
NKIND.unshift(["wq_sync", "i-doc", "--bad", "مزامنة وثيقة"], ["wq", "i-doc", "--t1", "وثيقة"], ["client_err", "i-log", "--bad", "أخطاء النظام"], ["pending_items", "i-inbox", "--warn", "معلّق"]);
const nTier = n => n.tier || (NT_URGENT.includes(n.kind) ? "urgent" : NT_INFO.includes(n.kind) ? "info" : "action");
S.ntfLive = null; S.ntfCount = null; /* ntfLive: هل عمود الأرشفة موجود في القاعدة؛ ntfCount: عدد ما يحتاج إجراءً غير المقروء في القاعدة كلها لا آخر 80 */

/* التحميل: غير المؤرشف فقط، والعدّ من الخادم */
loadNtf = async function(){
  const uid=S.me?.id;if(!uid)return;
  let q = await sb.from("notifications").select("*").eq("user_id", uid).is("archived_at", null).order("created_at", { ascending:false }).limit(150);
  if(S.me?.id!==uid)return;
  if (q.error && /archived_at/.test(q.error.message || "")) { S.ntfLive = false; q = await sb.from("notifications").select("*").eq("user_id", uid).order("created_at", { ascending:false }).limit(150); }
  else if (!q.error) S.ntfLive = true;
  if(S.me?.id!==uid)return;
  if (q.error) return console.warn("loadNtf", q.error);
  S.ntf = q.data || []; await ntfCountLoad();
};
async function ntfCountLoad(){
  const uid=S.me?.id;if(!uid)return;
  let q = sb.from("notifications").select("id", { count:"exact", head:true }).eq("user_id", uid).is("read_at", null).not("kind", "in", `(${NT_INFO.join(",")})`);
  if (S.ntfLive) q = q.is("archived_at", null);
  const { count, error } = await q;if(S.me?.id!==uid)return;
  S.ntfCount = error ? null : Math.max(0, count - ntfLocal(false)); /* ما هو خارج المحمّل فقط */
}
const ntfLocal = (visible=true) => S.ntf.filter(x => !x.read_at && nTier(x) !== "info" && (!visible || ntVisible(x))).length;
const ntfUnread = () => (S.ntfCount || 0) + ntfLocal();
bellRefresh = function(){ const b = $("#bell"); if (!b) return; const n = ntfUnread(); const bn = b.querySelector(".bn"); bn.textContent = n > 99 ? "99+" : n || ""; bn.hidden = !n; b.classList.toggle("off", !S.push.on && S.push.sup); };

/* تعليم الكل مقروءًا: كل غير المقروء في القاعدة لا المحمّل فقط */
async function ntfReadAll(){ const now = new Date().toISOString(); S.ntf.forEach(x => { if (!x.read_at) x.read_at = now; }); S.ntfCount = 0; bellRefresh();
  const { error } = await sb.from("notifications").update({ read_at:now }).eq("user_id", S.me.id).is("read_at", null); if (error) return writeFail(error); toast("عُلّمت كل الإشعارات مقروءة"); }

/* 2) تجميع المتشابه: نفس النوع في نفس اليوم (3 فأكثر) صف واحد يتوسّع */

document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.nall !== undefined) { ev.stopImmediatePropagation(); ev.preventDefault(); ntfReadAll().then(() => { $("#bell-pop")?.remove(); bellOpen(); }); return; }
  if (t.dataset.ngread) { ev.stopImmediatePropagation(); ev.preventDefault(); ntfRead(t.dataset.ngread.split(",").map(Number)).then(() => { $("#bell-pop")?.remove(); bellOpen(); }); }
}, true);

/* 3) إعداد لكل مستخدم: الإشعار الفوري للعاجل فقط أو للكل */
const _nSettings95 = nSettings;
nSettings = function(){ _nSettings95(); const m = S.prefs.push_mode || "all";
  document.querySelector("#drawer .fld")?.insertAdjacentHTML("beforebegin", `<div class="fld"><label>الإشعار الفوري على الجهاز</label>
    <label><input type="radio" name="npm" value="all"${m === "all" ? " checked" : ""}> كل ما يحتاج إجراء والعاجل</label>
    <label><input type="radio" name="npm" value="urgent"${m === "urgent" ? " checked" : ""}> العاجل فقط (والباقي يبقى في الجرس)</label>
    <span class="hint">«للعلم» لا يصل فوريًا أبدًا، ويظهر في ملخص يومي داخل الجرس.</span></div>`); };
const _nSave95 = nSave;
nSave = async function(){ const v = document.querySelector('input[name="npm"]:checked')?.value;
  if (v && v !== (S.prefs.push_mode || "all")) { const { error } = await sb.from("notif_prefs").upsert({ user_id:S.me.id, off:S.prefs.off || [], push_mode:v }, { onConflict:"user_id" });
    if (error) return /push_mode/.test(error.message || "") ? toast("إعداد الإشعار الفوري يعمل بعد تحديث قاعدة البيانات") : writeFail(error);
    S.prefs.push_mode = v; }
  return _nSave95(); };

/* 4) «المطلوب منك الآن»: يخرج منه ما ينتظر قرار رئيس القسم (المنجز والملغى خارج أصلًا) */
const _myWork95 = myWork;
myWork = function(){ const W = _myWork95(); if (!W) return W; const wait = new Set(S.tasks.filter(t => t.waiting === "mgr").map(t => `data-task="${t.id}"`));
  W.now = W.now.filter(x => !wait.has(x.a)); return W; };

/* 5) حالة مزامنة وثيقة: آخر مزامنة بالوقت الدقيق، وتحذير بسببه إن تأخرت */
const WQ_LATE_H = 24;
/* v379: إعداد المزامنة لقسم الجاليات (رجال) وحده؛ بقية الأقسام تُقرأ حالتها من كتبها هي، ولا تحذير بتأخر مزامنة لم تبدأ */
function wqSyncInfo(){ const other = typeof jlSec === "function" && jlSec() !== "com_m", own = other ? (S.wq || []).reduce((a, w) => (w.synced_at || "") > a ? w.synced_at : a, "") : "";
  if (other && !own) return { none:true, last:null, late:false, since:"", why:"تظهر كتب القسم هنا بعد ربطه بوثيقة." };
  const sy = other ? { last:own } : S.wqSync || {}, last = sy.last || null, h = last ? (Date.now() - new Date(last)) / 36e5 : Infinity;
  const late = h > WQ_LATE_H, login = sy.state === "login";
  const since = !last ? "" : h < 1 ? `قبل ${arCount(Math.max(1, Math.round(h * 60)), "دقيقة", { acc:1 })}` : h < 48 ? `قبل ${arCount(Math.round(h), "ساعة", { acc:1 })}` : `قبل ${arCount(Math.floor(h / 24), "يوم", { acc:1 })}`;
  const why = login ? "جلسة وثيقة منتهية: سجّل دخولك في وثيقة ثم اضغط «مزامنة الآن»."
    : !last ? "لم تصل أي بيانات من وثيقة بعد." : late ? "لم تصل بيانات من وثيقة: افتح وثيقة على هذا الجهاز أو أي جهاز عليه جسر إنجاز، ثم اضغط «مزامنة الآن»." : "";
  return { last, late:late || login, since, why }; }
function wqSyncLine(){ const I = wqSyncInfo(); if (I.none) return `<span class="wqsy">وثيقة غير مربوطة بهذا القسم بعد</span>`;
  return `<span class="wqsy ${I.late ? "late" : "ok"}">${I.late ? "⚠ لم تتم المزامنة" : "✓ آخر مزامنة"}${I.last ? `: ${I.since} (${esc(fmtTime(I.last))})` : ""}</span>`; }
function wqSyncCard(){ if (!S.canWrite) return ""; const I = wqSyncInfo(); if (I.none) return "";
  return `<div class="panel wqsy-card ${I.late ? "late" : ""}"><div class="panel-b"><div><b>وثيقة</b> ${wqSyncLine()}${I.why ? `<span class="s">${esc(I.why)}</span>` : ""}</div>
    <div class="br-acts">${I.late ? `<button type="button" class="btn" data-ext="${WATHEQA}">فتح وثيقة</button>` : ""}<button type="button" class="btn btn-ghost" data-go="watheqa">صفحة وثيقة</button></div></div></div>`; }
const _vHome95 = vHome;
vHome = function(){ return wqSyncCard() + _vHome95(); };
const _vWatheqa95 = vWatheqa;
vWatheqa = function(){ const h = _vWatheqa95(), I = wqSyncInfo();
  return h.replace(/(<span class="s">)(?:⚠ جلسة وثيقة منتهية[^·]*|آخر مزامنة: [^·]*)·/, `$1${wqSyncLine()}${I.why ? ` ${esc(I.why)}` : ""} ·`); };
/* كل كتاب لم يُحفظ بعد في وثيقة: وسم «لم تتم مزامنته» ومدة الانتظار */
const woWait = o => { const h = (Date.now() - new Date(o.created_at)) / 36e5; return h < 1 ? `${arCount(Math.max(1, Math.round(h * 60)), "دقيقة")}` : h < 48 ? `${arCount(Math.round(h), "ساعة")}` : `${arCount(Math.floor(h / 24), "يوم")}`; };
const _woPanel95 = woPanel;
woPanel = function(){ let h = _woPanel95(); if (!S.wqOut) return h;
  for (const o of S.wqOut.filter(o => o.status === "pending" || o.status === "working")) h = h.replace(`<span class="num">ك-${o.no}</span>`, `<span class="num">ك-${o.no}</span><span class="chip ${(Date.now() - new Date(o.created_at)) / 36e5 > WQ_LATE_H ? "bad" : "warn"}">لم تتم مزامنته · ينتظر ${woWait(o)}</span>`);
  return h; };

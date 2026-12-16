/* ================= v35: WhatsApp helpers (send to a coordinator) ================= */
var waGo;

/* ================= v35b: Microsoft account (OneDrive backups) belongs to each «إنجاز» user, never shared ================= */
// MSAL keeps signed-in Microsoft accounts per browser; pick only the one this user linked himself.
const msKey = () => "ms-acct:" + (S.me?.id || "");
function msPick(){ if (!MS.app || !S.me?.id) return; const all = MS.app.getAllAccounts(); let want = LS.get(msKey(), "");
  if (!want && OD.cfg?.acct) { const a = all.find(x => x.username === OD.cfg.acct); if (a) { want = a.homeAccountId; LS.set(msKey(), want); } }
  MS.account = (want && all.find(a => a.homeAccountId === want)) || null; try { MS.app.setActiveAccount(MS.account); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } }
const _msInit35 = msInit;
msInit = async function(){ const a = await _msInit35(); msPick(); return a; };
const _msToken35 = msToken;
msToken = async function(interactive, scopes){ await msInit(); const t = await _msToken35(interactive, scopes); if (MS.account) LS.set(msKey(), MS.account.homeAccountId); return t; };
// OneDrive backup settings: one per user (his own OneDrive, his own schedule)
const odKey = () => "onedrive:" + (S.me?.id || "");
odCfgLoad = async function(){ const { data } = await sb.from("settings").select("*").eq("key", odKey()).maybeSingle(); if (data?.value) return OD.cfg = data.value;
  // one-time move: the old shared setting stays with whoever set it up, nobody else inherits it
  const { data:old } = await sb.from("settings").select("*").eq("key", "onedrive").maybeSingle(), me = [S.me?.name, S.me?.username].filter(Boolean);
  if (old?.value?.by && me.includes(old.value.by)) { OD.cfg = old.value; await msInit(); const a = MS.app?.getAllAccounts().find(x => x.username === old.value.acct); if (a) { LS.set(msKey(), a.homeAccountId); msPick(); } try { await odCfgSave({}); } catch (e) { logErr("add35", e); } return OD.cfg; }
  return OD.cfg = { freq:"off", last:null, by:"", files:0 }; };
odCfgSave = async function(v){ OD.cfg = { ...(OD.cfg || {}), ...v }; const { error } = await setSave(odKey(), OD.cfg); if (error) throw error; };

/* ================= v36: letters submitted from «إنجاز» go to Watheqa automatically (outbox → scheduled task saves the draft) ================= */
S.wqOut = null;
// coordinator name for the letter notes: from the request, else from the community's coordinator (one community per coordinator)
const _letterData36 = letterData;
letterData = function(src){ const L = _letterData36(src); if (L && !L.coord) { const c = S.comms.find(x => x.name === L.comm); L.coord = c?.coord || S.coords.find(x => x.comm === L.comm && (x.role || "منسق") === "منسق")?.name || ""; } return L; };
const WO_ST = { pending:["بانتظار وثيقة", "warn"], working:["جارٍ الحفظ", "warn"], drafted:["حُفظت مسودة في وثيقة ✓", "ok"], failed:["تعذّر، راجعه", "bad"], cancelled:["أُلغي", ""] };
var woLoad;
function woGate(src){ const L = letterData(src); if (!L) return ["لا توجد بيانات"]; const m = [];
  if (!L.coord) m.push("اسم المنسق"); if (L.acts.some(a => !a.mosque)) m.push("مسجد غير مسجل في النظام"); if (L.acts.some(a => !a.time)) m.push("وقت النشاط"); if (L.acts.some(a => !a.daily && !(a.days || []).length)) m.push("أيام النشاط"); if (L.acts.some(a => !(a.gov || mosBy[a.mosque]?.gov))) m.push("المحافظة"); return m; }
const _letterOpen36 = letterOpen;
letterOpen = function(src){ const req = src === "req" ? S.reqs?.find(r => r.id === S.form?.id) : null; S.ltSrc = { src, reqId:req?.id || null, files:req?.files || [] };
  _letterOpen36(src); if (!S.letters?.length || !S.canWrite) return;
  const miss = woGate(src);
  $(".drawer-f [data-close]")?.insertAdjacentHTML("beforebegin", miss.length ? `<button class="btn" type="button" disabled title="أكمل: ${esc(miss.join("، "))}">${ei("send")}إرسال إلى وثيقة، ينقص: ${esc(miss.join("، "))}</button>` : `<button class="btn btn-ok" type="button" data-ltq>${ei("send")}إرسال إلى وثيقة تلقائيًا (${S.letters.length})</button>`); };
var woQueue;
S.wqSync = S.wqSync || null;
async function woSyncLoad(){ try { const { data } = await sb.from("settings").select("value").eq("key", "watheqa_sync").maybeSingle(); S.wqSync = data?.value || null; } catch (e) { logErr("add35", e); } }

const _vWatheqa36 = vWatheqa;
vWatheqa = function(){ const h = _vWatheqa36(); const i = h.indexOf('<div class="toolbar">'); return i < 0 ? woPanel() + h : h.slice(0, i) + woPanel() + h.slice(i); };
document.addEventListener("click", async ev => { const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.ltq !== undefined) return woQueue(t);
  if (t.dataset.wocancel) { const { error } = await sb.from("watheqa_outbox").update({ status:"cancelled" }).eq("id", t.dataset.wocancel).eq("status", "pending"); if (error) return writeFail(error); woLoad(); toast("أُلغي الكتاب"); }
});

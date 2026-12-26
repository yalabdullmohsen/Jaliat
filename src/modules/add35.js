/* ================= v35: WhatsApp helpers (send to a coordinator) ================= */

/* ================= v35b: Microsoft account (OneDrive backups) belongs to each «إنجاز» user, never shared ================= */
// MSAL keeps signed-in Microsoft accounts per browser; pick only the one this user linked himself.
const msKey = () => "ms-acct:" + (S.me?.id || "");
function msPick(){ if (!MS.app || !S.me?.id) return; const all = MS.app.getAllAccounts(); let want = LS.get(msKey(), "");
  if (!want && OD.cfg?.acct) { const a = all.find(x => x.username === OD.cfg.acct); if (a) { want = a.homeAccountId; LS.set(msKey(), want); } }
  MS.account = (want && all.find(a => a.homeAccountId === want)) || null; try { MS.app.setActiveAccount(MS.account); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } }
// OneDrive backup settings: one per user (his own OneDrive, his own schedule)
const odKey = () => "onedrive:" + (S.me?.id || "");
async function odCfgLoad(){ const { data } = await sb.from("settings").select("*").eq("key", odKey()).maybeSingle(); if (data?.value) return OD.cfg = data.value;
  // one-time move: the old shared setting stays with whoever set it up, nobody else inherits it
  const { data:old } = await sb.from("settings").select("*").eq("key", "onedrive").maybeSingle(), me = [S.me?.name, S.me?.username].filter(Boolean);
  if (old?.value?.by && me.includes(old.value.by)) { OD.cfg = old.value; await msInit(); const a = MS.app?.getAllAccounts().find(x => x.username === old.value.acct); if (a) { LS.set(msKey(), a.homeAccountId); msPick(); } try { await odCfgSave({}); } catch (e) { logErr("add35", e); } return OD.cfg; }
  return OD.cfg = { freq:"off", last:null, by:"", files:0 }; }
async function odCfgSave(v){ OD.cfg = { ...(OD.cfg || {}), ...v }; const { error } = await setSave(odKey(), OD.cfg); if (error) throw error; }

/* ================= v36: letters submitted from «إنجاز» go to Watheqa automatically (outbox → scheduled task saves the draft) ================= */
S.wqOut = null;
/* بيانات الكتاب من طلب أو نشاط، أو «renew:رقم» لتجديد موافقة (الدروس المغطّاة بتصريح ساري خارجه، والمدة من rnDates).
   المنسق من الطلب، وإلا فمنسق الجالية */
function letterData(src){ const no = String(src).startsWith("renew:") ? String(src).slice(6) : "", L = no ? lcWith(no, () => letterRenew(no)) : letterDoc(src); if (!L) return L;
  if (!L.coord) { const c = S.comms.find(x => x.name === L.comm); L.coord = c?.coord || S.coords.find(x => x.comm === L.comm && (x.role || "منسق") === "منسق")?.name || ""; }
  if (no) { const x = rnDates(no); L.start = x.start; L.end = x.end; L.renewOf = x.d.no; L.renewEnd = x.d.end || ""; }
  return L; }
const WO_ST = { pending:["بانتظار وثيقة", "warn"], working:["جارٍ الحفظ", "warn"], drafted:["حُفظت مسودة في وثيقة ✓", "ok"], failed:["تعذّر، راجعه", "bad"], cancelled:["أُلغي", ""] };
function woGate(src){ const L = letterData(src); if (!L) return ["لا توجد بيانات"]; const m = [];
  if (!L.coord) m.push("اسم المنسق"); if (L.acts.some(a => !a.mosque)) m.push("مسجد غير مسجل في النظام"); if (L.acts.some(a => !a.time)) m.push("وقت النشاط"); if (L.acts.some(a => !a.daily && !(a.days || []).length)) m.push("أيام النشاط"); if (L.acts.some(a => !(a.gov || mosBy[a.mosque]?.gov))) m.push("المحافظة"); return m; }
function letterOpen36(src){ const req = src === "req" ? S.reqs?.find(r => r.id === S.form?.id) : null; S.ltSrc = { src, reqId:req?.id || null, files:req?.files || [] };
  letterOpen15(src); if (!S.letters?.length || !S.canWrite) return;
  const miss = woGate(src);
  $(".drawer-f [data-close]")?.insertAdjacentHTML("beforebegin", miss.length ? `<button class="btn" type="button" disabled title="أكمل: ${esc(miss.join("، "))}">${ei("send")}إرسال إلى وثيقة، ينقص: ${esc(miss.join("، "))}</button>` : `<button class="btn btn-ok" type="button" data-ltq>${ei("send")}إرسال إلى وثيقة تلقائيًا (${S.letters.length})</button>`); }
S.wqSync = S.wqSync || null;
async function woSyncLoad(){ try { const { data } = await sb.from("settings").select("value").eq("key", "watheqa_sync").maybeSingle(); S.wqSync = data?.value || null; } catch (e) { logErr("add35", e); } }

hookOn("vWatheqa:list", h => { const i = h.indexOf('<div class="toolbar">'); return i < 0 ? woPanel() + h : h.slice(0, i) + woPanel() + h.slice(i); }, "add35:vWatheqa");
document.addEventListener("click", async ev => { const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.ltq !== undefined) return woQueue(t);
  if (t.dataset.wocancel) { const { error } = await dbHit(sb.from("watheqa_outbox").update({ status:"cancelled" }).eq("id", t.dataset.wocancel).eq("status", "pending")); woLoad(); if (error?.code === "ENJ0") return toast("بدأ حفظ الكتاب في وثيقة قبل الإلغاء، راجع المسودة هناك"); if (error) return writeFail(error); toast("أُلغي الكتاب"); }
});

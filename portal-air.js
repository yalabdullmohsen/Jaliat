/* العمل الكامل في وضع الطيران (v390):
   1) البوابة تُحفظ على الجوال فتُفتح بلا إنترنت.
   2) أجزاء التسجيل تُحفظ على الجوال أولًا بأول، فإن أُغلقت الصفحة استُعيد التسجيل.
   أُلغي تحديد الموقع كاملًا بأمر يوسف 27/12/2026: لا تُعِد طلبه من الجوال ولا عرضه للموظف. */

/* إحداثيات محفوظة على الجوال من النسخ السابقة */
LS.s("geo", "");

/* ===== حفظ التسجيل على الجوال أولًا بأول ===== */
const LV = { id: "", n: 0, meta: null };
function liveStart(r) { LV.id = Date.now() + "-" + Math.random().toString(36).slice(2, 8); LV.n = 0; LV.meta = { started: r.started, kind: LREQ ? "lesson" : r.kind || "sermon", req_id: LREQ ? LREQ.id : null, mosque: r.mosque || "", act: r.act || "", khatib: r.khatib || (I.me || {}).name || "", lang: LS.g("sl") || "", fri: LREQ ? kwToday() : "", net: navigator.onLine }; return LV.id; }
async function liveAdd(b, secs, type) { const id = LV.id, n = LV.n++; if (!id) return; try { const buf = await b.arrayBuffer(); if (LV.id === id) await QD.put({ id: "live|" + id + "|" + String(n).padStart(5, "0"), who: "live|" + qWho(), rid: id, n, buf, secs, type, t: Date.now(), meta: n ? null : LV.meta }); } catch (_) { /* امتلاء الذاكرة: التسجيل مستمر في الصفحة */ } }
async function liveDrop(id) { if (!id) return; if (LV.id === id) LV.id = ""; try { for (const x of await QD.all()) if (x.rid === id) await QD.del(x.id); } catch (_) { /* لا أثر: تُستعاد لاحقًا ويُعرض حذفها */ } }
/* عند فتح البوابة: تسجيل انقطع بإغلاق الصفحة يُجمع ويُعرض، ولا يُرسل إلا بضغطة من صاحبه */
async function liveBack() { if (REC) return; let A; try { A = (await QD.all()).filter(x => x.rid && x.who === "live|" + qWho()); } catch (_) { return; } const G = new Map(); A.forEach(x => { if (!G.has(x.rid)) G.set(x.rid, []); G.get(x.rid).push(x); });
  for (const [id, L] of G) { if (id === LV.id) continue; L.sort((a, b) => a.n - b.n); /* نافذة أخرى قد تكون تسجّل الآن */ if (Date.now() - L[L.length - 1].t < 2e4) { setTimeout(() => liveBack().then(() => { if (!REC && tab === "msg") draw(); }), 25e3); continue; } const m = L[0].meta, z = L[L.length - 1]; if (m && z.secs >= 5) { const bl = new Blob(L.map(x => x.buf), { type: z.type }), buf = await bl.arrayBuffer(); await QD.put({ ...m, id: "back-" + id, who: qWho(), blob: null, buf, size: bl.size, type: (z.type || "audio/webm").split(";")[0], secs: z.secs, wall: z.secs, hold: 1, net: false }); } await liveDrop(id); } await qLoad(); }

/* ===== البوابة تُفتح في وضع الطيران ===== */
async function offReady() { if (!("serviceWorker" in navigator)) return; try { await navigator.serviceWorker.register("sw.js"); const r = await navigator.serviceWorker.ready, go = () => { const U = [...new Set([location.pathname, ...performance.getEntriesByType("resource").map(x => x.name).filter(u => u.startsWith(location.origin + "/") && !/sw\.js|\/version/.test(u)), ...[...document.querySelectorAll("script[src],link[rel=stylesheet]")].map(x => x.src || x.href)])]; (r.active || navigator.serviceWorker.controller)?.postMessage({ warm: U }); }; go(); navigator.serviceWorker.addEventListener("controllerchange", () => setTimeout(go, 500)); } catch (_) { /* متصفح لا يدعم الحفظ: البوابة تعمل بالإنترنت كالمعتاد */ } }
addEventListener("load", () => setTimeout(offReady, 1500));
{ const _q = qLoad; let once = 0; qLoad = async function () { if (!once && S_ && I) { once = 1; await liveBack(); } return _q(); }; }

/* ===== الميكروفون: سبب التعذّر وخطوات حله في الصفحة نفسها (v748) ===== */
let MICS = "";
const micIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const micWhy = x => { const n = x && x.name; return n === "NotAllowedError" || n === "SecurityError" ? "deny" : n === "NotFoundError" ? "none" : "busy"; };
function micBox() { if (!MICS) { setTimeout(micPeek); return '<div id="mic-h"></div>'; } return '<div id="mic-h">' + micHelp() + "</div>"; }
function micHelp() { const deny = micIos() ? [_t("افتح إعدادات الجوال، ثم التطبيقات، ثم Safari، ثم الميكروفون، واختر «السماح»")] : [_t("اضغط العلامة التي بجانب عنوان الموقع أعلى الشاشة، ثم «الأذونات»، ثم «الميكروفون»، واختر «السماح»"), _t("إن لم يظهر لك ذلك: افتح إعدادات الجوال، ثم التطبيقات، ثم Chrome، ثم الأذونات، ثم الميكروفون، واختر «السماح»")];
  const T = { deny:[_t("الجوال يمنع الميكروفون عن هذا الموقع"), [...deny, _t("ارجع إلى هنا واضغط «حاول مرة ثانية»")]], busy:[_t("الميكروفون مشغول"), [_t("أنهِ المكالمة أو أغلق التطبيق الذي يستخدم الميكروفون، ثم حاول مرة ثانية")]], none:[_t("هذا المتصفح لا يصل إلى الميكروفون"), [_t("افتح البوابة من Chrome أو Safari، لا من داخل واتساب")]] }[MICS];
  return !T ? "" : '<div class="wbox off mic-h" role="alert"><div class="tx"><b>' + T[0] + '</b><ol class="steps">' + T[1].map(x => "<li>" + x + "</li>").join("") + '</ol><button type="button" class="btn s" data-mictry style="margin-top:10px">' + _t("حاول مرة ثانية") + "</button></div></div>"; }
function micSet(k, show) { MICS = k; const h = document.getElementById("mic-h"); if (h) { h.innerHTML = micHelp(); if (k && show) h.scrollIntoView({ block:"center", behavior:"smooth" }); } else if (k && show) say({ deny:"الجوال يمنع الميكروفون عن هذا الموقع", busy:"الميكروفون مشغول", none:"هذا المتصفح لا يصل إلى الميكروفون" }[k]); }
/* يعيد الصوت أو null بعد عرض السبب. خطأ غير الإذن يُعاد مرة بإعداد أبسط: بعض الجوالات ترفض إعداد الصوت الدقيق */
async function micGet() { const md = navigator.mediaDevices; if (!md || !md.getUserMedia || !window.MediaRecorder) { micSet("none", true); return null; }
  try { if (navigator.audioSession) navigator.audioSession.type = "play-and-record"; } catch (_) { /* غير مدعومة: لا أثر */ }
  let why = ""; for (const audio of [{ channelCount:1, echoCancellation:false, noiseSuppression:false, autoGainControl:true }, true]) { try { const st = await md.getUserMedia({ audio }); micSet(""); return st; } catch (x) { why = micWhy(x); if (why !== "busy") break; } }
  micSet(why, true); return null; }
const micQuiet = () => { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (_) { /* غير مدعومة: لا أثر */ } };
/* قبل الخطبة: إن كان الميكروفون ممنوعًا تظهر الخطوات عند فتح الشاشة، وتختفي فور السماح */
async function micPeek() { try { const p = await navigator.permissions.query({ name:"microphone" }); const f = () => { if (p.state === "denied") { if (!MICS) micSet("deny"); } else if (MICS === "deny") micSet(""); }; p.onchange = f; f(); } catch (_) { /* المتصفح لا يخبر بالإذن: يُعرف عند التسجيل */ } }
document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest("[data-mictry]"); if (!b) return; b.disabled = true; const st = await micGet(); b.disabled = false; if (st) { st.getTracks().forEach(t => t.stop()); micQuiet(); say("الميكروفون جاهز، اضغط الزر الأحمر عند بداية الخطبة"); } });

/* ===== الصفحة المفتوحة منذ أيام تأخذ آخر نسخة وحدها (v748) =====
   كانت تبقى على نسختها القديمة حتى تُغلق، فلا يصل صاحبها أي إصلاح. تُعاد عند الرجوع إليها فقط، ولا تُعاد أثناء التسجيل ولا والمستخدم يكتب */
let UPAT = 0, UPTY = 0, UPGO = false;
document.addEventListener("input", () => { UPTY = Date.now(); }, true);
/* مشغولة: تسجيل أو نسخته أو إرسال أو مرفقات أو أي نموذج مفتوح، وحساب المسجّل. وشاشة التسجيل لا تُعاد إلا إن فُتحت منذ نصف يوم */
const upBusy = () => !!REC || RECBUSY || QBUSY || !!REC_COPY || FILES.length > 0 || RO() || Date.now() - UPTY < 18e5 || [...document.querySelectorAll("form[data-form]")].some(f => f.dataset.form !== "serm" || Date.now() - performance.timeOrigin < 432e5);
async function upCheck() { if (document.visibilityState !== "visible" || !navigator.onLine || Date.now() - UPAT < 6e5) return; UPAT = Date.now();
  try { const r = await fetch(location.pathname, { method:"HEAD", cache:"no-store" }), h = r.ok && r.headers.get("last-modified"), at = h ? Date.parse(h) : 0; if (!at || at <= Date.parse(document.lastModified) + 2000 || sessionStorage.getItem("up") === h || upBusy()) return; sessionStorage.setItem("up", h); UPGO = true; setTimeout(() => { UPGO = false; }, 15e3); location.reload(); } catch (_) { /* لا اتصال أو تخزين ممنوع: يُعاد الفحص عند الرجوع التالي */ } }
document.addEventListener("visibilitychange", upCheck); addEventListener("pageshow", upCheck); addEventListener("focus", upCheck);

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

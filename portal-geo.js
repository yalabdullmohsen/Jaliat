/* v390 (طلب يوسف 16/12/2026): الموقع التقريبي مع التسجيل، والعمل الكامل في وضع الطيران:
   1) البوابة تُحفظ على الجوال فتُفتح بلا إنترنت (كانت لا تُحفظ إلا لمن فعّل الإشعارات).
   2) الموقع من قمر الجوال (GPS) يعمل في وضع الطيران: يُطلب قبل التسجيل وأثناءه وبعده بقليل، ويُحفظ مع التسجيل.
   3) أجزاء التسجيل تُحفظ على الجوال أولًا بأول، فإن أُغلقت الصفحة استُعيد التسجيل. لا يُمنع تسجيل لغياب الموقع. */
const GEO = { best: null, err: "", w: null, late: "" }, GEO_OLD = 30 * 60e3, GEO_AFTER = 10 * 60e3;
const geoTS = p => new Date(trueNow() - Math.max(0, Math.min(Date.now() - (p.timestamp || Date.now()), 36e5))).toISOString();
/* الأدق يبقى، والقديم (أكثر من نصف ساعة) يُستبدل */
function geoTake(p) { const c = p && p.coords; if (!c || !isFinite(c.latitude) || !isFinite(c.longitude)) return; const g = { lat: +c.latitude.toFixed(4), lng: +c.longitude.toFixed(4), acc: Math.max(1, Math.round(c.accuracy || 9999)), at: geoTS(p) }, b = GEO.best; GEO.err = "";
  if (!b || g.acc <= b.acc || new Date(g.at) - new Date(b.at) > GEO_OLD) { GEO.best = g; LS.s("geo", JSON.stringify(g)); } geoPaint(); }
const geoFail = x => { GEO.err = x && x.code === 1 ? "denied" : x && x.code === 3 ? "timeout" : "off"; geoPaint(); };
const geoOk = () => "geolocation" in navigator;
function geoStart() { if (!geoOk()) { GEO.err = "none"; return; } if (GEO.w !== null) return; try { const b = JSON.parse(LS.g("geo") || "null"); GEO.best = b && trueNow() - new Date(b.at) < GEO_OLD ? b : null; } catch (_) { GEO.best = null; } GEO.err = "";
  GEO.w = navigator.geolocation.watchPosition(geoTake, geoFail, { enableHighAccuracy: true, maximumAge: 60e3, timeout: 12e4 }); geoPaint(); }
function geoStop() { if (GEO.w !== null) { navigator.geolocation.clearWatch(GEO.w); GEO.w = null; } clearTimeout(GEO.tm); }
/* ما يُرفق بالتسجيل: أدق موقع، أو سبب غيابه */
const geoVal = () => { const b = GEO.best; return b && trueNow() - new Date(b.at) < 2 * 36e5 ? b : { err: GEO.err || "timeout" }; };
/* عند نهاية التسجيل: إن لم يُحدد الموقع بعد يستمر الطلب عشر دقائق، ويُلحق بالتسجيل المحفوظ ما لم يُرسل */
function geoEnd() { const g = geoVal(); if (g.lat !== undefined && g.acc <= 200) geoStop(); else { clearTimeout(GEO.tm); GEO.tm = setTimeout(geoStop, GEO_AFTER); } return g; }
/* موقع وصل بعد نهاية التسجيل (خلال عشر دقائق) يُستعمل إن لم يكن معه موقع؛ وقته يظهر للقسم */
const geoFor = r => { const g = r && r.geo; if (g && g.lat !== undefined) return g; const b = GEO.best, end = new Date(r.started).getTime() + (r.wall || r.secs || 0) * 1000; return b && Math.abs(new Date(b.at) - end) < GEO_AFTER + 5 * 60e3 ? b : g || { err: "none" }; };
const geoTx = () => { const b = GEO.best; return b && trueNow() - new Date(b.at) < GEO_OLD ? ["ok", _t("حُدد موقعك التقريبي، بدقة {0} مترًا", b.acc)] : GEO.err === "denied" ? ["bad", _t("الموقع غير مسموح. فعّله للمتصفح من إعدادات الجوال.")] : GEO.err === "none" ? ["bad", _t("متصفحك لا يدعم تحديد الموقع.")] : GEO.w !== null ? ["", _t("جارٍ تحديد موقعك… يعمل في وضع الطيران أيضًا، وقد يتأخر داخل المسجد.")] : ["", _t("يصل موقعك التقريبي للقسم مع التسجيل.")]; };
function geoBox() { const [c, t] = geoTx(); return '<div class="geo-b ' + c + '" id="geo-b"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg><span>' + e(t) + '</span>' + (c !== "ok" && GEO.w === null ? '<button type="button" class="btn s sm" data-geo>' + _t("تحديد الموقع") + '</button>' : '') + '</div>'; }
function geoPaint() { const b = $("geo-b"); if (b) b.outerHTML = geoBox(); const o = $("ov-g"); if (o) o.textContent = geoTx()[1]; }
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-geo]"); if (!b) return; ev.preventDefault(); geoStop(); geoStart(); });
{ const _v = vSerm; vSerm = function () { return geoBox() + _v(); }; }
{ const _r = recScreen; recScreen = function () { _r(); const m = document.querySelector("#rec-ov .ov-m"); if (m && !$("ov-g")) { const s = document.createElement("span"); s.className = "ov-m"; s.id = "ov-g"; s.textContent = geoTx()[1]; m.after(s); } }; }
/* من أذن سابقًا يُحدَّد موقعه عند فتح شاشة التسجيل، قبل أن يضع الجوال على وضع الطيران */
let geoWarm = 0; { const _d = draw; draw = function (...a) { const r = _d.apply(this, a); if (tab === "msg" && (sub.msg === "serm" || SH() || RO()) && GEO.w === null && !GEO.best && geoOk() && Date.now() - geoWarm > 6e4) { geoWarm = Date.now(); navigator.permissions?.query({ name: "geolocation" }).then(p => { if (p.state === "granted") geoStart(); }).catch(() => { /* المتصفح لا يكشف حالة الإذن: يُطلب عند التسجيل */ }); } return r; }; }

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
{ const st = document.createElement("style"); st.textContent = ".geo-b{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;margin-bottom:10px;border:1px solid var(--line);border-radius:14px;background:var(--card);font-size:14px;line-height:1.6}.geo-b span{flex:1 1 180px;min-width:0}.geo-b svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8}.geo-b .btn{width:auto;min-height:44px}.geo-b.ok svg{color:var(--ok,currentColor)}.geo-b.bad svg{color:var(--bad,currentColor)}"; document.head.appendChild(st); }

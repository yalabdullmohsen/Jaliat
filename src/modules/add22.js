/* ================= v22: instant start (last data shown at once, refreshed in the background) + lighter loading ================= */
const LC_KEY = () => "enjaz-c1-" + (S.me?.id || "");
const LC_TABS = ["acts", "khatibs", "notes", "refs"];
function lcApply(rows){ S.acts.clear(); S.khatibs.clear(); S.notes.clear(); LC_TABS.forEach((t, i) => { (rows[i] || []).forEach(r => putRow(t, r)); if (t !== "refs") S.got.add(t); }); ["mosques", "docs", "comms", "coords"].forEach(r => S.got.add(r)); }
/* v672: السجل نفسه يحفظ مع البيانات: ملف الموظف (prof) ليبدأ النظام دون انتظار الشبكة، ولقطة الرئيسية (snap) يرسمها index.html قبل وصول app.js.
   مفتاح واحد لكل موظف، ويُمسح كله عند الخروج (showLogin أدناه وLSP). */
const LCM = { at:0, rows:null, prof:null, snap:null };
function lcWrite(){ const k = LC_KEY(); if (!S.me || !LCM.rows) return; const lcPut = x => { try { localStorage.setItem(k, JSON.stringify(x)); return true; } catch (_) { return false; /* التخزين ممتلئ أو غير متاح: لا أثر على البيانات */ } };
  if (!lcPut(LCM)) { LCM.snap = null; lcPut(LCM); } }
function lcSave(rows){ LCM.at = Date.now(); LCM.rows = rows; if (S.me) LCM.prof = S.profiles.find(p => p.id === S.me.id) || S.me; lcWrite(); }
function lcRead(uid){ try { const c = JSON.parse(localStorage.getItem(uid ? "enjaz-c1-" + uid : LC_KEY()) || "null"); if (!c || Date.now() - c.at >= 14 * 864e5) return null; Object.assign(LCM, { at:c.at, rows:c.rows, prof:c.prof || null, snap:c.snap || null }); return c; } catch (_) { return null; /* نسخة تالفة: تُجلب من جديد */ } }
/* لقطة الرئيسية بعد هدوء الإقلاع وعند مغادرة الصفحة */
function lcSnap(){ const v = $("#view"); if (!S.ready || S.view !== "home" || !v || v.querySelector(".loading") || !$("#drawer").hidden) return; const html = v.innerHTML; if (html.length > 6e5) return;
  LCM.snap = { at:Date.now(), html, title:$("#title").innerHTML, name:$("#me-name").textContent, av:$("#me-av").textContent, role:$("#me-role").textContent }; lcWrite(); }
hookOn("boot9", () => { setTimeout(lcSnap, 7000); }, "add22:snap");
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") lcSnap(); });
async function lcFetch(){ const res = await Promise.all(LC_TABS.map(t => sbAll(t))); const err = res.find(r => r.error); if (err) throw err.error; return res.map(r => r.data); }
let lcFirst = true;
async function loadAll(){
  const cached = lcFirst ? lcRead()?.rows : null; lcFirst = false;
  if (cached && cached[3]?.length) {
    lcApply(cached);
    lcFetch().then(rows => { lcApply(rows); lcSave(rows); derive(); if ($("#drawer").hidden && !$("#bell-pop")) render(); }).catch(e => (logErr("add22", e)));
    return false;
  }
  const rows = await lcFetch(); lcApply(rows); lcSave(rows); return rows[3].length === 0;
}
// a signed-out device keeps nothing behind
function showLogin(msg){ try { LSP.onLogout(); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
  Object.assign(LCM, { rows:null, prof:null, snap:null }); try { Object.keys(localStorage).filter(k => k.startsWith("enjaz-c1-")).forEach(k => localStorage.removeItem(k)); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } const v = $("#view"); if (v?.dataset.snap) { v.innerHTML = ""; delete v.dataset.snap; } showLogin0(msg); arStatusLine(); }

/* Excel library: loaded only when it is needed (it was ~900 KB on every start) */
let xlsxP = null;
function loadXLSX(){ return window.XLSX ? Promise.resolve() : (xlsxP ||= loadScript("vendor/xlsx@0.18.5/xlsx.full.min.js").catch(e => { xlsxP = null; throw e; })); }
/* إكسل المنسّق (ألوان وحدود): تعيد false برسالة إن تعذّرت */
async function xlsxStyled(){ try { if (!window.XLSX?.__styled) { await loadScript("vendor/xlsx-js-style@1.2.0/xlsx.bundle.js"); window.XLSX.__styled = true; } return true; } catch (e) { logErr("xlsxStyled", e); toast("تعذّر تحميل مكتبة الإكسل، أعد المحاولة"); return false; } }
hookOn("boot9", () => { const idle = window.requestIdleCallback || (f => setTimeout(f, 1)); setTimeout(() => idle(() => loadXLSX().catch(e => (logErr("add22", e)))), 8000); }, "add22:_boot9xl22");
document.addEventListener("pointerdown", ev => { if (ev.target.closest('[data-xlsx],[data-export],[data-exp],[id*="xls"],[data-wkxls]')) loadXLSX().catch(e => (logErr("add22", e))); }, true);
hookOn("afterRender", v => { if (v !== "home" && bootLate.q?.length) bootFlush(); }, "add22:bootFlush");

/* v724 (قرار يوسف 26/12/2026): أرشيف صوت الخطب على جهاز الويندوز. كروم يكتب الملفات في مجلد يختاره المالك مرة واحدة، ثم يعيد قراءتها ويطابقها.
   الخادم لا يحذف صوتًا بعد 14 يومًا إلا بمطابقة من آخر 24 ساعة (rec_audio_due). لا يعمل على الماك ولا الجوال بأمره. والمجلد في OneDrive، فلا يتوقف الأرشيف على جهاز واحد. */
const AU = { h:null, perm:"", L:null, G:[], q:"", back:"", miss:0, bad:"", busy:0, n:0, of:0, err:"", at:"" }, AU_DIR = "صوت الخطب";
const auWin = () => /Windows NT/.test(navigator.userAgent) && odxOK(), auMine = () => !!S.auth.owner;
const auSha = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("");
/* اسم يُقرأ ولا يتكرر: التاريخ والخطيب والمسجد، ثم جزء من بصمة الملف فلا يكتب ملف فوق غيره */
const auName = r => [r.day, r.khatib, r.mosque].filter(Boolean).join(" ").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) + ` ${r.etag.slice(0, 10)}.${r.path.split(".").pop()}`;
async function auLoad(){ AU.h = await odxGet("audio"); AU.at = await odxGet("audio-at") || ""; if (AU.h) { try { AU.perm = await AU.h.queryPermission({ mode:"readwrite" }); } catch (_) { AU.perm = "prompt"; } }
  const [{ data, error }, g] = await Promise.all([sb.rpc("rec_audio_list"), sb.rpc("rec_audio_gone")]); if (error) throw error; AU.L = data || []; AU.G = g.data || []; }
async function auDir(r){ return (await AU.h.getDirectoryHandle(AU_DIR, { create:true })).getDirectoryHandle(r.day.slice(0, 7), { create:true }); }
async function auRead(r, name){ try { const f = await (await (await auDir(r)).getFileHandle(name)).getFile(); return f.size === r.size ? await auSha(await f.arrayBuffer()) : ""; } catch (e) { if (e?.name === "NotFoundError") return ""; throw e; } }
/* ملف محفوظ وسليم: تكفي مطابقته. غيره يُنزَّل ويُكتب ثم يُقرأ من القرص نفسه */
async function auOne(r){ const kept = r.saved && r.sha256; if (kept && await auRead(r, r.file) === r.sha256) return { path:r.path, etag:r.etag, size:r.size, sha256:r.sha256, file:r.file };
  const { data, error } = await sb.storage.from("requests").createSignedUrl(r.path, 600); if (error || !data?.signedUrl) throw new Error("تعذّر فتح التسجيل");
  const q = await fetch(data.signedUrl, { cache:"no-store" }); if (!q.ok) throw new Error("تعذّر تنزيل التسجيل"); const b = await q.arrayBuffer(); if (b.byteLength !== r.size) throw new Error("نزل التسجيل ناقصًا");
  const sha256 = await auSha(b), file = auName(r); await odxWrite(await auDir(r), file, b); if (await auRead(r, file) !== sha256) throw new Error("الملف المحفوظ لا يطابق الأصل");
  return { path:r.path, etag:r.etag, size:r.size, sha256, file }; }
async function auRun(manual){ if (AU.busy || !auWin() || !auMine()) return; AU.busy = 1; AU.err = AU.bad = ""; AU.n = AU.of = 0; auPaint();
  try { if (!AU.h) { if (!manual) return; AU.h = await window.showDirectoryPicker({ id:"injaz-audio", mode:"readwrite", startIn:"documents" }); await odxSet("audio", AU.h); }
    AU.perm = await AU.h.queryPermission({ mode:"readwrite" }); if (AU.perm !== "granted" && manual) AU.perm = await AU.h.requestPermission({ mode:"readwrite" }); if (AU.perm !== "granted") { if (manual) AU.err = "لم يُسمح بالكتابة في المجلد"; return; }
    const { data, error } = await sb.rpc("rec_audio_list"); if (error) throw error; AU.L = data || []; AU.of = AU.L.length; let P = [], bad = 0, why = "";
    const auSend = async () => { if (!P.length) return; const { error:e } = await sb.rpc("rec_audio_saved", { p:P }); if (e) throw e; P = []; };
    for (const r of AU.L) { try { P.push(await auOne(r)); } catch (e) { if (e?.name === "NotAllowedError" || e?.name === "QuotaExceededError") { await auSend(); throw e; } bad++; why = e?.message || ""; } AU.n++; if (P.length >= 10) await auSend(); auPaint(); }
    await auSend(); AU.at = new Date().toISOString(); await odxSet("audio-at", AU.at); const z = await sb.rpc("rec_audio_list"); if (!z.error) AU.L = z.data || [];
    if (bad) AU.err = `${arCount(bad, "تسجيل")} لم يُحفظ: ${why}`; else if (manual) toast("✓ حُفظ صوت الخطب وطابق الأصل"); }
  catch (e) { if (e?.name !== "AbortError") { AU.err = e?.name === "QuotaExceededError" ? "امتلأت مساحة الجهاز" : e?.name === "NotAllowedError" ? "توقف السماح بالكتابة في المجلد" : "لم يكتمل الحفظ، أعد المحاولة"; logErr("add457", e); } }
  finally { AU.busy = 0; auPaint(); } }
/* استعادة تسجيل حُذف من النظام: يُقرأ من المجلد ويطابق بصمته المثبتة، ثم يُرفع ويُنزَّل ويطابق ثانية. ولا يُرفع ملف تغيّر */
const AU_MIME = { m4a:"audio/mp4", webm:"audio/webm", ogg:"audio/ogg", aac:"audio/aac", mp3:"audio/mpeg", wav:"audio/wav" };
const auGet = async path => { const { data } = await sb.storage.from("requests").createSignedUrl(path, 600); if (!data?.signedUrl) return null; const q = await fetch(data.signedUrl, { cache:"no-store" }); return q.ok ? q.arrayBuffer() : null; };
async function auFind(h, name){ const d = await h.getDirectoryHandle(AU_DIR); for await (const m of d.values()) if (m.kind === "directory") { try { return await (await m.getFileHandle(name)).getFile(); } catch (e) { if (e?.name !== "NotFoundError") throw e; } } throw new DOMException("", "NotFoundError"); }
async function auBack(path){ const r = AU.G.find(x => x.path === path); if (!r || AU.busy || AU.back) return; AU.back = path; AU.err = ""; const other = AU.miss; AU.miss = 0; auPaint();
  try { const h = !other && AU.h || await window.showDirectoryPicker({ id:"injaz-audio", mode:"readwrite", startIn:"documents" });
    if (await h.queryPermission({ mode:"readwrite" }) !== "granted" && await h.requestPermission({ mode:"readwrite" }) !== "granted") throw new Error("لم يُسمح بقراءة المجلد");
    const f = await (await auFind(h, r.file)).arrayBuffer(); if (await auSha(f) !== r.sha256) throw new Error("الملف في المجلد تغيّر عن الأصل، فلم يُرفع"); if (AU.h !== h) { AU.h = h; await odxSet("audio", h); }
    const up = await sb.storage.from("requests").upload(r.path, new Blob([f], { type:AU_MIME[r.path.split(".").pop()] }), { upsert:false }), got = await auGet(r.path);   /* قد يكون وصل في محاولة انقطعت: الحكم للمطابقة لا لرد الرفع */
    if (!got || await auSha(got) !== r.sha256) throw up.error || new Error("لم يصل التسجيل كاملًا");
    const { data, error } = await sb.rpc("rec_audio_back", { p_path:r.path }); if (error || !data) throw error || new Error("لم تُسجل الاستعادة");
    const s = S.srecs?.find(x => x.path === r.path); if (s?.proof) delete s.proof.audio_gone; toast("✓ عاد التسجيل إلى النظام وطابق الأصل"); await auLoad(); }
  catch (e) { if (e?.name !== "AbortError") { AU.bad = "لم تتم الاستعادة"; AU.miss = e?.name === "NotFoundError" ? 1 : 0; AU.err = AU.miss ? "الملف غير موجود في هذا المجلد. اضغط «استعادة» مرة أخرى واختر المجلد الذي فيه «صوت الخطب»" : /[\u0600-\u06ff]/.test(e?.message || "") ? e.message : "لم تكتمل الاستعادة، أعد المحاولة"; logErr("add457", e); } }
  finally { AU.back = ""; auPaint(); } }
const auHits = () => { const q = nkey(AU.q), L = q ? AU.G.filter(r => nkey([r.khatib, r.mosque, r.day].join(" ")).includes(q)) : AU.G; return L.slice(0, 20).map(r => `<div class="au-r"><span>${esc([r.khatib, r.mosque].filter(Boolean).join(" · ") || "تسجيل")}<small>${esc(fmt(r.day))}</small></span><button type="button" class="btn btn-ghost" data-auback="${esc(r.path)}" ${AU.back || AU.busy ? "disabled" : ""}>${AU.back === r.path ? "جارٍ الاستعادة…" : "استعادة"}</button></div>`).join("") || `<span class="s">لا نتيجة لهذا البحث</span>`; };
function auPanel(){ if (!auMine()) return ""; const L = AU.L || [], ok = L.filter(r => r.saved).length, left = L.length - ok, win = auWin();
  const t = AU.busy ? `جارٍ الحفظ والمطابقة: ${AU.n} من ${AU.of}` : !AU.L ? "جارٍ القراءة…" : !L.length ? "لا تسجيلات في النظام الآن" : left ? `${arCount(left, "تسجيل")} لم يُحفظ بعد` : "كل التسجيلات محفوظة ومطابقة";
  return `<div class="odx panel" id="au-p"><div class="panel-b"><div class="odx-h"><div class="odx-i ${AU.busy ? "" : AU.L && !left ? "ok" : "warn"}">${AU.busy ? '<span class="spin"></span>' : AU.L && !left ? "✓" : "!"}</div><div><b>صوت الخطب على جهاز الويندوز</b><span role="status">${esc(t)}</span></div></div>
    <div class="odx-g"><div><small>المحفوظ</small><b>${esc(AU.L ? `${ok} من ${L.length}` : "")}</b></div><div><small>آخر مطابقة</small><b>${esc(AU.at ? odxFmt(AU.at) : "لم تتم بعد")}</b></div></div>
    ${win ? `<div class="odx-a"><button type="button" class="btn ${left ? "btn-primary" : "btn-ghost"}" data-au ${AU.busy ? "disabled" : ""}>${AU.h ? "احفظ الصوت الآن" : "اختر المجلد واحفظ"}</button></div>` : `<div class="check"><span>افتح هذه الصفحة من كروم على جهاز الويندوز لحفظ الصوت فيه.</span></div>`}
    ${AU.err ? `<div class="check bad"><b>${esc(AU.bad || "لم يكتمل الحفظ")}</b><span>${esc(AU.err)}</span></div>` : ""}
    ${win && AU.G.length ? `<details class="odx-d" id="au-g" ${AU.q || AU.back ? "open" : ""}><summary>استعادة تسجيل حُذف من النظام (${esc(String(AU.G.length))})</summary><input class="f" id="au-q" type="search" placeholder="الخطيب أو المسجد أو التاريخ" aria-label="بحث في المحذوف" value="${esc(AU.q)}"><div id="au-gl">${auHits()}</div></details>` : ""}
    <span class="s">اختر مجلدًا داخل OneDrive، فتبقى نسخة في السحابة ويصلها أي جهاز ويندوز آخر بحسابك. يُحذف التسجيل من النظام بعد 14 يومًا، وبشرط أن يكون محفوظًا هنا ومطابقًا في اليوم نفسه. لا تغيّر أسماء الملفات.</span></div></div>`; }
function auPaint(){ const e = document.getElementById("au-p"); if (!e) return; const q = document.activeElement?.id === "au-q" ? document.activeElement.selectionStart : -1; e.outerHTML = auPanel(); if (q >= 0) { const f = document.getElementById("au-q"); f?.focus(); f?.setSelectionRange(q, q); } }
document.addEventListener("click", ev => { if (ev.target.closest("[data-au]")) auRun(true); const b = ev.target.closest("[data-auback]"); if (b) auBack(b.dataset.auback); });
document.addEventListener("input", ev => { if (ev.target.id !== "au-q") return; AU.q = ev.target.value; const l = document.getElementById("au-gl"); if (l) l.innerHTML = auHits(); });
hookOn("vOdSave", h => auPanel() + h, "add457:vOdSave");
hookOn("afterRender:chain", v => { if (v === "odsave" && auMine() && !AU.L && !AU._l) { AU._l = 1; auLoad().then(auPaint).catch(e => { AU._l = 0; AU.err = "تعذّرت قراءة التسجيلات"; logErr("add457", e); auPaint(); }); } }, "add457:load");
/* بعد أول مرة: يحفظ ويطابق وحده مرة في اليوم عند فتح إنجاز على الويندوز */
hookOn("boot9", () => { if (auWin()) setTimeout(async () => { if (!auMine()) return; AU.h = await odxGet("audio"); AU.at = await odxGet("audio-at") || ""; if (AU.h && Date.now() - new Date(AU.at || 0) > 12 * 36e5) auRun(false); }, 20000); }, "add457:boot");

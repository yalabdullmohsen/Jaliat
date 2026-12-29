/* ================= v201 (JL-ATT، طلب يوسف 06/12/2026): «البيانات كلها موجودة في مرفقات الكتاب» =================
   كان النظام يقرأ نص الكتاب وحده، وبيانات الأنشطة (الشيخ، المسجد، الأيام، الوقت) كثيرًا ما تكون في الكشف المرفق،
   فتبقى ناقصة. الآن:
   1) الجسر 2.7 ينزّل مرفقات كل كتاب من وثيقة بجلسة الموظف ويرفعها إلى مخزن wq-att (watheqa_docs.att_meta).
   2) متصفح أي موظف (كاتب أو مدير) يقرأ نص المرفقات مجانًا على جهازه: PDF بطبقة النص، والممسوح والصور بـ OCR،
      وWord وExcel بقارئيهما، ويحفظه بـ wq_set_att_text (att_text).
   3) نص المرفقات يُلحق بنص الكتاب (wqAttJoin) فتقرؤه كل أدوات الاستخراج: اعتماد الموافقة، تعبئة التصريح، الاستعلام.
   4) أي نشاط ناقص (الشيخ، المسجد، الأيام، الوقت) يُكمَل تلقائيًا من كتابه ومرفقاته، والحقول المعبّأة لا تُمسّ. ================= */
const WQ_ATT_TAG = "\n\n[نص المرفقات]\n";
/* v325: نص صالح للحفظ في Postgres: بلا NUL ولا محارف تحكم ولا نصف حرف، ومقصوص على 60000 محرف كامل (B26: كان 20000 فيقص الكشوف الطويلة) */
function wqAttClean(s){ s = String(s || "").replace(/\u0000/g, "").replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
  .replace(/([\uD800-\uDBFF][\uDC00-\uDFFF])|[\uD800-\uDFFF]/g, "$1");
  return Array.from(s).slice(0, 60000).join(""); }
function wqAttJoin(w){ if (!w) return w; if (w.body0 === undefined) w.body0 = w.body || ""; w.body = w.att_text ? w.body0 + WQ_ATT_TAG + w.att_text : w.body0; return w; }
/* كتبنا التي يفتحها الجسر في كل مزامنة مهما قدمت: المعلّقة على جهة أخرى، وما صدر تصريحه من ثلاثة أسابيع (قد تكتب الجهة بعده تأشيرة ترجع عن موافقتها، v818) */
/* last: آخر مزامنة ناجحة. المحاولة تُحسب بيومها لا بيوم السؤال، فلا تُستهلك ودخول وثيقة منتهٍ. وحد الجسر 60 كتابًا */
async function wqHeldIds(last){ let L = []; try { if (!PAU.L) await pauLoad(); L = [...new Set([...pauHeldL(), ...(PAU.L || []).filter(x => x.state === "issued" && Date.now() - Date.parse(x.updated_at || x.created_at) < 18144e5)].map(x => String(x.letter_id)))].slice(0, 30); } catch (e) { logErr("wqHeldIds", e); }
  const day = String(last || "").slice(0, 10), tried = LSP.get("p", "wq-kids", {}), kids = WQNOW.kids(S.wq, tried, day).slice(0, Math.max(0, Math.min(40, 60 - L.length)));
  if (kids.some(id => !(tried[id] || []).includes(day))) LSP.set("p", "wq-kids", { ...tried, ...Object.fromEntries(kids.map(id => [id, [...new Set([...(tried[id] || []), day])]])) });
  return [...new Set([...L, ...kids])]; }

const wqAttSweep = (() => { let busy = false; const failed = new Map();
  async function ocrCanvas(c){ const w = await getWorker(); const p = await prepImage(c); const { data } = await w.recognize(p.canvas); return data.text || ""; }
  async function textOf(blob, a){ const name = a.name || a.path || "", type = a.type || blob.type || "";
    const f = new File([blob], /\.[a-z0-9]{2,5}$/i.test(name) ? name : a.path.split("/").pop(), { type });
    if (/pdf/i.test(type) || /\.pdf$/i.test(f.name)) { const { txt, pages } = await pdfText(f); let t = txt || ""; for (const c of pages) t += "\n" + await ocrCanvas(c); return t; }
    if (/^image\//i.test(type) || /\.(png|jpe?g|gif|bmp|webp|tiff?)$/i.test(f.name)) return await ocrCanvas(f);
    try { return await attText(f); } catch (_) { return ""; } }
  /* v790: تعثر التنزيل عابر في الغالب (شبكة أو ضغط): يُعاد مرة بعد ثانيتين، وما بقي يُستبعد عشر دقائق لا حتى إعادة فتح الصفحة. والملف غير الموجود (المخزن يرده 400) لا يُعاد طلبه */
  async function wqAttPull(p, again = true){ const { data, error } = await sb.storage.from("wq-att").download(p); if (data && !error) return data;
    if (!again || [400, 404].includes(+error?.originalError?.status)) throw error || new Error("download"); await new Promise(r => setTimeout(r, 2000)); return wqAttPull(p, false); }
  async function one(w){ let out = "";
    for (const a of (w.att_meta || []).slice(0, 12)) {
      const blob = await wqAttPull(a.path);
      const t = digits(String(await textOf(blob, a) || "")).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
      if (t) out += (out ? "\n\n" : "") + `«${a.name || "مرفق"}»\n` + t; }
    /* v325: نص PDF قد يحوي محرف NUL أو نصف حرف (القص وسط زوج UTF-16) فيرفضه الخادم «unsupported Unicode escape sequence»؛ يُنظَّف قبل الحفظ */
    out = wqAttClean(out);
    const { data:ok, error } = await sb.rpc("wq_set_att_text", { p_id:w.id, p_text:out }); if (error || !ok) throw error || new Error("save");
    w.att_text = out; wqAttJoin(w); return !!out; }
  return async function(){ if (busy || !S.canWrite || !(S.wq || []).length) return;
    const w = S.wq.find(x => Array.isArray(x.att_meta) && x.att_meta.length && x.att_text === null && !(failed.get(x.id) > Date.now())); if (!w) return;
    if (!(await jobLease("wq_att", 300))) return;
    busy = true; let ok = 0, werr = null; try { if (await one(w)) { ok = 1; actFillSweep(true); if (S.view === "watheqa" && $("#drawer").hidden) render(); } } catch (e) { failed.set(w.id, Date.now() + 6e5); werr = e; logErr("wq_att", e); } finally { busy = false; jobDone("wq_att", ok, werr); } };
})();

/* إكمال الأنشطة الناقصة من كتابها ومرفقاته — v300 (B12، قاعدة المالك: «المستخرج من نص أو صورة ينتظر موظفًا مخوّلًا»):
   لم يعد يكتب في الأنشطة تلقائيًا. يجمع اقتراحات في ACT_FILL_Q (الحقل الفارغ وحده، بمصدره)، ويعتمدها المحرر أو المدير بضغطة
   (actFillApply) من «مركز المراسلات» ← «يحتاج إجراء»، فتُكتب مع الملاحظة نفسها. التجاهل لا يكتب شيئًا. */
const ACT_FILL_Q = new Map();
const actFillSweep = (() => { const tried = new Set();
  const pick = (e, acts) => { if (!acts?.length) return null; if (e.mosque) { const L = acts.filter(a => a.mosque === e.mosque); if (L.length === 1) return L[0];
      const sl = e.sl, M = L.filter(a => (a.days || []).some(d => e.days.includes(d)) || (sl && slot(a.time) && slot(a.time)[0] === sl[0])); return M.length === 1 ? M[0] : null; }
    return acts.length === 1 ? acts[0] : null; };
  return async function(reset){ if (reset) tried.clear(); if (!S.canWrite || !S.E?.length || !(S.wq || []).length) return; let n = 0;
    for (const e of S.E) {
      if (tried.has(e.id) || !e.doc || ["ملغى", "مكتمل"].includes(e.status)) continue;
      const need = { lect:!e.lect, mosque:!e.mosque, time:!e.sl, days:!e.daily && !e.days.length }; if (!Object.values(need).some(Boolean)) continue;
      const w = S.wq.find(x => x.no === wqKeyNo(e.doc)); if (!w) continue; tried.add(e.id);
      let a = null, src = null; for (const x of [w, wqParent(w)].filter(Boolean)) { let P = null; try { P = wqPlan(x); } catch (e) { logErr("add201:49", e); } a = pick(e, P?.acts); if (a) { src = x; break; } }
      if (!a) continue;
      const cur = S.acts.get(e.id); if (!cur) continue; const p = {};
      if (need.lect && a.lect && sane(a.lect)) p.lect = a.lect;
      if (need.mosque && a.mosque) { p.mosque = a.mosque; if (!cur.gov && mosBy[a.mosque]?.gov) p.gov = mosBy[a.mosque].gov; }
      if (need.time && a.time && slot(a.time)) p.time = a.time;
      if (need.days && (a.daily || (a.days || []).length)) { p.days = a.days || []; if (a.daily) p.daily = true; }
      if (!Object.keys(p).length) continue;
      const done = Object.keys(p).filter(k => k !== "gov" && k !== "daily").map(k => ({ lect:"المحاضر", mosque:"المسجد", time:"الوقت", days:"الأيام" })[k]).join("، ");
      if (!ACT_FILL_Q.has(e.id)) { ACT_FILL_Q.set(e.id, { id:e.id, p, done, no:src.no, wq:src.id, att:!!src.att_text }); n++; } }
    if (n && S.view === "watheqa" && $("#drawer").hidden) render(); };
})();
/* اعتماد اقتراح واحد بقرار الموظف: الحقول التي ما زالت فارغة فقط (لو عبّأها أحد في الأثناء لا تُمس) */
async function actFillApply(id){ const q = ACT_FILL_Q.get(id), cur = S.acts.get(id); if (!q || !cur || !S.canWrite) return false;
  const p = {}; for (const [k, v] of Object.entries(q.p)) if (k === "gov" || k === "daily" || (Array.isArray(cur[k]) ? !cur[k].length : !cur[k])) p[k] = v;
  if (!Object.keys(p).length) { ACT_FILL_Q.delete(id); return false; }
  const body = { ...cur, ...p, notes:[cur.notes, `أُكمل ${q.done} من الكتاب ${q.no}${q.att ? " ومرفقاته" : ""} (اعتمده ${S.me?.name || "موظف"})`].filter(Boolean).join(" · ") };
  try { await T.put("acts", id, body); S.acts.set(id, body); ACT_FILL_Q.delete(id); derive(); return true; } catch (err) { logErr("act_fill", err); return false; } }
setInterval(() => { try { wqAttSweep(); } catch (e) { logErr("add201:67", e); } }, 15000); setTimeout(() => { try { wqAttSweep(); actFillSweep(); } catch (e) { logErr("add201:67", e); } }, 9000);
setInterval(() => { try { actFillSweep(); } catch (e) { logErr("add201:68", e); } }, 120000);

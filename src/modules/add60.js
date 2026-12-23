/* ================= v78: «إرفاق» — أي ملف (صورة، PDF، إكسل، وورد، نص) يقرؤه النظام ويضعه في مكانه، ويتعلّم من تصحيحات الموظفين ================= */
const ATT_ACCEPT = "image/*,application/pdf,.pdf,.xlsx,.xls,.csv,.docx,.txt,.md";
const attKind = f => /^image\//.test(f.type) ? "img" : (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) ? "pdf"
  : /\.(xlsx|xls|csv)$/i.test(f.name) ? "sheet" : /\.docx$/i.test(f.name) ? "word" : (/^text\//.test(f.type) || /\.(txt|md)$/i.test(f.name)) ? "text" : "";
const ATT_LBL = { img:"صورة", pdf:"PDF", sheet:"إكسل", word:"وورد", text:"نص" };

/* أيقونة مشبك الإرفاق + زر أعلى الشاشة */
function attIcon(){ const sp = document.querySelector("svg symbol")?.parentElement; if (sp && !document.getElementById("i-clip")) sp.insertAdjacentHTML("beforeend", `<symbol id="i-clip" viewBox="0 0 24 24"><path d="M20.5 11.5l-8.2 8.2a5.3 5.3 0 0 1-7.5-7.5l8.6-8.6a3.5 3.5 0 0 1 5 5l-8.6 8.6a1.8 1.8 0 0 1-2.5-2.5l7.9-7.9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></symbol>`);
  const b = document.getElementById("ocr-top"); if (!b) return; b.title = "إرفاق ملف أو صورة، يقرؤه النظام ويضعه في مكانه"; b.setAttribute("aria-label", "إرفاق");
  b.innerHTML = `<svg><use href="#i-clip"/></svg><span>إرفاق</span>`; }
attIcon();
hookOn("boot9", () => { attIcon(); }, "add60:_boot960");

/* ===== ما تعلّمه النظام: قواعد مشتركة لكل الموظفين ===== */
const LRN = { list:null };
async function lrnLoad(){ if (LRN.list) return LRN.list; const { data } = await sb.from("settings").select("value").eq("key", "ai_lessons").maybeSingle(); LRN.list = data?.value?.list || []; return LRN.list; }
async function lrnAdd(items){ await lrnLoad(); let n = 0;
  for (const it of items) { const t = (it.t || "").trim(); if (t.length < 3 || LRN.list.some(x => x.t === t)) continue; LRN.list.unshift({ t, from:it.from || "", to:it.to || "", by:S.me?.name || "", at:new Date().toISOString() }); n++; }
  if (!n) return 0; LRN.list = LRN.list.slice(0, 120);
  const { error } = await setSave("ai_lessons", { list:LRN.list }); if (error) { writeFail(error); return 0; } return n; }
async function lrnDel(i){ await lrnLoad(); LRN.list.splice(i, 1); await setSave("ai_lessons", { list:LRN.list }); }
/* القراءة على الجهاز تستفيد أيضًا: «كذا» يعني «كذا» يُستبدل قبل الفرز */
/* تعلّم تلقائي: كل تصحيح يدوي لطلب قرأه النظام يصير قاعدة */
const _rqSave60 = rqSave;
rqSave = async function(quiet){ const r = S.reqs.find(x => x.id === S.form?.id); const before = r ? JSON.parse(JSON.stringify(r.data || {})) : null;
  const res = await _rqSave60(quiet);
  try { if (res && before && ["copilot", "ocr", "intake", "attach", "paste"].includes(before.src)) { const L = [], F = { coord:"المنسق", org:"الجهة" }, A = { mosque:"المسجد", lect:"المحاضر" };
      const known = new Set((S.E || []).flatMap(e => [e.mosque, e.comm, e.lect]).filter(Boolean).map(x => String(x).trim()));
      const pair = (a, b, lbl) => { a = String(a || "").trim(); b = String(b || "").trim(); if (a && b && a !== b && a.length > 2 && a.length < 60 && b.length < 60 && !known.has(a) && !a.includes(b) && !b.includes(a)) L.push({ t:`${lbl}: «${a}» المقصود به «${b}»`, from:a, to:b }); };
      for (const k in F) pair(before[k], res.data[k], F[k]);
      (before.acts || []).forEach((o, i) => { const nw = (res.data.acts || [])[i]; if (nw) for (const k in A) pair(o[k], nw[k], A[k]); });
      const n = await lrnAdd(L); if (n) setTimeout(() => toast(`تعلّم النظام ${arCount(n, "تصحيح")}، ويطبّقه في المرات القادمة ✓`), 600); } } catch (e) { console.warn("learn", e); }
  return res; };

/* ===== نافذة الإرفاق ===== */
const _intakeOpen60 = intakeOpen;
intakeOpen = function(files){ _intakeOpen60(files); if (S.form?.kind !== "intake") return;
  const h = $("#drawer .drawer-h h3"); if (h) h.textContent = "إرفاق ملف أو صورة";
  const inp = $("#iz-in"); if (inp) inp.accept = ATT_ACCEPT;
  const z = $("#iz"); if (z) { z.querySelector("svg")?.outerHTML && (z.querySelector("svg").outerHTML = `<svg width="30" height="30"><use href="#i-clip"/></svg>`); const b = z.querySelector("b"), s = z.querySelector(".s"); if (b) b.textContent = "اسحب أي ملف هنا، أو اضغط للاختيار"; if (s) s.textContent = "صورة، PDF، إكسل، وورد أو نص، يقرؤه النظام ويضع كل معلومة في مكانها"; }
  const tab = document.querySelector('#iz-tabs [data-izmode="file"]'); if (tab) tab.innerHTML = ei("paperclip") + "إرفاق ملف";
  $("#iz-go") && ($("#iz-go").lastChild.textContent = " اقرأ وضع كل شيء في مكانه");
  const note = $("#iz-note")?.closest(".fld"); note?.insertAdjacentHTML("afterend", `<details class="lrn" id="lrn"><summary>${ei("book")}ما تعلّمه النظام <span class="chip" id="lrn-n">…</span></summary>
    <span class="s">كل تصحيح تعمله في طلب قرأه النظام يُحفظ هنا تلقائيًا ويطبّقه في المرات القادمة. ويمكنك تعليمه قاعدة بنفسك:</span>
    <div class="lrn-add"><input class="f" id="lrn-in" placeholder="مثال: «مسجد الرحمن» في الجهراء اسمه في النظام «عبدالرحمن عوض»"><button type="button" class="btn" data-lrnadd>علّمه</button></div><div class="lrn-l" id="lrn-l"></div></details>`);
  lrnLoad().then(lrnPaint);
  if (files?.length) intakeAdd(files);
};
function lrnPaint(){ const n = $("#lrn-n"), l = $("#lrn-l"); if (n) n.textContent = (LRN.list || []).length;
  if (l) l.innerHTML = (LRN.list || []).slice(0, 30).map((x, i) => `<div class="lrn-i"><span>${esc(x.t)}</span>${S.admin ? `<button type="button" class="x" data-lrndel="${i}" aria-label="حذف">×</button>` : ""}</div>`).join("") || `<div class="s">لم يتعلّم شيئًا بعد</div>`; }

intakeAdd = function(list){
  for (const f of list) { if (!attKind(f)) { toast(`«${f.name}» نوع غير مدعوم`); continue; } if (INTAKE.files.length >= 8) break; INTAKE.files.push(f); }
  const box = $("#iz-files"); if (!box) return;
  box.innerHTML = INTAKE.files.map((f, i) => { const k = attKind(f); return `<div class="iz-f">${k === "img" ? `<img src="${URL.createObjectURL(f)}" alt="">` : `<span class="pdf att-${k}">${ATT_LBL[k]}</span>`}<span class="s">${esc(f.name.slice(0, 26))}</span><button type="button" class="x" data-izrm="${i}" aria-label="حذف">×</button></div>`; }).join("");
  const b = $("#iz-go"); if (b) b.disabled = !INTAKE.files.length;
};

/* D-12: قراءة الإكسل وWord في عامل معزول (xlsx-read.worker.js وdocx-read.worker.js) بمهلة؛ لا يعود منه إلا نص */
function xlsxText(buf, ms = 20000, word){ return new Promise((ok, no) => { const w = new Worker(new URL(word ? "docx-read.worker.js" : "xlsx-read.worker.js", document.baseURI)); let t = 0;
  const end = (fn, v) => { clearTimeout(t); w.terminate(); fn(v); };
  t = setTimeout(() => end(no, new Error("تعذّرت قراءة الملف: استغرق وقتًا أطول من المسموح")), ms);
  w.onmessage = e => e.data?.ok === true && typeof e.data.text === "string" ? end(ok, e.data.text) : end(no, new Error("تعذّرت قراءة الملف"));
  w.onerror = () => end(no, new Error("تعذّرت قراءة الملف")); w.postMessage(buf, [buf]); }); }
/* استخراج النص من الإكسل والوورد والنصوص */
async function attText(f){ const k = attKind(f);
  if (k === "text" || (k === "sheet" && /\.csv$/i.test(f.name))) return await f.text();
  if (k === "sheet") return await xlsxText(await f.arrayBuffer());
  if (k === "word") return await xlsxText(await f.arrayBuffer(), 20000, true);
  return ""; }


/* الإرسال: يحفظ الأصل دائمًا، ثم يُقرأ الملف على الجهاز */
async function attGo(){
  const files = INTAKE.files.slice(); if (!files.length) return;
  const note = $("#iz-note")?.value.trim() || ""; const b = $("#iz-go"); b.disabled = true; b.textContent = "جارٍ القراءة…";
  const rid = uuid4(), paths = []; let extra = "";
  try {
    await lrnLoad();
    for (const f of files) { const k = attKind(f), ext = (f.name.match(/\.[a-z0-9]+$/i)?.[0] || "").toLowerCase();
      if (k === "img") { const { blob } = await compressImg(f); const p = `${rid}/${paths.length + 1}.jpg`; const up = await sb.storage.from("requests").upload(p, blob, { contentType:"image/jpeg" }); if (!up.error) paths.push(p); continue; }
      if (k !== "pdf") { const t = await attText(f); if (t.trim()) extra += `\n### ${f.name}\n${t}\n`; }
      const p = `${rid}/${paths.length + 1}${ext || ".bin"}`; const up = await sb.storage.from("requests").upload(p, f, { contentType:f.type || "application/octet-stream" }); if (!up.error) paths.push(p); }
    const { error } = await sb.from("requests").insert({ id:rid, data:{ date:TODAY, notes:note, acts:[], src:"attach", text:extra.slice(0, 20000) }, status:"جديد", files:paths });
    if (error) throw error;
  } catch (e) { b.disabled = false; b.textContent = "اقرأ وضع كل شيء في مكانه"; return writeFail(e); }
  await loadReqs();
  closeDrawer(); attLocal(rid, files, extra);
}
async function attLocal(rid, files, extra){
  const vis = files.filter(f => ["img", "pdf"].includes(attKind(f)));
  if (vis.length) return intakeLocal(rid, vis);
  const res = parseActs(extra); const acts = res.acts.map(a => tolAct(a));
  const phoneM = digits(extra).match(/\b(?:\+?965)?\s*([569]\d{7})\b/); const r = S.reqs.find(x => x.id === rid);
  await sb.from("requests").update({ data:{ ...(r?.data || {}), acts, comm:acts[0]?.comm || "", phone:phoneM?.[1] || "", src:"attach" } }).eq("id", rid); await loadReqs();
  if (S.view !== "inbox") go("inbox"); reqForm(rid); toast(acts.length ? `قرأتُ ${arCount(acts.length, "نشاط", { acc:1 })} من الملف، راجعها واعتمد` : "حُفظ الملف في الطلب، لم أجد أنشطة واضحة");
}
intakeGo = function(){ return S.form?.mode === "paste" ? intakePaste() : attGo(); };

document.addEventListener("click", async ev => { const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.lrnadd !== undefined) { const i = $("#lrn-in"); const v = i?.value.trim(); if (!v) return; const m = v.match(/«([^»]+)»[^«]*«([^»]+)»/);
    const n = await lrnAdd([{ t:v, from:m?.[1] || "", to:m?.[2] || "" }]); if (n) { i.value = ""; lrnPaint(); toast("تعلّمها النظام ✓"); } return; }
  if (t.dataset.lrndel !== undefined) { await lrnDel(+t.dataset.lrndel); lrnPaint(); } });

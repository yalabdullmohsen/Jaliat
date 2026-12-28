// يعمل داخل وثيقة بجلسة الموظف نفسه: يعبّئ نموذج الكتاب فقط، ويُبلغ إنجاز بكل خطوة.
// v3.0: لا نقر آلي على «حفظ المسودّة» أو «إرسال» أو أي اعتماد: الحفظ والإرسال الرسمي بضغطة الموظف المخوّل داخل وثيقة،
// والإضافة تراقب الضغطة الحقيقية (isTrusted) لتتحقق بعدها. لا كلمات سر ولا شيفرة بعيدة: كل ما يصله بيانات كتاب فقط.
(function () {
  if (window.__wqLoaded) return; window.__wqLoaded = true;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const waitFor = async (fn, ms = 15000, step = 200) => { const t = Date.now(); while (Date.now() - t < ms) { try { const x = fn(); if (x) return x; } catch (_) {} await sleep(step); } return null; };
  const norm = s => String(s || "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
  const vis = e => e && e.offsetParent !== null;
  const setVal = (el, v) => { const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  const say = (step, extra) => { try { chrome.runtime.sendMessage({ type: "wq-progress", step, ...(extra || {}) }); } catch (_) {} };
  class Stop extends Error {}
  const fail = m => { throw new Stop(m); };
  // v3.0: النقر مسموح لعناصر التعبئة فقط (المستلم، التأشيرة)، وأي زر حفظ أو إرسال أو اعتماد مرفوض قطعيًا
  const FINAL = /^(?:حفظ|إرسال|ارسال|اعتماد|اعتمد|send|submit|save|approve)/i;
  const isFinal = el => !!el && ((el.type === "submit" && !!el.form) || !!el.querySelector?.("[type=submit]") || FINAL.test(String(el.innerText || el.value || el.getAttribute?.("aria-label") || "").trim()));
  const pick = el => { if (isFinal(el)) fail("رُفض نقر آلي على زر حفظ أو إرسال"); el.click(); };

  function guard(job) {
    const draftPage = /[?&]draftFor=/.test(location.search);
    if (!/\/Documents\/Compose/.test(location.pathname)) fail("صفحة إنشاء الكتاب غير مفتوحة");
    if (job.mode === "draft" && !draftPage) fail("وضع المسودة يتطلب صفحة «إنشاء مسودة»");
    if (job.mode === "send" && draftPage) fail("وضع الإرسال المباشر لا يعمل من صفحة المسودة");
    if (!document.getElementById("composeForm")) fail("نموذج الكتاب لم يظهر");
  }

  async function pickRecipient(job) {
    const gov = (/مساجد\s+(?:محافظة\s+)?([^\s،]+)/.exec(job.to || "") || [])[1];
    const query = gov || String(job.to || "").replace(/^مدير\s+/, "").slice(0, 40);
    if (!query) fail("المستلم غير محدد");
    const inp = await waitFor(() => document.querySelector('input[placeholder*="الوظيفة الإشرافية"]'));
    if (!inp) fail("خانة الوظائف الإشرافية غير موجودة");
    inp.focus(); setVal(inp, query);
    const want = gov ? norm("مدير ادارة مساجد " + gov) : norm(job.to);
    const hit = await waitFor(() => {
      const panel = inp.closest(".wq-recipient-picker") || document;
      const cands = [...panel.querySelectorAll("li,div,button,a")].filter(e => vis(e) && !e.querySelector("li,button") && e.innerText && norm(e.innerText).includes(want));
      const top = cands.map(e => (e.closest("li,[role=option],button,a,.wq-recipient-item") || e)).filter((e, i, a) => a.indexOf(e) === i);
      return top.length === 1 ? top[0] : null;
    }, 12000);
    if (!hit) fail("لم أجد مستلماً واحداً مطابقاً لـ«" + (gov ? "مدير إدارة مساجد " + gov : job.to) + "»");
    pick(hit);
    const ok = await waitFor(() => [...document.querySelectorAll(".wq-chip")].some(c => norm(c.innerText).includes(want)), 6000);
    if (!ok) fail("لم يثبت المستلم في الكتاب");
    if (document.querySelectorAll("#composeForm .wq-chip").length > 1) fail("في الكتاب أكثر من مستلم، راجعه");
    return [...document.querySelectorAll(".wq-chip-name")].map(x => x.innerText.trim()).join("، ");
  }

  // v2.9: نص الكتاب يُنظَّف قبل إدراجه في محرر وثيقة: Jodit في سياق الصفحة لا تراه الإضافة فيُدرج بـ innerHTML،
  // فتُزال الوسوم الفعّالة وسمات on* وروابط javascript: حتى لا ينفّذ نص كتاب شيفرة داخل وثيقة.
  const clean = h => { const d = new DOMParser().parseFromString("<body>" + String(h || "") + "</body>", "text/html");
    d.querySelectorAll("script,iframe,frame,object,embed,link,meta,base,form,input,button,textarea,select,style,svg,math,template").forEach(e => e.remove());
    d.querySelectorAll("*").forEach(e => { for (const a of [...e.attributes]) { const n = a.name.toLowerCase(), v = a.value.replace(/[\s\u0000-\u001f]/g, "").toLowerCase();
      if (n.startsWith("on") || n === "srcdoc" || n === "formaction" || (/^(?:href|src|xlink:href|action|background|poster)$/.test(n) && /^(?:javascript|vbscript|data):/.test(v) && !/^data:image\/(?:png|jpe?g|gif);/.test(v))) e.removeAttribute(a.name); } });
    return d.body.innerHTML; };
  async function setBody(html) {
    html = clean(html);
    const ed = await waitFor(() => document.querySelector(".jodit-wysiwyg"));
    if (!ed) fail("محرر النص لم يظهر");
    const ta = document.getElementById("Message");
    let done = false;
    try { const J = window.Jodit && Object.values(window.Jodit.instances || {})[0]; if (J) { J.value = html; done = true; } } catch (_) {}
    if (!done) { ed.focus(); ed.innerHTML = html; ed.dispatchEvent(new Event("input", { bubbles: true })); await sleep(300); }
    await sleep(500);
    const probe = (html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 25));
    const have = ((ta && ta.value) || ed.innerText || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    if (probe && !have.includes(probe)) { if (ta) setVal(ta, html); await sleep(300); }
    if (probe && !(((ta && ta.value) || ed.innerText || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).includes(probe)) fail("تعذّر إدخال نص الكتاب");
  }

  // v3.0: المرفق يُنزَّل عبر الإضافة دائمًا، فيُفحص بمحتواه (التوقيع، الحجم، الماكرو) قبل إرفاقه
  async function getFile(a) {
    const r = await chrome.runtime.sendMessage({ type: "wq-fetch", url: a.url, name: a.name || "" });
    if (!r?.ok) fail("تعذّر تنزيل المرفق " + (a.name || "") + (r?.why ? " (رُفض: " + ({ type: "نوع غير مسموح", empty: "ملف فارغ", size: "حجم كبير", mismatch: "محتواه لا يطابق امتداده", macro: "يحوي ماكرو" }[r.why] || r.why) + ")" : ""));
    const bin = atob(r.b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new File([u], a.name || "attachment.pdf", { type: r.type });
  }
  async function attach(list) {
    const inp = document.getElementById("attachmentInput"); if (!inp) fail("خانة المرفقات غير موجودة");
    for (const a of list) {
      const f = await getFile(a), dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
      const key = (f.name || "").slice(0, 18);
      const ok = await waitFor(() => (document.body.innerText || "").includes(key), 60000, 400);
      if (!ok) fail("لم يظهر المرفق «" + f.name + "» بعد الرفع");
    }
  }

  async function setVisa(txt) {
    const tr = document.getElementById("archiveTypeTrigger"); if (!tr) return;
    pick(tr); await sleep(250);
    const opt = [...document.querySelectorAll("#composeForm button")].find(b => vis(b) && b.type !== "submit" && b.innerText.trim() === txt);
    if (!opt) fail("تأشيرة «" + txt + "» غير موجودة");
    pick(opt); await sleep(300);
  }

  async function fill(job) {
    guard(job);
    say("تعبئة الموضوع والملاحظات");
    const sub = document.getElementById("Subject"); if (!sub) fail("حقل الموضوع غير موجود");
    setVal(sub, job.subj || ""); const nt = document.getElementById("DocumentNote"); if (nt) setVal(nt, job.note || "");
    say("اختيار التأشيرة"); await setVisa(job.visa || "لعمل اللازم");
    say("اختيار المستلم"); const who = await pickRecipient(job);
    say("كتابة نص الكتاب"); await setBody(job.html || "");
    if ((job.attach || []).length) { say("رفع المرفقات"); await attach(job.attach); }
    // تدقيق أخير قبل تسليم النموذج للموظف
    const fd = new FormData(document.getElementById("composeForm"));
    if (!String(fd.get("Subject") || "").trim()) fail("الموضوع فارغ");
    if (!String(fd.get("Message") || "").replace(/<[^>]+>/g, "").trim()) fail("نص الكتاب فارغ");
    if (job.mode === "draft" && !String(fd.get("ManagerReceivers") || "")) fail("المستلم لم يُسجَّل في المسودة");
    return who;
  }

  // ضغطة الموظف نفسه على «حفظ المسودّة» أو «إرسال» (isTrusted: لا تصدر عن شيفرة) تُبلَّغ للإضافة لتتحقق بعد انتقال الصفحة
  const actionOf = b => /إرسال/.test(b.innerText || b.value || "") ? "send" : /حفظ\s*المسود/.test(b.innerText || b.value || "") ? "draft" : "";
  function watchHuman() {
    const form = document.getElementById("composeForm"); if (!form || form.__wqWatch) return; form.__wqWatch = true;
    form.addEventListener("click", e => { if (!e.isTrusted) return; const b = e.target.closest('button[type=submit],input[type=submit]'); const a = b && actionOf(b); if (a) try { chrome.runtime.sendMessage({ type: "wq-human", action: a }); } catch (_) { /* الإضافة أُعيد تحميلها */ } }, true);
  }
  async function run(job) {
    try {
      const who = await fill(job);
      if (job.dry) { say("جاهز (تجربة بلا حفظ)", { done: "dry", who }); return { ok: true, dry: true, who }; }
      // لا نقر على أي زر حفظ أو إرسال أو اعتماد: الموظف يراجع ويضغط بنفسه
      watchHuman();
      try { document.getElementById("Subject")?.scrollIntoView({ block: "center" }); } catch (_) { /* عرض فقط */ }
      say("جاهز: راجع الكتاب واضغط بنفسك «حفظ المسودّة» أو «إرسال»", { who });
      return { ok: true, ready: true, who };
    } catch (e) { const m = e instanceof Stop ? e.message : "خطأ غير متوقع: " + (e && e.message); say("تعذّر", { error: m }); return { ok: false, error: m }; }
  }

  // بعد الحفظ أو الإرسال: يتحقق في الصفحة الناتجة أن الكتاب موجود فعلاً
  async function verify(job) {
    const key = String(job.subj || "").trim().slice(0, 30);
    if (job.mode === "draft") {
      const row = await waitFor(() => [...document.querySelectorAll("tr")].find(r => key && r.innerText.includes(key)), 15000);
      if (!row) return { ok: false, error: "لم أجد المسودة في صندوق المسودات بعد الحفظ" };
      const id = row.querySelector('input[name=draftId]')?.value || "";
      return { ok: true, ref: id ? "مسودة " + id : "مسودة" };
    }
    const m = /\/Documents\/[A-Za-z]*\/?(\d+)/.exec(location.pathname) || /(\d{3,})/.exec(location.pathname);
    const body = document.body.innerText || "";
    if (/\/Compose/.test(location.pathname)) return { ok: false, error: "بقيت الصفحة في النموذج ولم يُقبل الإرسال" };
    return { ok: true, ref: m ? "كتاب " + m[1] : (key && body.includes(key) ? "أُرسل" : "أُرسل (تحقق من صندوق الصادر)") };
  }

  // ===== v2.6 (JL-SYNC-2): «مزامنة الآن» من هذا الجهاز: يقرأ الوارد (لي ولمن أعمل بالإنابة عنه) وتفاصيل الكتب المتغيّرة =====
  const txt = e => (e ? (e.innerText || e.textContent || "") : "").replace(/[ \t ]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  const html = async u => { const r = await fetch(u, { credentials: "include", headers: { "X-Requested-With": "XMLHttpRequest" } });
    if (/\/Account\/Login/i.test(r.url)) fail("login"); return { r, t: await r.text() }; };
  const parseDoc = t => new DOMParser().parseFromString(t, "text/html");
  // الصف بترتيب أعمدة الوارد نفسه (الحالة الثانية = عنوان أيقونة الإجراء) كما تتوقعه watheqa-ingest
  // الأعمدة بأسمائها لا بمواضعها: وارد «العرض بالإنابة» بلا عمود تحديد، والمعرّف فيه على زر الإجراءات فقط
  const COLS = [".inbox-select", ".inbox-status-ic", ".inbox-subject", ".inbox-docno", ".inbox-col-state", ".inbox-sender", ".inbox-col-created", ".inbox-col-lastaction", ".inbox-col-actions"];
  const rowOf = tr => { const el = tr.querySelector("[data-document-id],[data-doc-id]"); const id = el?.dataset.documentId || el?.dataset.docId; if (!/^\d+$/.test(id || "")) return null;
    const cells = COLS.map((c, i) => { const td = tr.querySelector(":scope > td" + c); return !td || i === 0 ? "" : txt(td) || td.querySelector("[title]")?.getAttribute("title") || ""; });
    return { id, no: txt(tr.querySelector(".inbox-docno")), subj: txt(tr.querySelector(".subject-line")), row: cells }; };
  const lastOf = d => { const m = /(\d{4})\/(\d{2})\/(\d{2})(?: (\d{2}):(\d{2}))?/.exec(d.row[7] || ""); return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4] || "23"}:${m[5] || "59"}` : ""; };
  const newest = (L, since, n) => L.filter(d => !since || !lastOf(d) || lastOf(d) >= since).sort((x, y) => lastOf(y).localeCompare(lastOf(x))).slice(0, n);
  // 3.2.0: قائمة الإنابات تُقرأ مرة لكل خمس دقائق (كانت تُطلب مع كل كتاب)
  let SEC = null;
  const secretaries = () => { if (!SEC || Date.now() - SEC.at > 300000) { const p = html("/Secretaries").then(({ t }) => [...new Set([...parseDoc(t).querySelectorAll('a[href*="/Inbox?viewAs="]')].map(a => (/viewAs=(\d+)/.exec(a.getAttribute("href")) || [])[1]).filter(Boolean))]); SEC = { at: Date.now(), p }; p.catch(() => { SEC = null; }); } return SEC.p; };
  async function readInbox(viewAs, since, max) {
    const q = viewAs ? `viewAs=${encodeURIComponent(viewAs)}` : "";
    const { t } = await html(`/Inbox${q ? "?" + q : ""}`); const d = parseDoc(t);
    const out = [...d.querySelectorAll("tbody tr")].map(rowOf).filter(Boolean);
    let cursor = d.getElementById("inboxMore")?.dataset.cursor || "";
    while (cursor && out.length < max && !(since && out.length && lastOf(out[out.length - 1]) && lastOf(out[out.length - 1]) < since)) {
      const { r, t: more } = await html(`/Inbox?handler=More${q ? "&" + q : ""}&cursor=${encodeURIComponent(cursor)}`);
      const rows = [...parseDoc(`<table><tbody>${more}</tbody></table>`).querySelectorAll("tbody tr")].map(rowOf).filter(Boolean);
      if (!rows.length) break; out.push(...rows); cursor = r.headers.get("x-next-cursor") || "";
    }
    return out.map(x => ({ ...x, viewAs }));
  }
  let NOATT = false; // 3.0.1: «مزامنة الآن» تقرأ الكتب بلا مرفقات؛ المرفقات من طابور الخادم (wq-att) بعد حكم الدمج
  // 3.1.1 (21/12/2026): الكتاب الفرعي (الرد) صار رابطه ‎?id=<الأصلي>&archive=<الفرعي>؛ معرّفه في إنجاز رقم الأرشيف، ورقمه من نص الرابط («كتاب فرعي 2612-5373-02»)
  const subOf = a => { const h = a.getAttribute("href") || "", id = (/[?&]id=(\d+)/.exec(h) || [])[1], ar = (/[?&]archive=(\d+)/.exec(h) || [])[1];
    return id ? { id: ar || id, parent: ar ? id : "", archive: ar || "", no: (/(\d{4}-\d{4}(?:-\d{1,3})?)/.exec(txt(a)) || [])[1] || "" } : null; };
  async function readView(d) {
    const { t } = await html(`/Documents/View?id=${encodeURIComponent(d.parent || d.id)}${d.archive ? "&archive=" + encodeURIComponent(d.archive) : ""}${d.viewAs ? "&viewAs=" + encodeURIComponent(d.viewAs) : ""}`);
    const v = parseDoc(t); if (!v.querySelector(".letter-sheet")) return d;
    const date = (/(\d{2}\/\d{2}\/\d{4})/.exec(txt(v.querySelector(".letter-dates"))) || [])[1] || "";
    const actions = [...v.querySelectorAll("#docTimeline tbody tr")].map(tr => [...tr.children].map(td => txt(td)).filter(x => x && x !== "—").join(" ")).filter(Boolean).join(" | ");
    const subs = [...v.querySelectorAll(".doc-switch-row[href]")].map(subOf).filter(x => x && x.id !== String(d.id)), links = subs.map(x => x.id);
    const body = txt(v.querySelector(".letter-body-static")), sheet = txt(v.querySelector(".letter-sheet"));
    const subj = d.subj || ((/الموضوع\s*:\s*([^\n]+)/.exec(sheet) || [])[1] || "").trim(), no = d.no || ((/(\d{4}-\d{4}(?:-\d{1,3})?)/.exec(txt(v.querySelector(".letter-dates")) || sheet) || [])[1] || "");
    return { ...d, no, subj, subs, date, to: txt(v.querySelector(".letter-intro")), body, signer: [txt(v.querySelector(".letter-sender-name")), txt(v.querySelector(".letter-sender-role"))].filter(Boolean).join("\n ") || txt(v.querySelector(".letter-sender")), actions, links, ...(NOATT ? {} : await attOf(v, d.id, body)) };
  }
  // رد واحد: صلاحية كتابه أولًا ثم البقية. الدخول المنتهي يوقف المزامنة كلها، وخطأ الشبكة يُعاد مرة
  async function readSub(d, as) { let why = "no_access";
    for (const who of [...new Set([d.viewAs || "", "", ...as])]) for (let t = 0; t < 2; t++) {
      try { const g = await readView({ ...d, viewAs: who }); if (g.body) return { g }; break; }
      catch (e) { if (e instanceof Stop) throw e; why = "net"; } }
    return { g: null, why }; }
  // ===== v2.7 (JL-ATT): مرفقات الكتاب. بيانات الأنشطة (الشيخ، المسجد، الأيام، الوقت) كثيرًا ما تكون في المرفق لا في نص الكتاب =====
  // تُنزَّل بجلسة الموظف نفسه وتُرسل للإضافة (sw.js) لترفعها إلى إنجاز؛ يقرأ نصها متصفح الموظف في إنجاز (pdf.js أو OCR).
  const ATT_RE = /attach|download|getfile|\/files?\/|handler=(?:file|att)|\.(?:pdf|jpe?g|png|gif|tiff?|bmp|webp|docx?|xlsx?)(?:[?#]|$)/i;
  const ATT_BUDGET = { left: 0 };
  const ATT_EXT = /^(?:pdf|jpe?g|png|gif|webp|bmp|tiff?|docx?|xlsx?)$/;
  const sniff = b => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 ? "pdf" : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? "png"
    : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "jpg" : b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 ? "gif" : "";
  const b64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(",")[1] || ""); f.onerror = rej; f.readAsDataURL(blob); });
  function attLinks(v) {
    const out = new Map(); const add = (u, name) => { if (!u || /^(?:javascript|mailto|#)/i.test(u)) return; let abs; try { abs = new URL(u, location.origin); } catch (_) { return; }
      if (abs.origin !== location.origin || /\/Documents\/View|\/Inbox|\/Account\//i.test(abs.pathname) || !ATT_RE.test(abs.pathname + abs.search)) return;
      if (!out.has(abs.href)) out.set(abs.href, (name || "").trim()); };
    v.querySelectorAll("a[href]").forEach(a => add(a.getAttribute("href"), a.getAttribute("download") || a.getAttribute("title") || txt(a)));
    v.querySelectorAll("[data-url],[data-href],[data-src],[data-file-url],[data-download-url]").forEach(e => add(e.dataset.url || e.dataset.href || e.dataset.src || e.dataset.fileUrl || e.dataset.downloadUrl, e.getAttribute("title") || txt(e)));
    v.querySelectorAll("iframe[src],embed[src],object[data]").forEach(e => add(e.getAttribute("src") || e.getAttribute("data"), ""));
    v.querySelectorAll("img[src]").forEach(e => { const u = e.getAttribute("src") || ""; if (/attach|getfile|\/files?\//i.test(u)) add(u, e.getAttribute("alt") || ""); });
    // 3.1.0 (B26): صفحة وثيقة تعرض لكل مرفق رابطين (inline=true للعرض وinline=false للتنزيل) فكان كل ملف يُنزَّل ويُخزَّن مرتين،
    // ويضيع ما بعد المرفق الثالث. المفتاح الآن هو المرفق نفسه (رقمه في وثيقة)، والحد 12 مرفقًا.
    const uniq = new Map();
    for (const [url, name] of out) { const k = attKey(url), p = uniq.get(k); if (!p) uniq.set(k, { url, name, ref: attRef(url) }); else if (!p.name && name) p.name = name; }
    return [...uniq.values()].slice(0, 12);
  }
  const attRef = u => (/\/attachments\/(\d{1,12})(?:\/|$)/i.exec(new URL(u, location.origin).pathname) || [])[1] || "";
  const attKey = u => { const x = new URL(u, location.origin); const r = attRef(u); if (r) return "att:" + r; for (const k of ["inline", "download", "disposition"]) x.searchParams.delete(k); x.hash = ""; return x.href; };
  // MD5 للبايتات كما نزلت من وثيقة: يقارنها الخادم ببصمة النسخة المخزّنة ليثبت أن الأصل موجود وقابل للاسترجاع قبل حذف النسخة المؤقتة
  function md5(b) {
    const K = new Int32Array(64).map((_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    const n = b.length, len = ((n + 8) >> 6) * 64 + 64, u = new Uint8Array(len); u.set(b); u[n] = 128; const d = new DataView(u.buffer); d.setUint32(len - 8, (n << 3) >>> 0, true); d.setUint32(len - 4, Math.floor(n / 536870912), true);
    let a0 = 1732584193, b0 = -271733879, c0 = -1732584194, d0 = 271733878; const M = new Int32Array(16);
    for (let o = 0; o < len; o += 64) { for (let i = 0; i < 16; i++) M[i] = d.getInt32(o + i * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) { let F, g; const q = i >> 4;
        if (q === 0) { F = (B & C) | (~B & D); g = i; } else if (q === 1) { F = (D & B) | (~D & C); g = (5 * i + 1) & 15; } else if (q === 2) { F = B ^ C ^ D; g = (3 * i + 5) & 15; } else { F = C ^ (B | ~D); g = (7 * i) & 15; }
        F = (F + A + K[i] + M[g]) | 0; A = D; D = C; C = B; const s = S[q * 4 + (i & 3)]; B = (B + ((F << s) | (F >>> (32 - s)))) | 0; }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0; }
    return [a0, b0, c0, d0].map(x => { const h = new DataView(new ArrayBuffer(4)); h.setInt32(0, x, true); return [0, 1, 2, 3].map(i => h.getUint8(i).toString(16).padStart(2, "0")).join(""); }).join("");
  }
  async function attOf(v, id, body) {
    const L = attLinks(v);
    if (!L.length) {
      // لا رابط مرفق: إن كان الكتاب يذكر مرفقًا نرسل عيّنة من الصفحة ليُصلَح المحدِّد، ولا نعلّم الكتاب «بلا مرفقات»
      if (/مرفق|المرفقات|الكشف المرفق|الجدول المرفق/.test(body + txt(v.querySelector(".letter-sheet")?.parentElement))) {
        const box = [...v.querySelectorAll("section,div,ul,table")].find(e => /مرفق|المرفقات/.test(e.textContent || "") && (e.textContent || "").length < 3000);
        return { att_probe: (box ? box.outerHTML : v.body.innerHTML).slice(0, 6000) };
      }
      return { att: [] };
    }
    const files = [];
    for (const [i, a] of L.entries()) {
      try {
        const r = await fetch(a.url, { credentials: "include" }); if (!r.ok || /\/Account\/Login/i.test(r.url)) continue;
        const type = (r.headers.get("content-type") || "").split(";")[0].trim();
        if (/text\/html/i.test(type)) continue;
        const blob = await r.blob(); if (!blob.size || blob.size > 12e6 || blob.size > ATT_BUDGET.left) continue;
        const cd = r.headers.get("content-disposition") || "", nm = decodeURIComponent((/filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="?([^";]+)/i.exec(cd) || [])[1] || "") || a.name || "مرفق";
        let ext = ((/\.([a-z0-9]{2,5})$/i.exec(nm) || /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(a.url) || [])[1] || (/pdf/.test(type) ? "pdf" : /png/.test(type) ? "png" : /jpe?g/.test(type) ? "jpg" : "bin")).toLowerCase();
        // v2.9: أنواع المستندات والصور فقط؛ ما لا يُعرف امتداده يُفحص بتوقيعه (PDF/PNG/JPEG/GIF)، وغيره لا يُنقل
        if (!ATT_EXT.test(ext)) { ext = sniff(new Uint8Array(await blob.slice(0, 8).arrayBuffer())); if (!ext) continue; }
        ATT_BUDGET.left -= blob.size;
        files.push({ path: `${id}/${i + 1}.${ext}`, name: nm.slice(0, 200), type: type || blob.type, size: blob.size, b64: await b64(blob) });
      } catch (_) {}
    }
    return files.length ? { att_files: files } : { att_probe: "links:" + L.map(x => x.url).join(" ").slice(0, 2000) };
  }
  async function read(job) {
    try {
      const since = String(job.since || ""), max = Math.min(+job.max || 300, 1500); NOATT = !!job.noatt;
      say("قراءة الوارد");
      const as = await secretaries();
      const seen = new Map();
      const boxes = await Promise.all(["", ...as].map(who => readInbox(who, since, max))); // الصناديق معًا، والأولوية بترتيبها كما كانت
      for (const box of boxes) for (const d of box) if (!seen.has(d.id)) seen.set(d.id, d);
      // 4.0 (28/12/2026): الأحدث حركة أولًا من كل الصناديق معًا. كان صندوق المدير يُقرأ أخيرًا فتسقط ردوده عند الحد (6 موافقات لم تصل)
      const list = [...seen.values()], fresh = newest(list, since, +job.views || 300);
      ATT_BUDGET.left = 35e6; // رسائل الإضافة حدها 64 ميغابايت (والملفات تُرسل base64)
      // كتب تنتظر رجوعها رسميًا (يرسلها إنجاز في ids): تُقرأ مهما قدم تاريخ إرسالها، وبكل الإنابات لأن رقمها وحده قد لا يُفتح
      const have = new Set(fresh.map(d => d.id)), held = new Set((Array.isArray(job.ids) ? job.ids : []).map(String).filter(x => /^\d{1,12}$/.test(x) && !have.has(x)).slice(0, 60));
      for (const id of held) fresh.push(seen.get(id) || { id });
      const miss = [];
      for (let i = 0; i < fresh.length; i += 4) { say(`قراءة الكتب ${Math.min(i + 4, fresh.length)} من ${fresh.length}`);
        const got = await Promise.all(fresh.slice(i, i + 4).map(d => held.has(d.id) ? readSub(d, as).then(x => x.g || (miss.push({ id: d.id, no: d.no, why: x.why }), null)) : readView(d).catch(() => d))); got.forEach(g => g && seen.set(g.id, g)); }
      // 4.0: كل رد فرعي في سلسلة أي كتاب (روابط «.doc-switch-row») يُقرأ بلا حد، بصلاحية من فتح كتابنا ثم بقية الإنابات.
      // ما لم يُفتح لا يسقط بصمت: يعود في miss برقمه وسببه، فيُعرف أن المزامنة ناقصة. الخادم يقرر الصلة (wq_is_jaliyat).
      const done = new Set(fresh.map(d => d.id)), subs = [];
      for (const d of fresh) { const g = seen.get(d.id) || d; for (const x of (g.subs || [])) if (!done.has(x.id)) { done.add(x.id); subs.push({ ...x, viewAs: g.viewAs || d.viewAs || "" }); } }
      for (let i = 0; i < subs.length; i += 6) { say(`قراءة الردود ${Math.min(i + 6, subs.length)} من ${subs.length}`);
        await Promise.all(subs.slice(i, i + 6).map(async d => { const { g, why } = await readSub(d, as); if (g) seen.set(g.id, g); else miss.push({ id: d.id, no: d.no, parent: d.parent, why }); })); }
      return { ok: true, docs: [...seen.values()].map(({ viewAs, subs: _s, parent: _p, archive: _a, ...d }) => d), sources: 1 + as.length, subs: subs.length, miss };
    } catch (e) { return { ok: false, error: e instanceof Stop ? e.message : "خطأ غير متوقع: " + (e && e.message) }; }
  }

  // ===== 3.0.1: مرفقات كتاب واحد من طابور الخادم. «بلا مرفقات» (none) فقط إن فُتحت صفحة الكتاب فعلًا (.letter-sheet) ولا روابط مرفقات فيها؛
  // صفحة لم تُفتح لهذا الموظف (ولا بالإنابة) = no_access؛ أي رابط تعذّر تنزيله أو نوعه غير معروف يُعدّ (failed) فلا يُبلَّغ «مكتمل» ناقصًا.
  // probe (3.1.0): تحقق من الأصل فقط: يعيد البصمة والحجم لكل مرفق بلا نقل بايتاته
  // 3.1.2 (22/12/2026): الرد الفرعي (-02) لا يُفتح برقمه وحده؛ رابطه ‎?id=<كتابنا>&archive=<الرد>، ولهذا كانت مرفقات كل الردود الفرعية «غير مفتوحة»
  async function attOne(id, probe, parent) {
    try {
      if (!/^\d{1,12}$/.test(String(id))) return { ok: false, why: "bad_id" };
      let v = null, http = 0;
      for (let i = 0, W = [""]; i < W.length; i++) { const who = W[i];
        const { r, t } = await html(`/Documents/View?id=${encodeURIComponent(parent || id)}${parent ? "&archive=" + encodeURIComponent(id) : ""}${who ? "&viewAs=" + encodeURIComponent(who) : ""}`);
        if (!r.ok) { http = r.status; if (!i) W.push(...await secretaries()); continue; }
        const d = parseDoc(t); if (d.querySelector(".letter-sheet")) { v = d; break; } if (!i) W.push(...await secretaries()); // بحسابه أولًا، ثم من ينوب عنهم
      }
      if (!v) return http >= 500 ? { ok: false, why: "http_" + http } : { ok: false, no_access: true };
      const L = attLinks(v); if (!L.length) return { ok: true, none: true };
      let left = 35e6; // حصة الكتاب وحده: الكتب تُقرأ معًا
      const files = []; let same = 0;
      for (const [i, a] of L.entries()) {
        const r = await fetch(a.url, { credentials: "include" }).catch(() => null);
        if (r && /\/Account\/Login/i.test(r.url)) return { ok: false, login: true };
        if (!r || !r.ok) continue;
        const type = (r.headers.get("content-type") || "").split(";")[0].trim(); if (/text\/html/i.test(type)) continue;
        const blob = await r.blob(); if (!blob.size || blob.size > 12e6 || (!probe && blob.size > left)) continue;
        const sum = md5(new Uint8Array(await blob.arrayBuffer()));
        if (probe) { files.push({ md5: sum, size: blob.size, ref: a.ref }); continue; }
        if (files.some(f => f.md5 === sum && f.size === blob.size)) { same++; continue; } // الملف نفسه مرفق مرتين في الكتاب
        const cd = r.headers.get("content-disposition") || "", nm = decodeURIComponent((/filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="?([^";]+)/i.exec(cd) || [])[1] || "") || a.name || "مرفق";
        let ext = ((/\.([a-z0-9]{2,5})$/i.exec(nm) || /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(a.url) || [])[1] || (/pdf/.test(type) ? "pdf" : /png/.test(type) ? "png" : /jpe?g/.test(type) ? "jpg" : "bin")).toLowerCase();
        if (!ATT_EXT.test(ext)) { ext = sniff(new Uint8Array(await blob.slice(0, 8).arrayBuffer())); if (!ext) continue; }
        left -= blob.size;
        files.push({ path: `${id}/${i + 1}.${ext}`, name: nm.slice(0, 200), type: type || blob.type, size: blob.size, md5: sum, ref: a.ref, b64: await b64(blob) });
      }
      if (probe) return { ok: true, files };
      return files.length ? { ok: true, files, failed: L.length - files.length - same } : { ok: false, why: "att_download" };
    } catch (e) { return e instanceof Stop && e.message === "login" ? { ok: false, login: true } : { ok: false, why: "read" }; }
  }
  // دخول وثيقة سارٍ (أي صفحة غير صفحة الدخول) يرفع إيقاف الجدولة على هذا الجهاز
  if (!/\/Account\/Login/i.test(location.pathname)) try { chrome.runtime.sendMessage({ type: "wq-session-ok" }); } catch (_) { /* الإضافة أُعيد تحميلها */ }

  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg?.type === "wq-ping") { reply({ ok: true, path: location.pathname + location.search }); return; }
    if (msg?.type === "wq-fill") { run(msg.job).then(reply); return true; }
    if (msg?.type === "wq-verify") { verify(msg.job).then(reply); return true; }
    if (msg?.type === "wq-read") { read(msg.job || {}).then(reply); return true; }
    if (msg?.type === "wq-att") { attOne(msg.id, msg.probe === true, /^\d{1,12}$/.test(String(msg.parent || "")) ? String(msg.parent) : "").then(reply); return true; }
  });
})();

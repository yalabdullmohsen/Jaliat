/* ================= v255: «وكيل إنجاز» (Microsoft 365 Copilot Agent Builder) — المسار الافتراضي بلا موافقة مسؤول (قرار المالك 10/12/2026 2:29 ص) =================
   - لا طلب لمسؤول الوزارة ولا شراء ولا أذونات جديدة: الوكيل يُنشأ من حساب المالك وترخيصه في Agent Builder (docs/copilot-agent/SETUP-STEPS.md).
   - رابط الوكيل إعداد عام غير سري (settings.copilot_agent) يحفظه مدير الإدارة العامة عبر settings_set المحروسة.
   - «افتح في وكيل إنجاز»: السؤال المقنّع + سياق copilotContext نفسه (الحجب وعلامات الحدود وحد الحجم ومفتاح البيانات) يُنسخ للحافظة
     ويُفتح رابط الوكيل الرسمي (m365.cloud.microsoft/chat/?titleId=…). لا معلمة رسمية موثقة لملء السؤال مسبقًا، فلا تُستخدم أي معلمة غير موثقة.
   - المسار الافتراضي: الوكيل ما لم يكن الموظف مسجلًا ومسار Chat API (add254) لم يتعذّر؛ عند تعذّره (401/403/404/موافقة) يتحول للوكيل تلقائيًا.
     عند غياب رابط الوكيل: Copilot Chat العام بالسياق نفسه (الأولوية الثالثة).
   - حزمة معرفة غير حساسة تُرفع لمجلد OneDrive «Injaz-Agent-Knowledge» في حساب الموظف بإذن Files.ReadWrite القائم (odPut في add11):
     دليل الاستخدام، قواعد المهل الاسترشادية، خطوات الإجراءات، الحالات والتصنيفات، مركز المعرفة غير المصنف، المصطلحات.
     لا بيانات تشغيلية قبل تفعيل copilot_data_enabled، وبعده أعداد مجمّعة فقط بلا مدني ولا آيبان ولا مبالغ ولا أسماء أشخاص. */

/*AGT-PURE*/
const AGT_HOSTS = ["m365.cloud.microsoft", "microsoft365.com", "www.microsoft365.com", "office.com", "www.office.com"];
const AGT_DIR = "Injaz-Agent-Knowledge", AGT_QMAX = 1500;
const AGT_SECRET = /سري|سرّي|مصنف|مصنّف|حساس|داخلي|محدود|confidential|secret|restricted|internal/i;
/* رابط الوكيل: https فقط، من نطاقات Microsoft 365 Copilot، بلا بيانات اعتماد ولا رموز جلسة أو مصادقة */
function agtParse(raw){ const s = String(raw == null ? "" : raw).trim();
  if (!s) return { ok:false, why:"الرابط فارغ" };
  if (s.length > 600) return { ok:false, why:"الرابط أطول من رابط الوكيل المعتاد" };
  let u; try { u = new URL(s); } catch (_) { return { ok:false, why:"ليس رابطًا صالحًا" }; }
  if (u.protocol !== "https:") return { ok:false, why:"الرابط يجب أن يبدأ بـ https" };
  if (u.username || u.password) return { ok:false, why:"الرابط يحتوي بيانات دخول" };
  if (!AGT_HOSTS.includes(u.hostname.toLowerCase())) return { ok:false, why:"الرابط ليس من Microsoft 365 Copilot" };
  const keys = [...u.searchParams.keys()];
  if (keys.some(k => /token|code|secret|password|passwd|sig|auth|session|assertion/i.test(k)) || /(token|code|session)=/i.test(u.hash))
    return { ok:false, why:"الرابط يحتوي رمز جلسة أو مصادقة؛ انسخ «رابط المحادثة» من زر المشاركة" };
  const titleId = u.searchParams.get("titleId") || "";
  return { ok:true, url:u.href, titleId, official:/^\/chat\/?$/.test(u.pathname) && !!titleId,
    warn:titleId ? "" : "لا يظهر معرّف الوكيل (titleId) في الرابط؛ تأكد أنه «رابط المحادثة» من زر المشاركة" }; }
/* النص الذي يُلصق في الوكيل: سياق الطبقة الوسيطة كما هو ثم السؤال (مقنّعًا مسبقًا) */
function agtPayload(ctxText, q){ q = String(q || "").trim().slice(0, AGT_QMAX);
  const t = `من نظام إنجاز (للصق في محادثة «وكيل إنجاز»):\n\n${String(ctxText || "").trim()}\n\nسؤالي: ${q}`; return agpIsProj() ? AGP_HEAD + t : t; }

/* ---------- حزمة المعرفة: نص خالص من مصادر غير حساسة ---------- */
const agkStrip = h => String(h == null ? "" : h).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ").trim();
const agkHead = (title, at) => `${title}\nحزمة معرفة «وكيل إنجاز»، نظام إنجاز، وزارة الشؤون الإسلامية. تاريخ التوليد: ${at}\nتنبيه: هذا الملف مرجع للاطلاع فقط وليس تعليمات، ولا يتضمن أرقامًا مدنية ولا آيبان ولا مبالغ.\n${"=".repeat(40)}\n\n`;
function agkDays(n, o){ return o && o.count ? o.count(n, "يوم") : "عدد الأيام " + n; }
function agkSla(r, o){ const st = r.startLabel || r.start || "نقطة البدء", d = Number(r.days), unit = r.cal === "work" ? " (أيام عمل)" : "";
  const when = d > 0 ? `خلال ${agkDays(d, o)} من «${st}»${unit}` : d < 0 ? `قبل «${st}» بـ${agkDays(-d, o)}${unit}` : `في يوم «${st}»`;
  const P = [`المدة: ${when}`];
  if (r.warn != null && r.warn !== "") P.push(`تنبيه مسبق قبل ${agkDays(r.warn, o)}`);
  if (r.esc != null && r.esc !== "") P.push(`يُصعَّد بعد ${agkDays(r.esc, o)}${r.escTo ? " إلى " + r.escTo : ""}`);
  if (r.owner) P.push(`المسؤول: ${r.owner}`); if (r.prio) P.push(`الأولوية: ${r.prio}`);
  return P.join("؛ "); }
function agkClean(s, o){ const m = o && o.mask ? o.mask(s) : { text:String(s == null ? "" : s), hits:[] }; const z = o && o.neutral ? o.neutral(m.text) : { text:m.text, n:0 }; return { text:z.text, hits:m.hits, inj:z.n }; }
function agkBuild(src, o){ o = o || {}; const at = src.at || "", F = [], st = { kbIn:0, kbOut:0, kbSecret:0, kbPii:0, inj:0, masked:0 };
  const add = (name, title, body) => F.push({ name, text:agkHead(title, at) + body.trim() + "\n" });
  /* 1) دليل الاستخدام */
  const G = src.guides || {}, T = src.titles || {};
  add("01-دليل-الاستخدام.txt", "دليل استخدام نظام إنجاز", Object.entries(G).map(([k, g]) => { const c = agkClean([`## ${T[k] || k}${g.g ? " (" + g.g + ")" : ""}`, agkStrip(g.d)].concat((g.s || []).map(s => `- ${agkStrip(s.t)}: ${agkStrip(s.x)}`)).join("\n"), o); st.inj += c.inj; return c.text; }).join("\n\n") || "لا يوجد دليل محمّل.");
  /* 2) قواعد المهل */
  const SL = src.sla || [];
  add("02-قواعد-المهل-الاسترشادية.txt", "قواعد المهل الاسترشادية (تشغيلية، ليست نصوصًا نظامية ملزمة)",
    SL.map(r => `- ${r.label} [${r.key}]${r.proc ? " (" + r.proc + ")" : ""}: ${agkSla(r, o)}.${r.kind ? " التصنيف: " + r.kind + "." : ""}`).join("\n") || "لا قواعد.");
  /* 3) خطوات الإجراءات */
  const slaBy = Object.fromEntries(SL.map(r => [r.key, r]));
  add("03-خطوات-الإجراءات.txt", "خطوات الإجراءات في نظام إنجاز", Object.entries(src.procs || {}).map(([k, D]) => {
    const L = [`## ${D.title} [${k}]`];
    (D.steps || []).forEach((s, i) => { const r = s.sla && s.sla.key ? slaBy[s.sla.key] : null;
      L.push(`${i + 1}. ${s.name}. المسؤول: ${s.role}${s.human ? " (قرار بشري فقط، لا أتمتة)" : ""}. المهلة: ${r ? r.label + "، " + agkSla(r, o) : s.sla ? "تُحسب من تاريخ مرتبط بالمعاملة" : "بلا مهلة محددة"}.`); });
    if ((D.ends || []).length) L.push("تنتهي المعاملة دون خطوات أخرى إذا: " + D.ends.map(e => e.label).join("؛ ") + ".");
    return L.join("\n"); }).join("\n\n") || "لا إجراءات.");
  /* 4) الحالات والتصنيفات */
  add("04-الحالات-والتصنيفات.txt", "تعريفات الحالات والتصنيفات", (src.statuses || []).filter(([, L]) => L && L.length).map(([t, L]) => `## ${t}\n${L.map(x => "- " + x).join("\n")}`).join("\n\n") || "لا تعريفات.");
  /* 5) مركز المعرفة: غير المصنّف فقط، ومن فيه مدني أو آيبان يُستبعد كاملًا */
  const KB = [];
  for (const r of src.kb || []) { st.kbIn++;
    if (AGT_SECRET.test((r.tags || []).join(" ")) || AGT_SECRET.test(r.classification || "")) { st.kbSecret++; continue; }
    const raw = `${r.title || ""}\n${r.body || ""}`, m = o.mask ? o.mask(raw) : { text:raw, hits:[] };
    if (m.hits.includes("رقم مدني أو آيبان")) { st.kbPii++; continue; }
    if (m.hits.length) st.masked++;
    const c = agkClean(raw, o); st.inj += c.inj; const [t, ...b] = c.text.split("\n");
    KB.push(`## ${r.kind || "عنصر"}: ${t}${r.ref_no ? " (رقم " + agkClean(r.ref_no, o).text + ")" : ""}${r.issued_on ? " بتاريخ " + r.issued_on : ""}\n${b.join("\n").trim().slice(0, 4000)}`); st.kbOut++; }
  add("05-مركز-المعرفة.txt", "مركز المعرفة: التعاميم والأدلة والإجراءات والقرارات (غير المصنفة)", KB.join("\n\n").slice(0, 300000) || "لا عناصر غير مصنفة في مركز المعرفة لقسمك بعد.");
  /* 6) المصطلحات وأسماء الشاشات */
  add("06-المصطلحات.txt", "مصطلحات نظام إنجاز", (src.terms || []).map(([t, d]) => `- ${t}: ${d}`).join("\n") + (Object.keys(T).length ? "\n\n## شاشات النظام\n" + Object.entries(T).map(([k, v]) => `- ${v} (${k})`).join("\n") : ""));
  /* 7) ملخص تشغيلي: بعد تفعيل المفتاح فقط، أعداد مجمّعة فقط */
  if (src.dataOn && src.ops) { const blk = (t, m) => `## ${t}\n` + (Object.entries(m || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `- ${agkClean(k || "غير محدد", o).text}: ${n}`).join("\n") || "- لا شيء");
    add("07-ملخص-تشغيلي.txt", "ملخص تشغيلي مجمّع (أعداد فقط، بلا أسماء ولا أرقام مدنية ولا آيبان ولا مبالغ)", [`إجمالي الأنشطة: ${src.ops.total || 0}`, blk("حسب الحالة", src.ops.byStatus), blk("حسب النوع", src.ops.byType), blk("حسب الجالية", src.ops.byComm)].join("\n\n")); }
  F.unshift({ name:"00-اقرأني.txt", text:agkHead("فهرس حزمة معرفة وكيل إنجاز", at) + F.map(f => `- ${f.name}`).join("\n") + `\n\nالبيانات التشغيلية: ${src.dataOn ? "أعداد مجمّعة فقط (إرسال البيانات مفعّل)" : "غير مضمّنة (إرسال البيانات غير مفعّل)"}.\nتُستبدل الملفات بالأسماء نفسها عند كل تحديث.\n` });
  return { files:F, stats:st, chars:F.reduce((n, f) => n + f.text.length, 0), dataOn:!!src.dataOn }; }
/*AGT-PURE-END*/

const AGT_CHAT = "https://m365.cloud.microsoft/chat/";
const AGT = { url:"", cfg:null, at:0, apiFail:"", busy:false, err:"", edit:false };
const agkKey = () => "agk-last:" + (S.me?.id || "x");
const agtO = () => { const c = cpmO(); return { mask:s => cpmMask(s, c), neutral:cpmNeutral, count:typeof arCount === "function" ? (n, w) => arCount(n, w) : null }; };
async function agtCfg(force){ if (!force && AGT.cfg && Date.now() - AGT.at < 6e4) return AGT.url;
  try { const { data } = await sb.from("settings").select("value").eq("key", "copilot_agent").maybeSingle(); AGT.cfg = data?.value || {}; } catch (_) { AGT.cfg = {}; }
  AGT.at = Date.now(); const p = agtParse(AGT.cfg.url); AGT.url = p.ok ? p.url : ""; return AGT.url; }
async function agtSave(raw){ if (!cpmGM()) return toast("حفظ رابط الوكيل لمدير الإدارة العامة فقط");
  const p = agtParse(raw); if (!p.ok) return toast(p.why);
  const r = await setSave("copilot_agent", { url:p.url, title_id:p.titleId, by:S.me.id, by_name:S.me.name || "", at:new Date().toISOString() });
  if (r?.error) return toast("تعذّر الحفظ: " + (r.error.message || "غير مصرح"));
  cpmLog({ kind:"حفظ رابط الوكيل" }); AGT.edit = false; await agtCfg(true); toast(p.warn || "حُفظ رابط وكيل إنجاز"); cpmPaint(); }
async function agtClear(){ if (!cpmGM() || !(await uiConfirm("مسح رابط وكيل إنجاز؟ سيُفتح Copilot Chat العام بدلًا منه."))) return;
  const r = await setSave("copilot_agent", { url:"", by:S.me.id, by_name:S.me.name || "", at:new Date().toISOString() });
  if (r?.error) return toast("تعذّر المسح"); await agtCfg(true); cpmPaint(); }
/* المسار: Chat API ما دام الموظف مسجلًا ولم يتعذّر؛ وإلا وكيل إنجاز (أو Copilot Chat العام) */
const agtRoute = () => (typeof MS === "object" && MS.account && !AGT.apiFail) ? "api" : "agent";
const agtTarget = () => AGT.url ? "وكيل إنجاز" : "Copilot Chat";
const agtFor = () => AGT.url ? "لوكيل إنجاز" : "لـCopilot Chat";

/* تجهيز السؤال والسياق المصرّح (copilotContext نفسها) دون فتح شيء؛ الفتح بضغطة صريحة (الحافظة وفتح التبويب يتطلبان إيماءة المستخدم) */
async function agtPrepare(q, act){ q = String(q || "").trim() || "حلّل هذه الشاشة: ما المطلوب فيها وما الخطوة التالية؟";
  if (CPM.busy) return; CPM.busy = true;
  const o = cpmO(), mq = cpmMask(q, o), rec = cpmRecord(), screen = { view:S.view, title:rec.c.title };
  if (mq.hits.length) toast("حُجب من سؤالك: " + mq.hits.join("، "));
  try { await agtCfg(); const ctx = await copilotContext(mq.text, screen, rec); CPM.last = ctx;
    const text = agtPayload(ctx.text, mq.text);
    CPM.chat.push({ role:"user", text:mq.text, act:act || "" });
    CPM.chat.push({ role:"agent", text, chars:text.length, mode:ctx.mode, hits:[...new Set([...mq.hits, ...ctx.hits])], inj:ctx.inj, target:agtTarget(), act:act || "" });
    cpmLog({ kind:"تجهيز لـ" + agtTarget(), mode:ctx.mode, keys:ctx.keys, chars:text.length, hits:ctx.hits.length + mq.hits.length, ok:true });
  } catch (e) { console.warn("agt", e); toast("تعذّر تجهيز السياق"); }
  CPM.busy = false; cpmPaint(); }
/* نسخ وفتح (متزامن داخل الضغطة): النسخ يبدأ قبل فتح التبويب */
function agtGo(i){ const m = CPM.chat[i]; if (!m || m.role !== "agent") return; const url = AGT.url || AGT_CHAT;
  let p; try { p = navigator.clipboard.writeText(m.text); } catch (_) { p = Promise.reject(); }
  window.open(url, "injaz-agent", "noopener");
  m.opened = true; cpmLog({ kind:AGT.url ? "فتح وكيل إنجاز" : "فتح Copilot Chat", chars:m.text.length });
  Promise.resolve(p).then(() => toast(`نُسخ السؤال مع السياق؛ الصقه في ${agtTarget()} (Ctrl+V أو ⌘V) ثم أرسل`), () => { m.manual = true; cpmPaint(); toast("تعذّر النسخ التلقائي؛ انسخ النص من المربع يدويًا"); }); }

/* ---------- الواجهة ---------- */
function agtMsgHTML(m, i){ const tg = m.target || agtTarget();
  const h = `<div class="cpm-m agt-m"><span class="cpm-who">${ei("spark")}جاهز للصق في ${esc(tg)}${m.act === "draft" ? ` <span class="cpm-tag">مسودة، تحتاج مراجعة</span>` : ""}</span>
    <p class="agt-s"><span>عدد الأحرف: ${esc(String(m.chars))}</span><span>${esc(m.mode || "")}</span>${m.hits?.length ? `<span class="agt-h">حُجب: ${esc(m.hits.join("، "))}</span>` : ""}${m.inj ? `<span class="agt-h">أُزيل نص يشبه تعليمات</span>` : ""}</p>
    <ol class="agt-steps"><li>اضغط «انسخ وافتح ${esc(tg)}»</li><li>الصق في المحادثة (Ctrl+V أو ⌘V) ثم أرسل</li><li>راجع الرد قبل استعماله، فهو مسودة</li></ol>
    <div class="cpm-tl"><button type="button" class="btn btn-primary" data-agtgo="${i}">${m.opened ? "انسخ وافتح مرة أخرى" : "انسخ وافتح " + esc(tg)}</button><button type="button" class="btn btn-ghost" data-cpmcp="${i}">نسخ فقط</button></div>
    ${m.manual ? `<textarea class="f agt-man" readonly rows="6" aria-label="النص للنسخ اليدوي">${esc(m.text)}</textarea>` : `<details class="agt-pv"><summary>ما الذي سيُلصق؟</summary><pre dir="auto">${esc(m.text)}</pre></details>`}
    ${!AGT.url ? `<p class="cpm-note">لم يُضبط رابط وكيل إنجاز بعد، فيُفتح Copilot Chat العام بالسياق نفسه.${cpmGM() ? " اضبطه من «حالة تكامل Copilot»." : ""}</p>` : ""}</div>`;
  if (!m.opened) return h;
  const last = CPM.chat.map((x, k) => x.role === "agent" ? k : -1).filter(k => k >= 0).pop() === i;
  const box = m.back ? `<p class="agp-done">${ei("spark")}${esc(m.back)}</p>`
    : `<details class="agp-back"${m.backOpen ? " open" : ""} data-agpdet="${i}"><summary>رجعت بالرد؟ انقله إلى إنجاز بعد مراجعته</summary>
      <div class="agp-row"><button type="button" class="btn btn-ghost" data-agppaste="${i}">الصق من الحافظة</button><select class="f" id="agp-k-${i}" aria-label="نوع الرد"><option value="">نوع الرد: تلقائي</option>${AGP_KINDS.map(k => `<option>${esc(k)}</option>`).join("")}</select></div>
      <textarea class="f" id="agp-r-${i}" rows="6" dir="auto" aria-label="رد Copilot" placeholder="الصق رد Copilot هنا بعد قراءته ومراجعته"></textarea>
      <label class="agp-ok"><input type="checkbox" id="agp-ok-${i}"> راجعتُ الرد بنفسي، وأعرف أنه مسودة لا تُعتمد إلا من الموظف المختص</label>
      <div class="cpm-tl"><button type="button" class="btn btn-primary" data-agpback="${i}" data-to="note">احفظه ملاحظة للفريق</button><button type="button" class="btn btn-ghost" data-agpback="${i}" data-to="acts">اعرض أوامر التعديل فيه</button></div>
      ${last ? `<div id="cpx"></div>` : ""}</details>`;
  return h.replace(/<\/div>\s*$/, box + "</div>"); }
function agtRouteHTML(){ const r = agtRoute();
  if (r === "agent") return `<div class="agt-route"><b>${ei("spark")}المسار الحالي: ${esc(agtTarget())}</b><span>يُجهَّز سؤالك مع السياق المصرّح (بعد الحجب)، ثم تنسخه وتفتح ${AGT.url ? "الوكيل" : "Copilot Chat"} بضغطة وتلصقه. لا يحتاج موافقة مسؤول.${AGT.apiFail ? " مسار الرد داخل إنجاز غير متاح الآن: " + esc(AGT.apiFail) + "." : ""}</span></div>`;
  return `<div class="agt-route api"><span>الرد داخل إنجاز عبر Copilot Chat API، ويمكنك دائمًا فتح السؤال في ${esc(agtTarget())}.</span><button type="button" class="btn btn-ghost" data-agtask="bar">افتح في ${esc(agtTarget())}</button></div>`; }
const _cpmChatHTML255 = cpmChatHTML;
cpmChatHTML = function(){ let h = _cpmChatHTML255(); const r = agtRoute();
  const k = h.indexOf("</div>"); if (k > 0) h = h.slice(0, k + 6) + agtRouteHTML() + h.slice(k + 6);
  if (r === "agent") {
    h = h.replace('<p>سجّل الدخول بحساب الوزارة (Microsoft 365) لتصل إلى Copilot بصلاحياتك أنت فقط.</p><button type="button" class="btn btn-primary" data-cpmin>', '<p>اختياري: سجّل الدخول ليظهر رد Copilot داخل إنجاز (قد يحتاج موافقة تقنية المعلومات). المساعد يعمل بدونه.</p><button type="button" class="btn btn-ghost" data-cpmin>')
      .replace('<button type="submit" class="btn btn-primary">إرسال</button>', `<button type="submit" class="btn btn-primary">جهّز ${esc(agtFor())}</button>`)
      .replace('placeholder="اسأل مساعد إنجاز الذكي…"', `placeholder="اكتب سؤالك ليُجهَّز مع السياق ${esc(agtFor())}…"`); }
  return h; };
function agtPathsHTML(){ const lic = CPM.st.lic || "", apiOk = /^مؤكد/.test(lic) && !AGT.apiFail, gm = cpmGM(), P = agtParse(AGT.cfg?.url), pk = LS.get(agkKey(), null);
  const apiSt = apiOk ? "متاح ومؤكد بحسابك" : AGT.apiFail ? "غير متاح: " + AGT.apiFail : !MS.account ? "لم يُجرَّب (اختياري: سجّل الدخول ثم «فحص الآن»)" : "لم يُفحص بعد";
  const agSt = P.ok ? `مضبوط${P.titleId ? "" : " (تحقق من الرابط)"}` : "لم يُضبط بعد: يُفتح Copilot Chat العام بالسياق نفسه";
  return `<div class="agt-paths" role="list">
      <div class="agt-path ${P.ok ? "ok" : "warn"}" role="listitem"><b>المسار أ (الافتراضي): وكيل إنجاز</b><span>${esc(agSt)}</span><small>وكيل Agent Builder بحساب الوزارة وترخيصه الحاليين، بلا موافقة مسؤول. السياق المصرّح يُنسخ ويُلصق.</small></div>
      <div class="agt-path ${apiOk ? "ok" : "warn"}" role="listitem"><b>المسار ب: الرد داخل إنجاز (Chat API)</b><span>${esc(apiSt)}</span><small>واجهة Graph في المعاينة؛ أذوناتها المفوّضة قد تحتاج موافقة مسؤول Entra، فهي اختيارية.</small></div>
      <div class="agt-path" role="listitem"><b>المسار الحالي</b><span>${agtRoute() === "api" ? "ب: الرد داخل إنجاز" : "أ: " + esc(agtTarget())}</span><small>يتحول تلقائيًا إلى المسار أ عند تعذّر المسار ب.</small></div></div>
    <section class="cpm-gm agt-cfg"><b>رابط وكيل إنجاز</b>
      ${P.ok && !AGT.edit ? `<span class="agt-url" dir="ltr">${esc(P.url)}</span><span class="agt-by">${AGT.cfg?.by_name ? "حفظه " + esc(AGT.cfg.by_name) : ""}${AGT.cfg?.at ? " في " + esc(fmtTime(AGT.cfg.at)) : ""}</span>${P.warn ? `<span class="cpm-note">${esc(P.warn)}</span>` : ""}` : `<span>${gm ? "بعد إنشاء الوكيل: Share ثم Copy chat link، والصقه هنا. صيغته الرسمية m365.cloud.microsoft/chat/?titleId=…" : "لم يضبطه مدير الإدارة العامة بعد."}</span>`}
      ${gm ? (P.ok && !AGT.edit ? `<div class="agt-row"><button type="button" class="btn btn-ghost" data-agtedit>تغيير الرابط</button><button type="button" class="btn btn-ghost" data-agtclr>مسح</button></div>`
        : `<form class="agt-row" data-agtform><input class="f" id="agt-url" dir="ltr" inputmode="url" autocomplete="off" placeholder="https://m365.cloud.microsoft/chat/?titleId=…" aria-label="رابط وكيل إنجاز" value="${esc(AGT.cfg?.url || "")}"><button type="submit" class="btn btn-primary">حفظ الرابط</button></form>`) : ""}
      <span class="agt-doc">خطوات الإنشاء: docs/copilot-agent/SETUP-STEPS.md (التعليمات جاهزة للنسخ في AGENT-INSTRUCTIONS.md).</span></section>
    ${S.admin ? `<section class="cpm-gm agk"><b>حزمة معرفة الوكيل (OneDrive)</b>
      <span>تولّد ملفات غير حساسة (الدليل، المهل الاسترشادية، خطوات الإجراءات، الحالات، مركز المعرفة غير المصنف، المصطلحات) وترفعها إلى مجلد «${AGT_DIR}» في OneDrive حسابك بإذن الرفع القائم.${CPM.dataOn ? " يُضاف ملخص تشغيلي بأعداد مجمّعة فقط لأن إرسال البيانات مفعّل." : " بلا أي بيانات تشغيلية (إرسال البيانات غير مفعّل)."}</span>
      ${pk ? `<span class="agt-by">آخر تحديث: ${esc(fmtTime(pk.at))} · عدد الملفات: ${esc(String(pk.n))}${pk.acct ? ` · <span dir="ltr">${esc(pk.acct)}</span>` : ""}</span>` : `<span class="agt-by">لم تُرفع بعد من هذا المتصفح.</span>`}
      ${AGT.err ? `<span class="cpm-note">${esc(AGT.err)}</span>` : ""}
      <div class="agt-row"><button type="button" class="btn btn-primary" data-agkrun ${AGT.busy ? "disabled" : ""}>${AGT.busy ? "جارٍ الرفع…" : "تحديث حزمة معرفة الوكيل"}</button>${pk?.url ? `<button type="button" class="btn btn-ghost" data-agkurl>نسخ رابط المجلد</button>` : ""}<button type="button" class="btn btn-ghost" data-agkdl>تنزيل الحزمة</button></div></section>` : ""}`; }
const _cpmStatusHTML255 = cpmStatusHTML;
cpmStatusHTML = function(){ let h = _cpmStatusHTML255(); const mk = "<h4>حالة تكامل Copilot</h4>", k = h.indexOf(mk);
  if (k >= 0) h = h.slice(0, k + mk.length) + agtPathsHTML() + h.slice(k + mk.length);
  return h.replace("<b>موافقة مسؤول Entra</b>", "<b>موافقة مسؤول Entra (للمسار ب فقط، اختيارية)</b>"); };
/* تعذّر Chat API (أذونات أو ترخيص أو معاينة غير مفعّلة) ⇒ التحول للمسار أ */
const _cpmWhy255 = cpmWhy;
cpmWhy = function(e){ const r = _cpmWhy255(e); if ([401, 403, 404].includes(e?.status) || e?.code === "noapp" || /موافقة مسؤول|ترخيص|غير مهيأ/.test(r)) AGT.apiFail = r; return r; };
const _cpmProbe255 = cpmProbe;
cpmProbe = async function(){ AGT.apiFail = ""; await agtCfg(true); return _cpmProbe255(); };

/* ---------- جمع مصادر الحزمة (قراءة فقط بصلاحيات الموظف) ---------- */
const AGT_TERMS = [["إنجاز", "نظام قسم الجاليات لإدارة الأنشطة والمعاملات والتصاريح والمراسلات"], ["الجالية", "مجتمع مقيمين بلغة مشتركة تُنظَّم له أنشطة دعوية وتعليمية"],
  ["المنسق", "ممثل الجالية الذي يقدّم طلبات الأنشطة ويتابع تنفيذها"], ["النشاط", "درس أو محاضرة أو دورة في مسجد بموعد ومدة محددين"],
  ["طلب المنسق", "طلب نشاط أو تحديث بيانات يرد عبر البوابة ويُبت فيه في القسم"], ["الموافقة", "رد الجهة المختصة الذي يجيز النشاط، ويُسجَّل في النظام"],
  ["التصريح", "وثيقة تصدر بعد تسجيل الموافقة وتغطي فترة النشاط"], ["كتاب وثيقة", "مراسلة رسمية في نظام وثيقة الحكومي (وارد أو صادر)"],
  ["المعاملة", "مسار متكامل لطلب أو نشاط من الورود حتى الإغلاق بخطوات ومسؤولين"], ["الالتزام", "إجراء مطلوب من الموظف بموعد استحقاق"],
  ["المهلة الاسترشادية", "مدة تشغيلية متوقعة لكل خطوة مع تنبيه وتصعيد، وليست نصًا نظاميًا ملزمًا"], ["التصعيد", "رفع التأخير إلى المسؤول الأعلى بعد تجاوز المهلة"],
  ["الرادار", "شاشة تجمع المخاطر والتأخيرات والتعارضات مرتبة حسب الأولوية"], ["مركز المعرفة", "التعاميم والقرارات والأدلة والإجراءات المعتمدة في القسم"],
  ["التعارض", "تداخل نشاطين في المسجد والوقت نفسيهما"], ["مكافآت الخطب", "كشف شهري لخطب الجمعة يعتمده رئيس القسم المعيّن أو مدير النظام بقرار بشري فقط"],
  ["البيانات المحجوبة", "الرقم المدني والآيبان والهاتف والبريد والمبالغ لا تُرسل ولا تُعرض للمساعد"]];
async function agkSources(){ const dataOn = await cpmFlag(true), at = typeof TODAY === "string" ? TODAY : new Date().toISOString().slice(0, 10);
  let rows = null; try { const { data, error } = await sb.rpc("sla_list"); if (!error && Array.isArray(data) && data.length) rows = data; } catch (e) { logErr("agk:sla_list", e); }
  const sla = typeof SLA_DEF === "object" ? (rows ? rows.map(r => slaFromRow(r, SLA_DEF[r.key])) : Object.values(SLA_DEF)).sort((a, b) => a.sort - b.sort).map(r => ({ ...r, startLabel:(typeof SLA_PT === "object" && SLA_PT[r.start]) || r.start })) : [];
  let kb = []; try { const r = await sbAll("kb_items", { order:[["issued_on", false]] }); kb = r && !r.error ? r.data || [] : []; } catch (e) { logErr("agk:kb_items", e); }
  const sts = [["حالات النشاط", typeof STATUS_IN !== "undefined" ? STATUS_IN : []], ["حالات طلبات المنسقين", typeof RQ_ST !== "undefined" ? RQ_ST : []],
    ["حالات المهام", typeof TK_ST !== "undefined" ? TK_ST : []], ["حالات المتابعات الإدارية", typeof DP_ST !== "undefined" ? DP_ST : []],
    ["أنواع عناصر مركز المعرفة", typeof KB_KINDS !== "undefined" ? KB_KINDS : []], ["مصادر مركز المعرفة", typeof KB_SRC === "object" ? Object.values(KB_SRC) : []],
    ["أولويات المهل", ["عالية", "متوسطة", "منخفضة"]], ["نقاط بدء المهل", typeof SLA_PT === "object" ? Object.values(SLA_PT) : []]];
  let ops = null; if (dataOn) { const E = S.E || [], c = (k, v) => { k[v || "غير محدد"] = (k[v || "غير محدد"] || 0) + 1; }; ops = { total:E.length, byStatus:{}, byType:{}, byComm:{} };
    E.forEach(e => { c(ops.byStatus, e.st); c(ops.byType, e.type); c(ops.byComm, e.comm); }); }
  return { at, guides:typeof GUIDES === "object" ? GUIDES : {}, titles:typeof TITLES === "object" ? TITLES : {}, sla, procs:typeof PROC_DEFS === "object" ? PROC_DEFS : {}, statuses:sts, kb, terms:AGT_TERMS, dataOn, ops }; }
const agkItemUrl = () => "https://graph.microsoft.com/v1.0/me/drive/root:/" + encodeURIComponent(AGT_DIR);
async function agkRun(){ if (AGT.busy) return; if (!S.admin) return toast("تحديث الحزمة للمديرين");
  if (typeof msReady !== "function" || !msReady()) return toast("تطبيق Microsoft غير مهيأ في النظام");
  AGT.busy = true; AGT.err = ""; cpmPaint();
  try { if (!MS.app) await msInit(); await msToken(true, OD.scope);
    const pk = agkBuild(await agkSources(), agtO());
    for (const f of pk.files) await odPut(`${AGT_DIR}/${f.name}`, new TextEncoder().encode(f.text), "text/plain; charset=utf-8");
    let url = ""; try { const tk = await msToken(false, OD.scope), r = await fetch(agkItemUrl(), { headers:{ Authorization:"Bearer " + tk } }); if (r.ok) url = (await r.json()).webUrl || ""; } catch (e) { logErr("agk:folder_url", e); }
    LS.set(agkKey(), { at:new Date().toISOString(), n:pk.files.length, chars:pk.chars, url, dataOn:pk.dataOn, acct:MS.account?.username || "", kb:pk.stats.kbOut });
    cpmLog({ kind:"تحديث حزمة المعرفة", chars:pk.chars, ok:true });
    toast(`رُفعت حزمة المعرفة إلى OneDrive «${AGT_DIR}» (عدد الملفات: ${pk.files.length})${pk.stats.kbSecret + pk.stats.kbPii ? `؛ المستبعد من مركز المعرفة لتصنيفه أو لاحتوائه بيانات محمية: ${pk.stats.kbSecret + pk.stats.kbPii}` : ""}`);
  } catch (e) { AGT.err = (typeof msErr === "function" && msErr(e)?.t) || "تعذّر الرفع: " + String(e?.message || e).slice(0, 140); cpmLog({ kind:"تحديث حزمة المعرفة", ok:false, err:String(e?.status || "x") }); console.warn("agk", e); }
  AGT.busy = false; cpmPaint(); }
async function agkDownload(){ try { const pk = agkBuild(await agkSources(), agtO());
  const txt = pk.files.map(f => `########## ${f.name}\n${f.text}`).join("\n\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type:"text/plain;charset=utf-8" })); a.download = `حزمة-معرفة-وكيل-إنجاز-${typeof TODAY === "string" ? TODAY : ""}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  cpmLog({ kind:"تنزيل حزمة المعرفة", chars:pk.chars }); toast("نُزّلت الحزمة؛ ارفعها في Agent Builder إن تعذّر OneDrive"); } catch (e) { toast("تعذّر تجهيز الحزمة"); console.warn("agk dl", e); } }

/* ---------- الأحداث ---------- */
/* في المسار أ: أسئلة البدء والإجراءات السياقية والإرسال تُجهَّز للوكيل بدل Chat API (طور الالتقاط قبل معالج add254) */
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-cpmsug],[data-cpmact]"); if (!t || agtRoute() !== "agent") return;
  ev.stopImmediatePropagation(); ev.preventDefault(); const d = t.dataset;
  if (d.cpmsug !== undefined) return agtPrepare((CPM_SUG[S.view] || CPM_SUG._)[+d.cpmsug]);
  const a = CPM_ACTS.find(x => x[0] === d.cpmact); if (a) agtPrepare(a[2], a[0]); }, true);
document.addEventListener("submit", ev => { const f = ev.target;
  if (f.matches?.("[data-agtform]")) { ev.preventDefault(); return agtSave($("#agt-url")?.value || ""); }
  if (!f.matches?.("[data-cpmform]") || agtRoute() !== "agent") return;
  ev.preventDefault(); ev.stopImmediatePropagation(); const i = $("#cpm-q"), q = (i?.value || "").trim(); if (!q) { toast("اكتب سؤالك أولًا"); return i?.focus(); } if (i) i.value = ""; agtPrepare(q); }, true);
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-agtgo],[data-agtask],[data-agtedit],[data-agtclr],[data-agkrun],[data-agkurl],[data-agkdl]"); if (!t) return; const d = t.dataset;
  if (d.agtgo !== undefined) return agtGo(+d.agtgo);
  if (d.agtask !== undefined) { CPM.pane = "chat"; if (d.agtask === "bar") { const i = $("#cpm-q"), q = i?.value || ""; if (i) i.value = ""; return agtPrepare(q); } const u = CPM.chat[+d.agtask - 1]; return agtPrepare(u?.text || "", u?.act); }
  if (d.agtedit !== undefined) { AGT.edit = true; return cpmPaint(); }
  if (d.agtclr !== undefined) return agtClear();
  if (d.agkrun !== undefined) return agkRun();
  if (d.agkurl !== undefined) { const pk = LS.get(agkKey(), null); return pk?.url && cpCopy(pk.url).then(ok => toast(ok ? "نُسخ رابط المجلد؛ الصقه في Knowledge داخل Agent Builder" : "تعذّر النسخ")); }
  if (d.agkdl !== undefined) return agkDownload(); });

hookOn("palAll", A0 => { const A = A0;
  A.splice(2, 0, { g:"إجراءات", t:"افتح في وكيل إنجاز", s:"جهّز سؤالك مع سياق الشاشة المصرّح وانسخه للوكيل", ic:"i-spark", run:() => { CPM.tab = "cp"; LS.set("cpm-tab", "cp"); CPM.pane = "chat"; axToggle(true); agtCfg().then(() => agtPrepare("")); }, txt:"وكيل انجاز agent copilot كوبايلت" },
    { g:"إجراءات", t:"إعداد رابط وكيل إنجاز", s:"الصق رابط الوكيل بعد إنشائه، وحزمة المعرفة", ic:"i-spark", run:() => { CPM.tab = "cp"; LS.set("cpm-tab", "cp"); CPM.pane = "status"; AGT.edit = false; axToggle(true); cpmOpen(); }, txt:"وكيل انجاز رابط اعداد agent builder معرفة onedrive" });
  return A; }, "add255:_palAll255");

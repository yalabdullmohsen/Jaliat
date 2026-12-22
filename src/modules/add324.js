/* ================= v324: ذكاء اصطناعي محلي داخل المتصفح لـ«مساعد إنجاز» (قرار المالك 12/12/2026 2:41 ص) =================
   الطلب: «خلّه AI وليس تعطيه بيانات ولا يفهم». الخيار المعتمد من ثلاثة (محلي / Claude عبر الخادم / Copilot مباشرة): ذكاء محلي.
   - نموذج لغوي (Qwen2.5 من Alibaba، ترخيص Apache-2.0) يعمل على معالج الرسوميات في جهاز الموظف عبر WebGPU بمكتبة WebLLM المستضافة محليًا
     (cdn.jsdelivr.net ببصمة SRI، وملفات wasm للنماذج في vendor/web-llm@0.2.89/libs). البيانات والأسئلة لا تغادر الجهاز إطلاقًا؛ الاتصال الخارجي الوحيد تنزيل ملفات أوزان النموذج مرة واحدة
     من huggingface.co (طلبات GET بلا أي بيانات)، ثم تُحفظ في ذاكرة المتصفح.
   - التفعيل اختياري لكل جهاز (تنزيل نحو 1 إلى 2 جيجابايت أول مرة). بلا WebGPU أو قبل التفعيل يعمل المحرك القائم كما هو.
   - أدوار النموذج: (1) يفهم السؤال الذي لم يحسمه المحرك القاعدي فيحوّله إلى خطة استعلام بمخطط JSON مقيّد، والأرقام يحسبها المنفّذ
     القائم من بيانات الصفحة (لا يحسبها النموذج)، (2) يكتب إجابة طبيعية فوق النتيجة المحسوبة، مع حارس يُسقطها إن ذكرت رقمًا غير موجود
     في النتيجة، (3) يصوغ الخطابات والمراسلات محليًا، (4) يحاور في الأسئلة العامة مستعينًا بدليل الإجراءات.
   - الضوابط كما هي: المنع والحقن يُحسمان قبل النموذج، ولا ينفّذ النموذج أي إجراء. */

/*IA4-PURE*/
const IA4_DOMS = { wq:"كتب ومراسلات وثيقة (وارد وصادر)", acts:"الأنشطة والدروس والمحاضرات والدورات", permits:"تصاريح الدروس", tasks:"المهام والالتزامات", reqs:"طلبات المنسقين",
  khatibs:"خطباء الجمعة ومساجدهم", sermons:"سجل الخطب", mosques:"المساجد", comms:"الجاليات", bks:"حجوزات القاعات", staff:"الموظفون", coords:"المنسقون", rewards:"مكافآت الخطباء" };
const IA4_OPS = ["count","list","late","missing","errors","conflict","dist","why","sort","summary","compare"];
const IA4_SCHEMA = { type:"object", properties:{
  kind:{ type:"string", enum:["data","howto","chat","compose"] },
  dom:{ type:"string", enum:[...Object.keys(IA4_DOMS), "none"] },
  ops:{ type:"array", items:{ type:"string", enum:IA4_OPS } },
  by:{ type:"string", enum:["none","comm","mos","person","status","type","month"] },
  dir:{ type:"string", enum:["any","in","out"] },
  period:{ type:"string", enum:["none","today","yesterday","this_week","last_week","this_month","last_month","this_year"] },
  comm:{ type:"string" }, person:{ type:"string" }, follow:{ type:"boolean" } },
  required:["kind","dom","ops","by","dir","period","comm","person","follow"] };
const IA4_PERIOD = { today:"اليوم", yesterday:"امس", this_week:"هذا الاسبوع", last_week:"الاسبوع الماضي", this_month:"هذا الشهر", last_month:"الشهر الماضي", this_year:"هذه السنه" };
/* تعليمات التخطيط: تحويل السؤال إلى خطة استعلام فقط (لا إجابة ولا أرقام) */
function ia4PlanMsgs(q, prev){
  const doms = Object.entries(IA4_DOMS).map(([k, v]) => `${k} = ${v}`).join("\n");
  const sys = `أنت محلل أسئلة في نظام «إنجاز» لقسم الجاليات بوزارة الشؤون الإسلامية في الكويت. حوّل سؤال الموظف (بالفصحى أو اللهجة الكويتية أو الإنجليزية، وقد يحوي أخطاء إملائية) إلى خطة JSON فقط.
الموضوعات (dom):\n${doms}
العمليات (ops): count عدد، list عرض، late المتأخر، missing البيانات الناقصة، errors تدقيق الأخطاء، conflict التعارضات، dist توزيع حسب بُعد، why أسباب التأخير، sort ترتيب حسب الأهمية، summary ملخص، compare مقارنة.
kind: data لأي سؤال عن بيانات النظام، howto لسؤال عن طريقة إجراء أو لائحة، compose لطلب صياغة خطاب أو رسالة أو ترجمة، chat لغير ذلك (تحية، شرح عام).
follow=true إذا كان السؤال يكمل السؤال السابق (منها، فيها، رتبها، ليش، وللهندية...) فاستعمل موضوع السؤال السابق.
by بُعد التوزيع، dir وارد/صادر لكتب وثيقة فقط، period الفترة، comm اسم الجالية إن ذُكر، person اسم الشخص إن ذُكر، وإلا نص فارغ.`;
  const ex = [
    ["جم كتاب عندنا؟", { kind:"data", dom:"wq", ops:["count"], by:"none", dir:"any", period:"none", comm:"", person:"", follow:false }],
    ["وش الدروس اللي فاتت ومحد جددها للجالية الهندية", { kind:"data", dom:"acts", ops:["late"], by:"none", dir:"any", period:"none", comm:"الهندية", person:"", follow:false }],
    ["مين عنده شغل اكثر بالقسم", { kind:"data", dom:"tasks", ops:["dist"], by:"person", dir:"any", period:"none", comm:"", person:"", follow:false }],
    ["طيب ليش؟", { kind:"data", dom:"none", ops:["why"], by:"none", dir:"any", period:"none", comm:"", person:"", follow:true }],
    ["اكتب خطاب شكر لمنسق الجالية الفلبينية", { kind:"compose", dom:"none", ops:[], by:"none", dir:"any", period:"none", comm:"الفلبينية", person:"", follow:false }],
    ["كيف اطلع تصريح درس؟", { kind:"howto", dom:"permits", ops:[], by:"none", dir:"any", period:"none", comm:"", person:"", follow:false }] ];
  const M = [{ role:"system", content:sys }];
  for (const [u, a] of ex) M.push({ role:"user", content:u }, { role:"assistant", content:JSON.stringify(a) });
  M.push({ role:"user", content:(prev ? `(السؤال السابق كان عن: ${prev})\n` : "") + q });
  return M; }
/* تحويل الخطة إلى إطار المنفّذ القائم (ia2Exec)، مع التحقق من كل قيمة */
function ia4ToR(plan, frame, names, today, ia2PeriodFn, ia2NameFn){
  if (!plan || typeof plan !== "object") return null;
  let dom = IA4_DOMS[plan.dom] ? plan.dom : null; const follow = !!plan.follow && frame && frame.dom;
  if (!dom && follow) dom = frame.dom; if (!dom) return null;
  const ops = (Array.isArray(plan.ops) ? plan.ops : []).filter(x => IA4_OPS.includes(x));
  const f = follow ? { ...(frame.f || {}) } : {};
  if (plan.dir === "in" || plan.dir === "out") f.dir = plan.dir;
  if (IA4_PERIOD[plan.period]) { const p = ia2PeriodFn(IA4_PERIOD[plan.period], today); if (p) f.period = p; }
  if (plan.comm) { const c = ia2NameFn(plan.comm, names.comms || []); if (c) f.comm = c; }
  if (plan.person) { const p = ia2NameFn(plan.person, names.people || []); if (p) f.person = p; }
  return { dom, ops, f, by:["comm","mos","person","status","type","month"].includes(plan.by) ? plan.by : null, ids:follow && frame.ids && !f.comm && !f.period ? frame.ids : null, inherit:!!follow, ref:!!follow, toks:[] }; }
/* حارس الأرقام: كل رقم في نص النموذج يجب أن يظهر في الحقائق المعطاة، وإلا يُسقط النص */
function ia4NumsOk(text, facts){ const F = new Set((String(facts).match(/\d+(?:[.,]\d+)?/g) || []).map(x => x.replace(",", ".")));
  const N = (String(text).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).match(/\d+(?:[.,]\d+)?/g) || []).map(x => x.replace(",", "."));
  return N.every(n => F.has(n) || +n <= 2); }
/* حقائق الإجابة المحسوبة بصيغة نصية مختصرة للنموذج */
function ia4Facts(a){ const T = a.table, L = [];
  if (a.title) L.push("العنوان: " + a.title); if (a.big != null && a.big !== "") L.push("الرقم: " + a.big); if (a.scope) L.push("النطاق: " + a.scope);
  for (const l of a.lines || []) if (l) L.push(l); if (a.empty) L.push(a.empty);
  if (a.chart) L.push("التوزيع: " + a.chart.map(c => c.k + " " + c.n).join("، "));
  if (T && T.rows && T.rows.length) { L.push("الجدول (" + arCountSafe(T.rows.length) + "): " + T.cols.map(c => c[1]).join(" | "));
    T.rows.slice(0, 8).forEach(r => L.push("- " + T.cols.map(c => String(r[c[0]] ?? "—")).join(" | "))); }
  if (a.top) a.top.forEach(t => L.push("أولوية: " + t.t + (t.why ? " (" + t.why + ")" : "")));
  return L.join("\n").slice(0, 2500); }
const arCountSafe = n => typeof arCount === "function" ? arCount(n, "صف") : String(n);
/*IA4-PURE-END*/

const IA4 = { st:LS.get("ia4-on", false) ? "idle" : "off", prog:0, txt:"", eng:null, model:"", err:"", q:Promise.resolve() };
const IA4_V = "vendor/web-llm@0.2.89/";
/* المكتبة من jsdelivr (نطاق معتمد) ببصمة SRI ثابتة = بصمة الحزمة الرسمية في npm؛ تُستورد من نسخة محققة في الذاكرة */
const IA4_LIB = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js", IA4_SRI = () => SRI_MAP[IA4_LIB];
async function ia4Lib(){ if (IA4.lib) return IA4.lib; const r = await fetch(IA4_LIB, { integrity:IA4_SRI(), mode:"cors", credentials:"omit" }); if (!r.ok) throw new Error("تعذّر تنزيل مكتبة الذكاء");
  const u = URL.createObjectURL(new Blob([await r.text()], { type:"text/javascript" })); try { IA4.lib = await import(u); } finally { URL.revokeObjectURL(u); } return IA4.lib; }
const IA4_M = {
  s16:{ id:"Qwen2.5-1.5B-Instruct-q4f16_1-MLC", hf:"https://huggingface.co/mlc-ai/Qwen2.5-1.5B-Instruct-q4f16_1-MLC", lib:"Qwen2-1.5B-Instruct-q4f16_1_cs1k-webgpu.wasm", size:"نحو 1 جيجابايت", name:"Qwen2.5 · 1.5B" },
  s32:{ id:"Qwen2.5-1.5B-Instruct-q4f32_1-MLC", hf:"https://huggingface.co/mlc-ai/Qwen2.5-1.5B-Instruct-q4f32_1-MLC", lib:"Qwen2-1.5B-Instruct-q4f32_1_cs1k-webgpu.wasm", size:"نحو 1.3 جيجابايت", name:"Qwen2.5 · 1.5B" },
  b16:{ id:"Qwen2.5-3B-Instruct-q4f16_1-MLC", hf:"https://huggingface.co/mlc-ai/Qwen2.5-3B-Instruct-q4f16_1-MLC", lib:"Qwen2.5-3B-Instruct-q4f16_1_cs1k-webgpu.wasm", size:"نحو 2 جيجابايت", name:"Qwen2.5 · 3B" } };
/* اختيار النموذج بحسب الجهاز: الحاسوب بذاكرة 8 جيجا فأكثر = 3B، والجوال = 1.5B، وبلا دعم f16 = نسخة f32 */
async function ia4Pick(){ if (!navigator.gpu) return null; let ad = null; try { ad = await navigator.gpu.requestAdapter(); } catch (e) { logErr("ia4:gpu", e); } if (!ad) return null;
  const f16 = ad.features && ad.features.has("shader-f16"); if (!f16) return "s32";
  return !iaMobile() && (navigator.deviceMemory || 8) >= 8 ? "b16" : "s16"; }
async function ia4Load(){ if (IA4.eng || IA4.st === "loading") return; IA4.st = "loading"; IA4.prog = 0; IA4.txt = "جارٍ التحقق من دعم الجهاز…"; ia4Paint();
  try { const k = await ia4Pick(); if (!k) { IA4.st = "unsupported"; IA4.err = "هذا المتصفح لا يدعم WebGPU"; return ia4Paint(); }
    const M = IA4_M[k], W = await ia4Lib();
    const appConfig = { model_list:[{ model:M.hf, model_id:M.id, model_lib:new URL(IA4_V + "libs/" + M.lib, location.href).href, overrides:{ context_window_size:4096 } }] };
    IA4.eng = await W.CreateMLCEngine(M.id, { appConfig, initProgressCallback:p => { IA4.prog = Math.round((p.progress || 0) * 100); IA4.txt = /cache|ذاكرة/i.test(p.text || "") ? "يُحمّل من ذاكرة الجهاز…" : "تنزيل النموذج أول مرة… " + IA4.prog + "%"; ia4Paint(true); } });
    IA4.st = "ready"; IA4.model = M.name; LS.set("ia4-on", true); }
  catch (e) { IA4.st = "error"; IA4.err = String(e && e.message || e).slice(0, 200); logErr("ia4:load", e); }
  ia4Paint(); }
/* استدعاء النموذج (واحد في كل مرة) */
function ia4Chat(messages, o){ o = o || {}; const run = async () => {
    const req = { messages, temperature:o.t ?? 0.2, max_tokens:o.max || 320, stream:!!o.onTok };
    if (o.json) req.response_format = { type:"json_object", schema:JSON.stringify(o.json) };
    const r = await IA4.eng.chat.completions.create(req);
    if (!o.onTok) return r.choices[0]?.message?.content || "";
    let s = ""; for await (const ch of r) { if (IA.stop) { try { IA4.eng.interruptGenerate(); } catch (_) { /* انتهى التوليد */ } break; } s += ch.choices[0]?.delta?.content || ""; o.onTok(s); } return s; };
  const p = IA4.q.then(run, run); IA4.q = p.catch(() => {}); return p; }
async function ia4Plan(q){ try { const prev = IA.frame?.title || ""; const raw = await ia4Chat(ia4PlanMsgs(q, prev), { json:IA4_SCHEMA, t:0, max:160 }); return JSON.parse(raw); } catch (e) { logErr("ia4:plan", e); return null; } }

/* الربط بالمحرك: القواعد تحسم المنع والحقن والنوايا الواضحة، والنموذج يفهم ما بقي ويكتب الإجابة */
const _iaAnswer324 = iaAnswer;
iaAnswer = async function(q){ if (IA4.st !== "ready" || ia2Split(q).length > 1) return _iaAnswer324(q);
  const n = iaNorm(q), ctx = iaCtx(), N = ia2Names();
  const dc = ia2Decide(q, { oldFn:x => iaRoute(x, { today:ia2T() }), frame:IA.frame || null, view:ctx.view, names:N, today:ia2T(), hasEnt:typeof iaEnt === "function" && iaHasEnt(iaEnt(q)), wqx:!!IA.wqx, blocked:IA_BLOCKED.test(n) });
  if (dc.kind === "blocked" || dc.kind === "guard") return _iaAnswer324(q);
  if (dc.kind === "old" && dc.intent === "compose") return { route:"ai", intent:"ai:compose", title:"مسودة", ai:{ mode:"compose", q }, lines:[], src:[] };
  const unsure = dc.kind === "fallback" || (dc.kind === "sem" && !dc.r.ops.length && !Object.keys(dc.r.f || {}).length && !dc.r.inherit);
  if (unsure) { const plan = await ia4Plan(q);
    if (plan && plan.kind === "compose") return { route:"ai", intent:"ai:compose", title:"مسودة", ai:{ mode:"compose", q }, lines:[], src:[] };
    if (plan && plan.kind === "data") { const r = ia4ToR(plan, IA.frame, N, ia2T(), ia2Period, ia2Name);
      if (r && IA2_DS[r.dom]) { const A = ia2Exec(r); if (A) { IA.frame = { dom:r.dom, f:r.f, by:r.by, ops:r.ops, ids:A.ids || null, title:A.title }; A.noCp = true; A.scope = (A.scope ? A.scope + " · " : "") + "فهم الذكاء المحلي"; return A; } }
      if (r && IA2_TOOLMAP[r.dom]) return _iaAnswer324(q); }
    if (!plan || plan.kind === "chat" || plan.kind === "howto") return { route:"ai", intent:"ai:" + (plan?.kind || "chat"), title:"", ai:{ mode:plan?.kind === "howto" ? "howto" : "chat", q }, lines:[], src:[] }; }
  const a = await _iaAnswer324(q);
  /* القياس الفعلي على ماك M5 (12/12/2026): صياغة النموذج 3B لإجابات البيانات ضعيفة العربية، فتُعرض النتيجة المحسوبة وحدها */
  if (a && a.route === "kb") a.ai = { mode:"howto", q };
  if (a && a.route === "copilot") return { route:"ai", intent:"ai:compose", title:"مسودة", ai:{ mode:"compose", q }, lines:[], src:[] };
  return a; };

/* تشغيل النموذج على الإجابة بعد رسمها: نص يتدفق داخل البطاقة نفسها */
function ia4Hist(){ return IA.msgs.filter(m => m.role === "u" || (m.role === "a" && m.ans)).slice(-8, -1).map(m => m.role === "u" ? { role:"user", content:m.text }
  : { role:"assistant", content:(m.ans.ai?.text || [m.ans.title, m.ans.big, ...(m.ans.lines || [])].filter(Boolean).join(" ")).slice(0, 500) }); }
const IA4_SYS = "أنت «مساعد إنجاز»، مساعد إداري ذكي لقسم الجاليات في وزارة الشؤون الإسلامية بالكويت. تكتب بعربية مهنية واضحة موجزة، وتفهم اللهجة الكويتية والإنجليزية وتجيب بالعربية. لا تخترع أرقامًا أو أسماء أو سجلات أو قرارات، وإذا لم تكفِ المعلومات فقل ذلك. لا تنفّذ إجراءات رسمية: الاعتماد والإصدار والإرسال بيد الموظف المخوّل.";
async function ia4Run(i){ const m = IA.msgs[i], a = m?.ans, J = a?.ai; if (!J || J.done || J.run) return; J.run = true; J.text = "";
  const el = () => document.querySelector(`[data-iam="${i}"] .ia4-say`);
  const put = s => { J.text = s; const e = el(); if (e) { e.classList.add("on"); e.innerHTML = ia4Fmt(s) + (J.done ? "" : '<i class="ia4-cur" aria-hidden="true"></i>'); } };
  let msgs, facts = "";
  if (J.mode === "narrate") { facts = ia4Facts(a);
    msgs = [{ role:"system", content:IA4_SYS + " مهمتك الآن: صياغة إجابة طبيعية قصيرة على سؤال الموظف من النتيجة المحسوبة أدناه فقط. ابدأ بالنتيجة المباشرة في جملة، ثم أهم ملاحظة، ثم خطوة مقترحة واحدة إن كانت مفيدة. لا تكرر الجدول، ولا تذكر أي رقم غير موجود في النتيجة. من جملتين إلى أربع." },
      { role:"user", content:`سؤال الموظف: ${J.q}\n\nالنتيجة المحسوبة من بيانات إنجاز (موثوقة):\n${facts}` }]; }
  else if (J.mode === "compose") msgs = [{ role:"system", content:IA4_SYS + " مهمتك الآن: صياغة المطلوب (خطاب أو رسالة أو ترجمة) بأسلوب رسمي عربي سليم. لا تضع أرقام صادر أو تواريخ أو أختامًا أو توقيعات مختلقة؛ ضع مكانها [   ]. اكتب النص جاهزًا للنسخ بلا مقدمات." }, ...ia4Hist(), { role:"user", content:J.q }];
  else { let kb = ""; try { const k = await iaKb(J.q); if (k && k.kb) kb = k.kb.map(x => `【${x.title}】 ${x.snip}`).join("\n"); } catch (e) { logErr("ia4:kb", e); }
    const snap = ia2Safe(() => iaSnap().map(x => x.k + ": " + x.n).join("، "), "");
    msgs = [{ role:"system", content:IA4_SYS + (kb ? "\nمقتطفات من دليل إجراءات إنجاز (اعتمد عليها في أسئلة الإجراءات ولا تخالفها):\n" + kb : "") + (snap ? "\nحالة القسم الآن: " + snap : "") + "\nأجب باختصار مفيد. إذا كان السؤال يحتاج أرقامًا من النظام غير المعطاة فاقترح على الموظف صيغة سؤال محددة (مثل: كم عدد الكتب المتأخرة؟)." }, ...ia4Hist(), { role:"user", content:J.q }]; facts = kb + " " + snap; }
  try { const s = await ia4Chat(msgs, { onTok:put, t:J.mode === "compose" ? 0.4 : 0.2, max:J.mode === "compose" ? 600 : 320 });
    J.done = true; J.run = false;
    if (J.mode === "narrate" && !ia4NumsOk(s, facts + " " + J.q)) { J.text = ""; J.dropped = true; }   /* رقم غير مثبت ⇒ تُعرض النتيجة المحسوبة وحدها */
    else J.text = s.trim();
    if (a.route === "ai") a.lines = [J.text]; }
  catch (e) { logErr("ia4:run", e); J.done = true; J.run = false; J.err = true; if (a.route === "ai") a.lines = ["تعذّر توليد الإجابة على هذا الجهاز الآن."]; }
  iaPaint(); }
/* تنسيق نص النموذج: فقرات وقوائم وعريض، بعد الهروب دائمًا */
function ia4Fmt(s){ return esc(String(s || "")).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").split(/\n{2,}/).map(p => /^\s*([-•*]|\d+[.)])\s/m.test(p)
  ? "<ul>" + p.split(/\n/).filter(x => x.trim()).map(x => "<li>" + x.replace(/^\s*([-•*]|\d+[.)])\s*/, "") + "</li>").join("") + "</ul>" : "<p>" + p.replace(/\n/g, "<br>") + "</p>").join(""); }

/* العرض: بطاقة «ذكاء إنجاز» للحوار والصياغة، وفقرة ذكية أعلى إجابات البيانات */
const _iaMsgHTML324 = iaMsgHTML; /* D-02: أغلفة add322 وadd323 وadd324 دُمجت هنا بالترتيب نفسه */
iaMsgHTML = function(m, i){ if (m.role !== "a" || !m.ans) { if (m.role === "u") return `<div class="ia-m ia-u"><p>${esc(m.text)}</p><button type="button" class="ia2-edit" data-ia2edit="${i}" title="تعديل السؤال" aria-label="تعديل السؤال">${IA2_IC.edit}</button></div>`;
    return _iaMsgHTML324(m, i); }
  const a = m.ans, J = a.ai;
  if (a.route === "ai") { const busy = J && !J.done;
    return `<article class="ia-m ia-a ia4-a" data-iam="${i}"><header class="ia-ah"><span class="ia-badge ia4-b">ذكاء إنجاز · على جهازك</span>${a.title ? `<h4>${esc(a.title)}</h4>` : ""}</header>
      <div class="ia4-say on">${J?.text ? ia4Fmt(J.text) : busy ? '<span class="ia-dots" aria-hidden="true"><i></i><i></i><i></i></span>' : ""}${busy && J?.text ? '<i class="ia4-cur" aria-hidden="true"></i>' : ""}</div>
      ${J?.done && J.text ? `<div class="ia-acts"><button type="button" class="btn btn-ghost" data-iacopy="${i}">نسخ</button></div>` : ""}</article>`; }
  let h = _iaMsgHTML324(m, i);
  { const T = a.table; /* add322 */
  /* عدد النتائج بجانب العنوان، وسطر «متابعة على» */
  h = h.replace(/<\/h4><\/header>/, `</h4>${T ? `<span class="ia-cnt">${esc(arCount(T.rows.length, "نتيجة"))}</span>` : ""}${a.follow ? `<span class="ia-fol">متابعة على: ${esc(a.follow)}</span>` : ""}</header>`);
  /* الأرقام والرموز والتواريخ لا تنكسر على سطرين (P-2611-001، 08/12/2026) */
  h = h.replace(/<td>([A-Za-z0-9][A-Za-z0-9\/.+-]{4,})<\/td>/g, '<td class="ia-nw">$1</td>');
  /* تذييل واحد: المصدر ثم أدوات صغيرة (نسخ، CSV، طباعة) بدل صف أزرار كبيرة */
  const tools = a.route === "data" || a.route === "kb" ? `<span class="ia-tools"><button type="button" class="ia-tb" data-iacopy="${i}" title="نسخ الإجابة" aria-label="نسخ الإجابة">${IA_IC.copy}</button>${T ? `<button type="button" class="ia-tb" data-iacsv="${i}" title="تنزيل CSV" aria-label="تنزيل CSV">${IA_IC.dl}</button><button type="button" class="ia-tb" data-iaprint="${i}" title="طباعة" aria-label="طباعة">${IA_IC.pr}</button>` : ""}</span>` : "";
  h = h.replace(/\n\s*<div class="ia-acts"><button type="button" class="btn btn-ghost" data-iacopy=[\s\S]*?<\/div>(?=\n\s*<\/article>)/, "");
  if (tools) h = /<footer class="ia-src">/.test(h) ? h.replace(/(<footer class="ia-src">[\s\S]*?)<\/footer>/, `$1${tools}</footer>`) : h.replace(/<\/article>$/, `<footer class="ia-src">${tools}</footer></article>`);
  const last = IA.msgs.length - 1 === i; if (last) h = h.replace(/<\/article>$/, iaNextHTML(m) + "</article>");
  }
  { /* add323 */
  /* الرقم أولًا، ونطاق البيانات، و«متابعة على» */
  const head = `${a.big != null ? `<div class="ia2-big"><b>${esc(a.big)}</b></div>` : ""}${a.scope ? `<p class="ia2-scope" title="نطاق البيانات"><span>النطاق:</span> ${esc(a.scope)}</p>` : ""}`;
  if (head) h = h.replace(/<\/header>/, "</header>" + head);
  const extra = `${a.chart && a.chart.length > 1 ? ia2Chart(a.chart) : ""}${a.top && a.top.length ? `<ol class="ia2-top">${a.top.map(t => `<li>${t.tok || t.go ? `<button type="button" data-ia2open="${esc(t.tok || "")}" data-ia2go="${esc(t.go || "")}">${esc(t.t)}</button>` : esc(t.t)}<span>${esc(t.why)}</span></li>`).join("")}</ol>` : ""}${a.note ? `<p class="ia2-note">${esc(a.note)}</p>` : ""}`;
  /* العدّ: جدول السجلات مطوي تحت «عرض السجلات» حتى لا يغرق المحادثة */
  if (a.fold && a.table) h = h.replace(/<div class="ia-tw">([\s\S]*?<\/table><\/div>)/, (all, inner) => `<details class="ia2-fold"><summary>عرض السجلات (${esc(a.table.rows.length)})</summary><div class="ia-tw">${inner}</details>`);
  if (extra) h = /<details class="ia2-fold">/.test(h) ? h.replace(/<details class="ia2-fold">/, extra + '<details class="ia2-fold">') : /<div class="ia-tw">/.test(h) ? h.replace(/<div class="ia-tw">/, extra + '<div class="ia-tw">') : h.replace(/(<footer class="ia-src">)/, extra + "$1");
  /* المصادر والتفاصيل الفنية في مساحة صغيرة قابلة للتوسيع؛ الأدوات بجانبها */
  h = h.replace(/<footer class="ia-src"><span>المصدر:<\/span>([\s\S]*?)(<span class="ia-tools">[\s\S]*?<\/span>)?<\/footer>/, (all, srcs, tools) =>
    `<footer class="ia-src"><details class="ia2-srcd"><summary>المصدر${/ia-srv/.test(srcs) ? " · دالة خادم" : ""}</summary><div>${srcs.replace(/<span class="ia-srv">[^<]*<\/span>/, "")}</div></details>${tools ? tools.replace(/(<button type="button" class="ia-tb" data-iacsv)/, `<button type="button" class="ia-tb" data-ia2doc="${i}" title="تنزيل Word" aria-label="تنزيل Word">${IA2_IC.doc}</button><button type="button" class="ia-tb" data-ia2xls="${i}" title="تنزيل Excel" aria-label="تنزيل Excel">${IA2_IC.xls}</button>$1`) : ""}</footer>`);
  /* إجابة قاعدة المعرفة: بلا أسماء ملفات */
  h = h.replace(/<span class="ia-kbf">[^<]*<\/span>/g, "").replace(/>من قاعدة المعرفة</, ">من دليل الإجراءات<");
  /* الاقتراحات التالية: من موضوع الإجابة، وعلى آخر إجابة فقط */
  const nx = IA.msgs.length - 1 === i ? ia2Next(a) : null;
  if (nx) { h = h.replace(/<div class="ia-next">[\s\S]*?<\/div>(?=<\/article>$)/, ""); h = h.replace(/<\/article>$/, `<div class="ia-next"><span>تابع:</span>${nx.map(s => `<button type="button" class="ia-chip ia-chip-s" data-iasug="${esc(s)}">${esc(s)}</button>`).join("")}</div></article>`); }
  }
  { /* add324 */
  if (J && !J.dropped && !J.err) h = h.replace(/<\/header>/, `</header><div class="ia4-say${J.text ? " on" : ""}" aria-live="polite">${J.text ? ia4Fmt(J.text) : ""}${J.done ? "" : '<i class="ia4-cur" aria-hidden="true"></i>'}</div>`);
  }
  return h; };

/* حالة الذكاء: شارة في الرأس، وبطاقة تفعيل في الترحيب، وقسم في الإعدادات */
function ia4Chip(){ const t = $("#ia .ia-ht"); if (!t) return; let c = t.querySelector(".ia4-chip"); if (!c) { t.insertAdjacentHTML("beforeend", `<button type="button" class="ia4-chip" data-ia4set></button>`); c = t.querySelector(".ia4-chip"); }
  const L = { ready:["on", "ذكاء اصطناعي · " + IA4.model], loading:["load", IA4.txt || "يُحمّل الذكاء…"], off:["off", "الذكاء الاصطناعي غير مفعّل"], idle:["load", "يجهّز الذكاء…"], error:["bad", "تعذّر تشغيل الذكاء"], unsupported:["bad", "الجهاز لا يدعم الذكاء المحلي"] }[IA4.st] || ["off", ""];
  c.className = "ia4-chip ia4-" + L[0]; c.textContent = L[1]; }
function ia4Paint(soft){ if (!IA.open) return; ia4Chip(); const card = $("#ia .ia4-card"); if (card) card.outerHTML = ia4Card(); else if (!soft && !IA.msgs.length && !IA.side) iaPaint();
  const set = $("#ia .ia4-set"); if (set) set.outerHTML = ia4SetHTML(); }
function ia4Card(){ if (IA4.st === "ready") return `<div class="ia4-card ia4-ok"><b>الذكاء الاصطناعي يعمل على جهازك</b><span>اسأل بأي صيغة، وسأفهمك وأحسب من بياناتك وأشرح النتيجة. لا يخرج شيء من جهازك.</span></div>`;
  if (IA4.st === "loading" || IA4.st === "idle") return `<div class="ia4-card"><b>${esc(IA4.txt || "يجهّز الذكاء…")}</b><span class="ia4-bar"><i style="inline-size:${IA4.prog || 2}%"></i></span><span>يمكنك السؤال الآن، وتتحسن الإجابات حين يكتمل التحميل.</span></div>`;
  if (IA4.st === "unsupported") return `<div class="ia4-card ia4-warn"><b>هذا الجهاز لا يدعم الذكاء المحلي</b><span>يحتاج متصفحًا يدعم WebGPU (Safari 26 أو Chrome أو Edge حديث). المساعد يعمل بمحركه الحالي.</span></div>`;
  if (IA4.st === "error") return `<div class="ia4-card ia4-warn"><b>تعذّر تشغيل الذكاء</b><span>${esc(IA4.err)}</span><button type="button" class="btn btn-ghost" data-ia4on>إعادة المحاولة</button></div>`;
  const big = !iaMobile(); return `<div class="ia4-card"><b>فعّل الذكاء الاصطناعي</b><span>مساعد يعمل داخل جهازك ويكتب إجابات ومسودات خطابات، وبياناتك لا تغادر جهازك. يُنزَّل مرة واحدة (${big ? "نحو 2 جيجابايت" : "نحو 1 جيجابايت"})، ويُفضَّل على Wi-Fi.</span><button type="button" class="btn btn-primary" data-ia4on>تفعيل على هذا الجهاز</button></div>`; }
function ia4SetHTML(){ return `<div class="ia4-set"><b>الذكاء الاصطناعي المحلي</b><dl class="ia-dl"><dt>الحالة</dt><dd>${esc({ ready:"يعمل · " + IA4.model, loading:IA4.txt, idle:"يجهّز", off:"غير مفعّل", error:IA4.err, unsupported:"الجهاز لا يدعم WebGPU" }[IA4.st] || "")}</dd>
  <dt>الخصوصية</dt><dd>يعمل على جهازك فقط، ولا تُرسل أسئلتك أو بياناتك لأي جهة. يُنزَّل مرة واحدة عند التفعيل.</dd></dl>
  ${IA4.st === "ready" || IA4.st === "loading" ? `<button type="button" class="btn btn-ghost" data-ia4off>إيقاف على هذا الجهاز</button>` : `<button type="button" class="btn btn-primary" data-ia4on>تفعيل على هذا الجهاز</button>`}</div>`; }
const _iaWelcome324 = iaWelcome; iaWelcome = function(c){ return _iaWelcome324(c).replace(/(<div class="ia3-snap")/, ia4Card() + "$1"); };
const _iaSetHTML324 = iaSetHTML; iaSetHTML = function(){ return _iaSetHTML324().replace(/(<div class="ia-panel"><div class="ia-ph"><b>إعدادات متقدمة<\/b><\/div>)/, "$1" + ia4SetHTML()); };
document.addEventListener("click", ev => { const t = ev.target.closest("[data-ia4on],[data-ia4off],[data-ia4set]"); if (!t) return;
  if (t.dataset.ia4on !== undefined) { LS.set("ia4-on", true); return ia4Load(); }
  if (t.dataset.ia4off !== undefined) { LS.set("ia4-on", false); try { IA4.eng?.unload?.(); } catch (e) { logErr("ia4:off", e); } IA4.eng = null; IA4.st = "off"; return iaPaint(); }
  if (t.dataset.ia4set !== undefined) { IA.side = "set"; return iaPaint(); } }, true);
/* المفعّل سابقًا على الجهاز يُحمَّل تلقائيًا من ذاكرة المتصفح عند فتح المساعد أول مرة */
const _iaToggle324 = iaToggle; iaToggle = function(on){ const r = _iaToggle324.apply(this, arguments); if (IA.open && IA4.st === "idle") ia4Load(); return r; };

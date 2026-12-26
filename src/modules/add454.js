/* ================= v713 (أمر يوسف 25/12/2026): المساعد يعرف أين وصلت المعاملة =================
   «وين وصلت؟»، «ليش متأخرة؟»، «من المسؤول؟»، «وش الناقص؟» عن السجل المفتوح، أو عن رقم موافقة أو كتاب أو طلب يُكتب في السؤال، أو عن المعاملة نفسها في سؤال لاحق.
   الجواب من tx_flow وحدها بصلاحيات الموظف، ومعه مصدره وزر فتحه. إن لم يُعرف أي معاملة يسأل عن رقمها ولا يخمّن. */
/*IAF-PURE*/
const IAF_Q = /(وين|اين|فين) (وصل|صار|واقف|المعامل|الطلب|الكتاب)|(ليش|لماذا|ليه|سبب|شنو سبب|وش سبب).{0,14}(متاخر|تاخر|تاخير|واقف|معلق)|(من|منو|مين) (المسوول|مسوول|المسول|عليه|عليها|عنده|ماسك)|(وش|شنو|ايش|ما|ماذا) (الناقص|ناقصه|ناقصها|ينقص|ينقصه|ينقصها|باقي|بقي|المتبقي)|(الخطوه|المرحله) (التاليه|الجايه|الحاليه|القادمه)|(وش|شنو|ايش) (بعدها|بعده|بعدين|اسوي بعد)|(حاله|وضع|مسار) (المعامل|الطلب|الكتاب|الموافق|هذا|هذي|هذه)/;
/* رقم مذكور: تصريح «JL-2611-012»، أو موافقة أو كتاب «2611-7001»، أو طلب «ط-41» / «طلب 41» */
function iafNo(q){ const s = String(q || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)), jl = s.match(/JL-\d{4,8}-\d{3,4}/i); if (jl) return { t:"pno", v:jl[0].toUpperCase() }; const d = s.match(/(?:^|\D)(\d{2,5}-\d{2,6})(?!\d)/), r = s.match(/(?:ط\s*-\s*|طلب(?:\s+رقم)?\s+)(\d{1,5})(?![\d-])/);
  return d ? { t:"no", v:d[1] } : r ? { t:"req", v:r[1] } : null; }
/* ما المقصود: رقم ← السجل المفتوح ← آخر معاملة في المحادثة ← سؤال توضيحي. ولا يتدخل في الأسئلة العامة عن القائمة كلها */
function iafPick(n, no, ent, last){ if (!IAF_Q.test(n)) return no && /(معامل|حال|وضع|مسار|وصل|تاخر|متاخر)/.test(n) ? no : null;
  if (no) return no; if (/(كل|جميع|كم|المعاملات|الطلبات|الكتب|البيانات|كشف|مكاف|تعارض)/.test(n)) return null;
  if (ent) return ent; if (last) return { t:"ref", v:last }; return /المعامل|الطلب|الكتاب/.test(n) ? { t:"ask" } : null; }
function iafLines(f, who, fmtD, days){ const flowBy = k => f.steps.filter(s => s.st === k).map(s => [s.l, s.n].filter(Boolean).join(" ")), L = [];
  const now = flowBy("now"), done = flowBy("done"), wait = flowBy("wait");
  L.push(!f.open && !now.length ? `مكتملة: ${done.join("، ")}` : now.length ? `وصلت إلى: ${now[0]}` : `حالتها: ${f.status}`);
  if (now.length && done.length) L.push(`تمّ: ${done.join("، ")}`);
  if (f.next) L.push(`المطلوب الآن: ${f.next}${f.why ? " (" + f.why + ")" : ""}`); else if (f.why) L.push(f.why);
  if (wait.length) L.push(`بعد ذلك: ${wait.join("، ")}`);
  if (f.open) L.push(who ? `المسؤول: ${who}` : "لا مسؤول محدَّد لها: أسندها لموظف");
  if (f.open && f.due) L.push(f.late > 0 ? `متأخرة ${days(f.late)} عن مهلتها ${fmtD(f.due)}` : `المهلة ${fmtD(f.due)}`);
  return L; }
/*IAF-PURE-END*/
/* السؤال يسمّي جالية أو مسجدًا غير ما في المعاملة المفترضة (المفتوحة أو الأخيرة): لا يُجاب عن غيرها، بل يُسأل عن رقمها */
const iafOther = (n, f, names) => { const hay = iaNorm(JSON.stringify(f)); return names.map(iaNorm).find(x => x.length > 3 && (" " + n + " ").includes(" " + x + " ") && !hay.includes(x)) || ""; };
const iafNames = () => [...(S.comms || []).map(c => commBase(c.name || "")), ...(S.mosques || []).map(m => m.name || "")];
const IAF_ENT = { act:"act", permitv:"permit", req:"request", wq:"wq", wqview:"wq", bk:"booking" };
function iafOpenRec(){ const F = S.form; if (!F || $("#drawer").hidden) return S.view === "txc" && TX.sel ? { t:"ref", v:TX.sel } : null;
  if (IAF_ENT[F.kind] && F.id) return { t:IAF_ENT[F.kind], v:F.id }; return F.kind === "list" && F.conf?.ref === "docs" && F.key ? { t:"doc", v:S.docs[F.i]?.no } : null; }
async function iaFlow(q){ const n = iaNorm(q), p = iafPick(n, iafNo(q), iafOpenRec(), IA.flowRef); if (!p) return null;
  const iafSay = (title, lines, src) => ({ route:"data", intent:"flow", title, lines, src:src || [], noCp:true });
  if (p.t === "ask") return iafSay("أي معاملة تقصد؟", ["اكتب رقم الموافقة أو الكتاب (مثل 2611-7001) أو رقم الطلب (ط-41)، أو افتح السجل ثم اسأل."]);
  let t = p.t, v = p.v;
  if (t === "req") { const r = (S.reqs || []).find(x => String(x.no) === v); if (!r) return iafSay("لم أجد الطلب", [`لا طلب برقم ط-${v} في قسمك.`]); t = "request"; v = r.id; }
  if (t === "no") { if (docBy[v]) t = "doc"; else { const { data, error } = await sb.from("watheqa_docs").select("id").eq("no", v).limit(1); if (error) { logErr("ia:flow", error); return iafSay("تعذّر قراءة المعاملة الآن", ["أعد المحاولة بعد قليل."]); } if (!data?.length) return iafSay("لم أجد المعاملة", [`لا موافقة ولا كتاب برقم ${v} في قسمك.`]); t = "wq"; v = data[0].id; } }
  if (t === "pno") { const x = (S.permits || []).find(q => q.no === v); if (!x) return iafSay("لم أجد التصريح", [`لا تصريح برقم ${v} في قسمك.`]); t = "permit"; v = x.id; }
  if (t === "ref") { const k = v.split(":")[0], id = v.slice(k.length + 1); t = { ap:"doc", rq:"request", wq:"wq" }[k]; v = id; if (!t) return null; }
  const { data:f, error } = await sb.rpc("tx_flow", { p_t:t, p_id:String(v) });
  if (error) { logErr("ia:flow", error); return iafSay("تعذّر قراءة المعاملة الآن", ["أعد المحاولة بعد قليل."]); }
  if (!f && t === "act" && S.byId.get(v)) { const a = ia2ActAns(q, S.byId.get(v)); a.lines.push("بلا رقم موافقة مسجّل، فلا يُعرف مساره."); return a; }
  if (!f) return iafSay("لا معاملة لهذا السجل بعد", ["السجل غير مربوط بطلب أو كتاب أو موافقة."]);
  const ctx = S.form?.kind === "act" ? S.byId.get(S.form.id) : null;
  if (!iafNo(q) && iafOther(n, { f, comm:ctx?.comm, mos:ctx?.mosName, req:t === "request" ? (S.reqs || []).find(x => x.id === v)?.data : null, doc:t === "doc" ? docBy[v] : null, acts:S.E.filter(e => e.doc && e.doc === f.no).map(e => [e.comm, e.mosName]) }, iafNames())) return iafSay("أي معاملة تقصد؟", ["سؤالك عن معاملة غير المفتوحة أمامك. اكتب رقم الموافقة أو الكتاب أو رقم الطلب (ط-41)، أو افتح السجل ثم اسأل."]);
  IA.flowRef = f.ref; return iafSay(`${f.kind} ${f.no || ""}`.trim(), iafLines(f, f.owner ? whoName(f.owner) : "", fmt, k => arCount(k, "يوم", { acc:1 })), [iaSrc("مركز المعاملات: المسار والخط الزمني", "txc", "tx:" + f.ref)]); }

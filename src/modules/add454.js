/* ================= v712 (أمر يوسف 25/12/2026): المساعد يعرف أين وصلت المعاملة =================
   «وين وصلت؟»، «ليش متأخرة؟»، «من المسؤول؟»، «وش الناقص؟» عن السجل المفتوح، أو عن رقم موافقة أو كتاب أو طلب يُكتب في السؤال، أو عن المعاملة نفسها في سؤال لاحق.
   الجواب من tx_flow وحدها بصلاحيات الموظف، ومعه مصدره وزر فتحه. إن لم يُعرف أي معاملة يسأل عن رقمها ولا يخمّن. */
/*IAF-PURE*/
const IAF_Q = /(وين|اين|فين) (وصل|صار|واقف|المعامل|الطلب|الكتاب)|(ليش|لماذا|ليه|سبب|شنو سبب|وش سبب).{0,14}(متاخر|تاخر|تاخير|واقف|معلق)|(من|منو|مين) (المسوول|مسوول|المسول|عليه|عليها|عنده|ماسك)|(وش|شنو|ايش|ما|ماذا) (الناقص|ناقصه|ناقصها|ينقص|ينقصه|ينقصها|باقي|بقي|المتبقي)|(الخطوه|المرحله) (التاليه|الجايه|الحاليه|القادمه)|(وش|شنو|ايش) (بعدها|بعده|بعدين|اسوي بعد)|(حاله|وضع|مسار) (المعامل|الطلب|الكتاب|الموافق|هذا|هذي|هذه)/;
/* رقم مذكور: موافقة أو كتاب «2611-7001»، أو طلب «ط-41» / «طلب 41» */
function iafNo(q){ const s = String(q || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)), d = s.match(/(?:^|\D)(\d{2,5}-\d{2,6})(?!\d)/), r = s.match(/(?:ط\s*-\s*|طلب(?:\s+رقم)?\s+)(\d{1,5})(?![\d-])/);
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
const IAF_ENT = { act:"act", permitv:"permit", req:"request", wq:"wq", wqview:"wq", bk:"booking" };
function iafOpenRec(){ const F = S.form; if (!F || $("#drawer").hidden) return S.view === "txc" && TX.sel ? { t:"ref", v:TX.sel } : null;
  if (IAF_ENT[F.kind] && F.id) return { t:IAF_ENT[F.kind], v:F.id }; return F.kind === "list" && F.conf?.ref === "docs" && F.key ? { t:"doc", v:S.docs[F.i]?.no } : null; }
async function iaFlow(q){ const n = iaNorm(q), p = iafPick(n, iafNo(q), iafOpenRec(), IA.flowRef); if (!p) return null;
  const iafSay = (title, lines, src) => ({ route:"data", intent:"flow", title, lines, src:src || [], noCp:true });
  if (p.t === "ask") return iafSay("أي معاملة تقصد؟", ["اكتب رقم الموافقة أو الكتاب (مثل 2611-7001) أو رقم الطلب (ط-41)، أو افتح السجل ثم اسأل."]);
  let t = p.t, v = p.v;
  if (t === "req") { const r = (S.reqs || []).find(x => String(x.no) === v); if (!r) return iafSay("لم أجد الطلب", [`لا طلب برقم ط-${v} في قسمك.`]); t = "request"; v = r.id; }
  if (t === "no") { if (docBy[v]) t = "doc"; else { const { data } = await sb.from("watheqa_docs").select("id").eq("no", v).limit(1); if (!data?.length) return iafSay("لم أجد المعاملة", [`لا موافقة ولا كتاب برقم ${v} في قسمك.`]); t = "wq"; v = data[0].id; } }
  if (t === "ref") { const k = v.split(":")[0], id = v.slice(k.length + 1); t = { ap:"doc", rq:"request", wq:"wq" }[k]; v = id; if (!t) return null; }
  const { data:f, error } = await sb.rpc("tx_flow", { p_t:t, p_id:String(v) });
  if (error) { logErr("ia:flow", error); return iafSay("تعذّر قراءة المعاملة الآن", ["أعد المحاولة بعد قليل."]); }
  if (!f) return iafSay("لا معاملة لهذا السجل بعد", [t === "act" ? "النشاط بلا رقم موافقة مسجّل، فلا يُعرف مساره." : "السجل غير مربوط بطلب أو كتاب أو موافقة."]);
  IA.flowRef = f.ref; return iafSay(`${f.kind} ${f.no || ""}`.trim(), iafLines(f, f.owner ? whoName(f.owner) : "", fmt, k => arCount(k, "يوم", { acc:1 })), [iaSrc("مركز المعاملات: المسار والخط الزمني", "txc", "tx:" + f.ref)]); }

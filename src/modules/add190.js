/* ================= v190 (JL-AI-ASK): «اسأل المساعد» — محادثة حرة تفهم بيانات المنصة وتستقبل أي سؤال ================= */
/* تحل محل خانة «اسأل عن البيانات» (qaBox/qaAsk في add124) في الإحصائيات وصفحة «المساعد الذكي».
   الواجهة تبني لقطة مختصرة مما يراه الموظف أصلًا بصلاحياته (S.*) بلا أرقام مدنية ولا آيبان ولا هواتف،
   ودالة ai (المهمة ask) تحجب أي بيانات حساسة متبقية قبل الإرسال، والحد اليومي هناك. الجواب نص يقرؤه الموظف ولا يغيّر شيئًا. */
S.askLog = S.askLog || [];
const ASK_SKIP = /^(civil|iban|bank|bak|bid|bph|pph|phone|ph|pin|pass|password|token|secret|key|files|file|att|actions|body|log|messages|translations|proof|audio|path|url|media|poster|sig|signature)$/i;
const askVal = v => { if (v == null || v === "") return ""; if (Array.isArray(v)) return v.filter(x => x != null && typeof x !== "object").map(String).join("،").slice(0, 160);
  if (typeof v === "object") return ""; const s = String(v).replace(/\s+/g, " ").trim(); return s.length > 160 ? s.slice(0, 160) + "…" : s; };
/* صف مختصر: المفاتيح البسيطة + محتوى data البسيط، بلا الحساسة */
function askRow(o, pick){ if (!o || typeof o !== "object") return ""; const out = [];
  const add = (k, v) => { if (ASK_SKIP.test(k)) return; const s = askVal(v); if (s) out.push(`${k}=${s}`); };
  if (pick) { for (const k of pick) add(k, o[k]); }
  else { for (const [k, v] of Object.entries(o)) if (k !== "data") add(k, v); }
  if (!pick && o.data && typeof o.data === "object") for (const [k, v] of Object.entries(o.data)) add(k, v);
  return out.join(" | "); }
function askSection(title, list, pick, cap = 1500){ const L = (Array.isArray(list) ? list : list instanceof Map ? [...list.values()] : []).filter(Boolean);
  if (!L.length) return ""; const rows = L.slice(0, cap).map(x => askRow(x, pick)).filter(Boolean);
  return `## ${title} (${L.length}${L.length > cap ? "، المعروض " + cap : ""})\n${rows.join("\n")}\n`; }
const ASK_DAYS = ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
function askSnapshot(){ const parts = [];
  try { const E = (S.E || []).map(e => ({ n:e.n, type:e.type, comm:e.comm, mosque:e.mosName || (S.mosques || []).find(m => m.id === e.mosque)?.name || e.mosque, gov:e.gov, area:e.area, lect:Array.isArray(e.lect) ? e.lect.join("، ") : (e.lect || (e.names || []).join("، ")), lang:e.lang,
      time:e.time, days:(e.days || []).map(d => ASK_DAYS[d]).join("،"), aud:e.aud || "رجال", start:e.start, end:e.end, status:e.st, doc:e.doc, title:e.title || e.topic,
      conflict:(e.cf || []).length ? (e.cf || []).map(c => (c.k === "lect" ? "نفس المحاضر مع " : "نفس المسجد مع ") + (c.o?.n ?? "")).join("، ") : "" }));
    parts.push(askSection("الأنشطة", E, ["n","type","comm","mosque","gov","area","lect","lang","time","days","aud","start","end","status","doc","title","conflict"], 2500)); } catch (e) { logErr("add190:24", e); }
  const safe = (t, f) => { try { const s = f(); if (s) parts.push(s); } catch (e) { console.warn("ask", t, e); } };
  safe("comms", () => askSection("الجاليات", S.comms));
  safe("coords", () => askSection("المنسقون", S.coords, ["comm","name","role","lang","gov"]));
  safe("mosques", () => askSection("المساجد", S.mosques, ["id","name","area","gov","kind","imam"]));
  safe("khatibs", () => askSection("خطباء الجمعة", S.khatibs, ["name","mosque","comm","area","gov","lang","status","approval"]));
  safe("docs", () => askSection("الموافقات (الوثائق)", S.docs, ["no","comm","coord","start","end","date","lect","mosque","note"]));
  safe("permits", () => askSection("التصاريح", (S.permits || []).map(p => ({ code:p.code || p.no || p.id, comm:p.comm, sheikh:p.data?.sheikh || p.lect, mosque:p.data?.mosque || p.mosque,
      days:p.data?.days || p.days, time:p.data?.time || p.time, issued_at:(p.issued_at || "").slice(0, 10), status:p.revoked ? "ملغى" : "ساري" })), null, 1500));
  safe("reqs", () => askSection("الطلبات الواردة", S.reqs, ["id","kind","comm","coord","status","created_at","title","subject","note"]));
  safe("tasks", () => askSection("المهام", (S.tasks || []).map(t => ({ title:t.title, status:t.status, due:t.due, prio:t.prio,
      assignee:(S.profiles || []).find(p => p.id === t.assignee)?.name || "", by:(S.profiles || []).find(p => p.id === t.assigner)?.name || "" }))));
  safe("wq", () => askSection("كتب وثيقة", (S.wq || []).slice(0, 600), ["no","subj","dir","doc_date","kind","status","approval","sender","to_whom","signer"]));
  safe("users", () => askSection("المستخدمون", S.profiles, ["name","title","role","active"]));
  return parts.filter(Boolean).join("\n"); }
function askGuide(){ try { return [...document.querySelectorAll("#nav button[data-nav]")].map(b => `- ${b.textContent.trim()} (${b.dataset.nav})`).filter((x, i, a) => a.indexOf(x) === i).join("\n"); } catch (e) { return ""; } }
const askBubble = m => `<div class="ask-m ask-${m.r}">${m.r === "a" ? `<span class="ask-who">${ei("spark")}المساعد</span>` : ""}<div class="ask-t">${esc(m.t)}</div></div>`;
qaBox = function(){ const L = S.askLog;
  return `<div class="panel ai-card ask-card"><div class="panel-b"><div class="ai-h"><b>${ei("spark")}اسأل المساعد</b>${L.length ? `<button type="button" class="btn btn-ghost" data-askclear>محادثة جديدة</button>` : ""}</div>
  <div class="ask-log" id="ask-log">${L.length ? L.map(askBubble).join("") : `<div class="s ask-hint">اسأل عن أي شيء: البيانات (كم نشاطًا للجالية الفلبينية في حولي؟ من خطيب مسجد كذا؟ أي موافقات تنتهي هذا الشهر؟)، أو طريقة استعمال النظام، أو اطلب صياغة رسالة أو ترجمة.</div>`}</div>
  <div class="ai-qa ask-in"><textarea class="f" id="ai-q" rows="1" placeholder="اكتب سؤالك…"></textarea><button type="button" class="btn btn-primary ai-btn" data-aiqa>اسأل</button></div>
  <div class="ai-host" id="ai-qa-out"></div><span class="ai-note">الجواب من بيانات المنصة التي تراها بصلاحياتك، راجعه قبل الاعتماد.</span></div></div>`; };
function askPaint(){ const box = $("#ask-log"); if (!box) return; box.innerHTML = S.askLog.map(askBubble).join("") + (S.askBusy ? `<div class="ask-m ask-a ask-wait"><span class="ask-who">${ei("spark")}المساعد</span><div class="ask-t">يفكّر…</div></div>` : "");
  box.scrollTop = box.scrollHeight; const hd = document.querySelector(".ask-card .ai-h"); if (hd && S.askLog.length && !hd.querySelector("[data-askclear]")) hd.insertAdjacentHTML("beforeend", `<button type="button" class="btn btn-ghost" data-askclear>محادثة جديدة</button>`); }
qaAsk = async function(btn){ const inp = $("#ai-q"), q = (inp?.value || "").trim(); if (!q) { inp?.focus(); return toast("اكتب سؤالك أولًا"); } if (S.askBusy) return;   /* v252: لا زر صامت عند خانة فارغة */
  const history = S.askLog.slice(-10); S.askLog.push({ r:"u", t:q }); inp.value = ""; S.askBusy = true; aiBusy(btn, true); askPaint();
  let r; try { r = await aiCall("ask", { q, history, view:TITLES[S.view] || S.view, guide:askGuide(), data:askSnapshot(),
      me:{ name:S.me?.name || "", title:S.me?.title || "", role:typeof roleName === "function" ? roleName() : "", today:TODAY, weekday:ASK_DAYS[new Date(TODAY + "T12:00:00").getDay()] } }); }
  catch (e) { r = { ok:false, msg:AI_QUIET }; }
  S.askBusy = false; aiBusy($("[data-aiqa]"), false);
  const t = r?.ok ? (typeof r.out === "string" ? r.out : r.out?.text || JSON.stringify(r.out)) : (r?.msg || AI_QUIET);
  S.askLog.push({ r:"a", t:String(t).replace(/\*\*/g, "").trim() }); if (S.askLog.length > 40) S.askLog = S.askLog.slice(-40); askPaint(); $("#ai-q")?.focus(); };
document.addEventListener("click", ev => { if (!ev.target.closest("[data-askclear]")) return; S.askLog = []; askPaint(); ev.target.closest("[data-askclear]").remove();
  const box = $("#ask-log"); if (box) box.innerHTML = `<div class="s ask-hint">محادثة جديدة. اسأل عن أي شيء.</div>`; });
/* Enter يرسل، وShift+Enter سطر جديد (add124 يلتقط Enter أيضًا؛ هنا نوقفه للسطر الجديد فقط) */
document.addEventListener("keydown", ev => { if (ev.target?.id !== "ai-q" || ev.key !== "Enter" || !ev.shiftKey) return; ev.stopImmediatePropagation(); }, true);
document.addEventListener("input", ev => { if (ev.target?.id !== "ai-q") return; const el = ev.target; el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 160) + "px"; });

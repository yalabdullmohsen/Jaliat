/* ================= v749 (طلب يوسف 27/12/2026): «قاعدة بيانات إنجاز»: الأشخاص =================
   سجل واحد لكل شخص يجمع ما تفرّق عنه: كشف الخطباء، قائمة المنسقين، حساب البوابة، الآيبان، والأنشطة التي يحاضر فيها.
   - يُجمع السجلان لشخص واحد بالرقم المدني، أو بالهاتف مع تقارب الاسم، أو بالاسم نفسه ما لم يختلف الرقم المدني. لا يُحفظ الجمع: يُحسب من الأصل كل مرة.
   - التعديل من نماذج النظام نفسها بصلاحياتها، فيسري في كل مكان: الخطيب وآيبانه (benForm)، والمنسق (listForm)، والآيبان (ibForm).
   - الآيبان والرقم المدني كما يصلان من الخادم للموظف (الآيبان مقنّع لغير المخوّل، add215). */
const PE_R = [["kh", "خطباء"], ["co", "منسقون"], ["lect", "محاضرون"], ["acc", "حسابات البوابة"], ["noib", "بلا آيبان"]];
const pe8 = v => { const d = p3Digits(v); return d.length >= 8 ? d.slice(-8) : ""; }, peCid = v => { const d = p3Digits(v); return /^\d{12}$/.test(d) ? d : ""; };
const peTok = n => norm(n).replace(/(^|\s)(عبد|ابو) /g, "$1$2").split(/\s+/).map(nkey).filter(Boolean);
/* الاسمان لشخص واحد متى اتحد هاتفهما: أول كلمتين واحدة، أو الأقصر كله داخل الأطول (زيادة اسم أو نقصه). والاسم المفرد لا يكفي */
const peKin = (a, b) => { const [x, y] = [peTok(a), peTok(b)].sort((m, n) => m.length - n.length); return x.length > 1 && x[0] === y[0] && (x[1] === y[1] || x.every(t => y.includes(t))); };
const peNone = n => !String(n || "").trim() || /^لا يوجد$/.test(String(n).trim());
function peParts(){ const P = [], put = (src, name, o) => { if (!peNone(name)) P.push({ src, name:String(name).trim(), cid:"", ph:"", ...o }); };
  if (jlFri()) { for (const [id, k] of S.khatibs) { put("kh", k.pri, { cid:peCid(k.pid), ph:k.pph, id, who:"pri", k, cm:k.comm }); put("kh", k.bak, { cid:peCid(k.bid), ph:k.bph, id, who:"bak", k, cm:k.comm }); } if (RH.loaded) for (const [cid, b] of RH.kb) put("bank", b.name || "—", { cid:peCid(cid), b, bk:cid }); }
  S.coords.forEach((c, i) => put("co", c.name, { ph:c.phone, c, i, cm:c.comm })); for (const a of S.pacc || []) put("acc", a.name, { ph:a.phone, a, cm:a.comm, l4:/^\D*\d{4,12}$/.test(a.civil || "") && a.role !== "مسجّل" ? a.civil.slice(-4) : "" });
  const L = new Map(); for (const e of S.E) for (const n of String(e.lect || "").split(/\s+\/\s+|\s*[،؛]\s*/)) if (n.trim()) { const x = L.get(nkey(n)) || { n:n.trim(), E:[] }; x.E.push(e); L.set(nkey(n), x); } for (const x of L.values()) put("lect", x.n, { E:x.E });
  return P; }
function peGroups(){ const P = peParts(), up = P.map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, cids = P.map(p => p.cid), l4 = P.map(p => p.cid.slice(-4) || p.l4 || "");
  const peJoin = (i, j) => { i = root(i); j = root(j); if (i === j || (cids[i] && cids[j] && cids[i] !== cids[j]) || (l4[i] && l4[j] && l4[i] !== l4[j])) return; up[j] = i; cids[i] ||= cids[j]; l4[i] ||= l4[j]; };
  const peBy = f => { const M = new Map(); P.forEach((p, i) => { const k = f(p); if (k) (M.get(k) || M.set(k, []).get(k)).push(i); }); return M.values(); };
  for (const L of peBy(p => p.cid)) L.forEach(i => peJoin(L[0], i));
  for (const L of peBy(p => pe8(p.ph))) L.forEach((i, n) => L.slice(0, n).forEach(j => { if (peKin(P[i].name, P[j].name)) peJoin(j, i); }));
  /* الاسم نفسه: يُجمع ما لم يحمله شخصان برقمين مدنيين، أو اختلف الهاتف والجالية معًا. وسجل الآيبان لا يُربط إلا برقمه المدني */
  const commsOf = p => p.src === "lect" ? p.E.map(e => e.comm) : [p.cm], apart = (a, b) => pe8(a.ph) && pe8(b.ph) && pe8(a.ph) !== pe8(b.ph) && a.cm !== b.cm;
  for (const L of peBy(p => p.src === "bank" ? "" : nkey(p.name))) if (new Set(L.map(i => l4[root(i)]).filter(Boolean)).size < 2 && !L.some(i => L.some(j => apart(P[i], P[j])))) L.forEach(i => peJoin(L[0], i));
  /* محاضر كُتب اسمه ناقصًا أو زائدًا: يُضم إلى الشخص الوحيد في جاليته الذي يبدأ اسمه بالكلمات نفسها، وإن وُجد اثنان بقي وحده */
  const T = P.map(p => peTok(p.name)), known = P.map((p, i) => i).filter(i => ["kh", "co", "acc"].includes(P[i].src));
  P.forEach((p, i) => { if (p.src !== "lect" || known.some(j => root(j) === root(i)) || T[i].length < 2) return; const mine = new Set(commsOf(p)), hit = new Set(known.filter(j => { const n = Math.min(T[i].length, T[j].length); return n > 1 && T[i].slice(0, n).join() === T[j].slice(0, n).join() && mine.has(commsOf(P[j])[0]); }).map(root)); if (hit.size === 1) peJoin([...hit][0], i); });
  const G = new Map(); P.forEach((p, i) => { const r = root(i); (G.get(r) || G.set(r, []).get(r)).push(p); }); return [...G.values()]; }
/* سجلات الأشخاص بصيغة صفوف قاعدة البيانات (add459)، ومعها D: كل بيان وزر تعديله */
function peRows(mosL, commL){ return peGroups().map(G => { const of = s => G.filter(p => p.src === s), kh = of("kh"), co = of("co"), acc = of("acc"), lect = of("lect"), bank = of("bank")[0], cid = G.find(p => p.cid)?.cid || "", main = kh[0] || acc[0] || co[0] || lect[0] || bank;
  const names = [...new Map(G.map(p => [nkey(p.name), p.name])).values()], ph = [...new Map(G.filter(p => pe8(p.ph)).map(p => [pe8(p.ph), String(p.ph).trim()])).values()], comms = [...new Set([...kh.map(p => p.k.comm), ...co.map(p => p.c.comm), ...acc.map(p => p.a.comm), ...lect.flatMap(p => p.E.map(e => e.comm))].filter(Boolean))];
  const D = [], peD = (l, v, ed, t) => { if (v) D.push({ l, v, ed, t }); };
  peD("أسماؤه الأخرى", names.filter(n => n !== main.name).join("، ")); peD("الرقم المدني", cid || acc.find(p => p.a.civil)?.a.civil, "", "num"); peD("الهاتف", ph.join("، "), "", "num"); peD("البريد", co.find(p => p.c.email)?.c.email, "", "num");
  for (const p of co) peD(p.c.role || "منسق", (p.c.comm || "بلا جالية") + (p.c.status && p.c.status !== "نشط" ? `، ${p.c.status}` : ""), canCC() ? dbOpen("co:" + p.i) : "");
  for (const p of kh) peD(p.who === "pri" ? "خطيب أساسي" : "خطيب احتياط", [`مسجد ${p.k.mosque || "—"}`, p.k.area, p.k.comm].filter(Boolean).join("، "), S.canWrite ? `data-khben="${esc(p.id)}"` : dbOpen("kh:" + p.id));
  if (lect.length) { const E = lect.flatMap(p => p.E); peD("محاضر", `${arCount(E.length, "نشاط")}، ${[...new Set(E.map(e => e.mosName).filter(Boolean))].slice(0, 3).join("، ")}`, `data-lect="${esc(lect[0].name)}"`, "see"); }
  if (jlFri() && RH.loaded && (kh.length || bank)) { const b = bank?.b, ed = canIban() && cid ? `data-ibed="${esc(cid)}"` : ""; peD("الآيبان", b?.iban || (RH.complete === false ? "تعذّرت قراءة السجل، حدّث الصفحة" : "غير مسجل"), RH.complete === false ? "" : ed, b?.iban ? "num" : "miss"); peD("البنك", b?.bank); peD("ملاحظة الآيبان", b?.issue); }
  for (const p of acc) peD("حساب البوابة", [p.a.role === "نائب" ? "نائب منسق" : p.a.role === "شيخ" ? "خطيب أو محاضر" : p.a.role === "مسجّل" ? "تسجيل فقط" : "منسق", p.a.comm, p.a.ready ? (p.a.last ? "آخر دخول " + fmt(kwIso(p.a.last)) : "مفعّل") : "بانتظار التفعيل"].join("، "), `data-peacc="${esc(p.name)}"`, "see");
  const R = new Set([kh.length && "kh", co.length && "co", lect.length && "lect", acc.length && "acc", kh.length && RH.loaded && RH.complete !== false && !bank?.b.iban && "noib"].filter(Boolean));
  const roles = [...new Set([...co.map(p => p.c.role || "منسق"), kh.some(p => p.who === "pri") && "خطيب أساسي", kh.some(p => p.who === "bak") && "خطيب احتياط", lect.length && "محاضر", !kh.length && !co.length && !lect.length && (acc.length ? "حساب بوابة" : "سجل آيبان")].filter(Boolean))];
  const file = kh.length ? dbFile("kh", p3KhCanon(kh[0].id + ":" + kh[0].who)) : co.length ? dbFile("co", co[0].i) : lect.length ? `data-lect="${esc(lect[0].name)}"` : `data-dbfind="${esc(main.name)}"`, m = kh[0] && S.mosques.find(x => nkey(x.name) === nkey(kh[0].k.mosque));
  return { k:"per", t:main.name, a:file, s:[roles.join("، ")], L:[...(kh[0] ? [mosL(m, kh[0].k.mosque)] : []), ...comms.slice(0, 2).map(commL)], ph:ph[0] || "", x:[...names, cid, ...ph, ...comms, ...D.map(d => d.v), ...lect.flatMap(p => p.E.map(e => `${e.mosName} ${e.area}`))], D, R, comm:comms.includes(S.f.dbc) ? S.f.dbc : comms[0], cs:comms, gs:[...new Set([...kh.map(p => p.k.gov), ...lect.flatMap(p => p.E.map(e => e.gov))])] }; }).sort((a, b) => a.t.localeCompare(b.t, "ar")); }
/* كل بيانات الشخص، وأمام كل بيان زر تعديله */
const peCard = (r, W) => `<dl class="pe-d">` + r.D.map(d => `<div><dt>${esc(d.l)}</dt><dd class="${d.t === "num" ? "num" : d.t === "miss" ? "pe-0" : ""}"${d.t === "num" ? ` dir="ltr"` : ""}>` + dbMark(d.v, W) + `</dd>${d.ed ? `<button type="button" class="pe-e" ${d.ed} aria-label="${esc((d.t === "see" ? "عرض " : "تعديل ") + d.l + "، " + r.t)}">${d.t === "see" ? "عرض" : d.t === "miss" ? "إضافة" : "تعديل"}</button>` : ""}</div>`).join("") + `</dl>`;
/* أزرار الإضافة لمن يملكها */
const peAdd = () => { const B = [S.canWrite && jlFri() && [`data-new="kh"`, "خطيب"], canCC() && [`data-new="co"`, "منسق"], S.canWrite && [`data-new="mos"`, "مسجد"], jlFri() && canIban() && [`data-ibed=""`, "آيبان"]].filter(Boolean); return !B.length ? "" : `<div class="pe-add" role="group" aria-label="إضافة سجل">` + B.map(b => `<button type="button" class="btn" ${b[0]}>${icon("i-plus")}${esc(b[1])}</button>`).join("") + `</div>`; };
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-peacc]"); if (!t) return; ev.stopPropagation(); acGo(t.dataset.peacc); });
/* سجل الآيبان لا يُحمَّل عند الدخول: يُطلب مرة عند فتح الصفحة، وبعد وصول الصلاحيات حتى لا يصل مقنّعًا لصاحبها */
let peBusy = false;
function peBank(){ if (RH.loaded || peBusy || !S.permsOk || !jlFri()) return; peBusy = true; rhLoad().then(() => { if (S.view === "datacenter") render(); }, e => logErr("add460:bank", e)).finally(() => { peBusy = false; }); }
/* ---------- أسماء الأشخاص في خانات الكتابة (أمر يوسف 29/12/2026): قائمة واحدة من السجل نفسه لكل خانة اسم ----------
   lect: كل الأشخاص. co: المنسقون والنواب. sub: الخطباء والاحتياط وحدهم، فالبديل غير المعتمد ممنوع. وأمام الاسم صفته وجاليته */
const peL = p => [p.src === "kh" ? (p.who === "pri" ? "خطيب" : "خطيب احتياط") : p.src === "co" ? p.c.role || "منسق" : p.src === "acc" ? (p.a.role === "نائب" ? "نائب منسق" : p.a.role === "منسق" ? "منسق" : p.a.role === "شيخ" ? "خطيب أو محاضر" : "") : p.src === "lect" ? "محاضر" : "احتياط الجالية", p.cm || ""];
function peNames(k){ const M = new Map(), ok = p => p.src === "bank" || p.src === "acc" && p.a.role === "القسم" ? false : k === "co" ? p.src === "co" && p.c.status !== "سابق" || p.src === "acc" && ["منسق", "نائب"].includes(p.a.role) : k === "sub" ? ["kh", "res"].includes(p.src) : true;
  const P = peParts().concat(jlFri() ? KS.reserve.filter(r => !peNone(r.name)).map(r => ({ src:"res", name:r.name.trim(), cm:r.comm })) : []);
  for (const p of P) if (ok(p)) { const key = nkey(p.name), x = M.get(key) || M.set(key, { n:p.name.replace(/\s+/g, " "), r:new Set(), c:"" }).get(key), [r, c] = peL(p); if (r && !(r === "محاضر" && x.r.size)) x.r.add(r); x.c ||= c; }
  return [...M.values()].sort((a, b) => a.n.localeCompare(b.n, "ar")).map(x => [x.n, [...x.r, x.c].filter(Boolean).join("، ")]); }
const peOpts = (k, pre) => peNames(k).map(([n, l]) => `<option value="${esc(pre + n)}">${esc(l)}</option>`).join("");
const peDL = (id, k) => { peFill(); return `<datalist id="${esc(id)}" data-pel="${esc(k)}">` + peOpts(k, "") + `</datalist>`; };
/* حسابات البوابة والاحتياط قد لا تكون وصلت بعد: تُطلب مرة، وتُملأ القائمة المفتوحة */
let peAsk = false;
function peFill(){ if (peAsk || (S.pacc?.length && KS.loaded)) return; peAsk = true; Promise.all([S.pacc?.length ? 0 : sb.rpc("staff_portal_accounts").then(({ data, error }) => { if (error) throw error; if (data?.length && !S.pacc?.length) S.pacc = data; }), KS.loaded || !jlFri() ? 0 : ksLoad()])
  .then(() => document.querySelectorAll("datalist[data-pel]").forEach(d => { d.innerHTML = peOpts(d.dataset.pel, d.dataset.pre || ""); }), e => { peAsk = false; logErr("add460:names", e); }); }
/* أكثر من محاضر: بعد «/» تُقترح الأسماء للثاني وما قبله باقٍ */
document.addEventListener("input", ev => { const d = ev.target.list; if (d?.dataset.pel !== "lect") return; const v = ev.target.value, i = v.lastIndexOf("/"), pre = i < 0 ? "" : v.slice(0, i).trim() + " / "; if (pre !== (d.dataset.pre || "")) { d.dataset.pre = pre; d.innerHTML = peOpts("lect", pre); } });

#!/usr/bin/env node
// تقييم محرك فهم المراسلات (src/modules/add315.js) على ملف حقيقة.
// الاستعمال:
//   node tools/eval/reply-eval.mjs --truth truth.json --docs docs.json [--today 2026-12-10] [--own "اسم1,اسم2"] [--errors] [--out report.json]
//   node tools/eval/reply-eval.mjs --truth truth.json --pred pred.json        (تنبؤات جاهزة بالمخطط نفسه)
// ملف الحقيقة: [{id, direction, linked_reply_ids, status, conditions, exceptions, approved_items, denied_items, evidence}]
// ملف الكتب: صفوف watheqa_docs (id,no,doc_date,dir,kind,subj,to_whom,actions,body,att_text,refs,links,parent,parent_by) لكتبنا وكل ما قد يكون ردًا عليها،
//   مصفوفة أو {docs:[…]}. يحسب: الدقة لكل نوع قرار، الموافقات الخاطئة، الغامض، دقة الربط، استخراج الشروط والاستثناءات، الاتجاه.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const E = require(path.join(ROOT, "src/modules/add315.js"));

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : true); };
const load = f => { const j = JSON.parse(fs.readFileSync(f, "utf8")); return Array.isArray(j) ? j : j.docs || j.items || j.rows || []; };
if (!arg("truth")) { console.error("الاستعمال: --truth truth.json (--docs docs.json | --pred pred.json)"); process.exit(2); }
const truth = load(arg("truth")), today = arg("today", new Date().toISOString().slice(0, 10)), own = String(arg("own", "") || "").split(",").map(s => s.trim()).filter(Boolean);

/* التنبؤات */
let pred = new Map();
if (arg("pred")) for (const p of load(arg("pred"))) pred.set(String(p.id), p);
else { const docs = load(arg("docs")); const ix = E.rxIndex(docs), by = new Map(docs.map(d => [String(d.id), d]));
  for (const t of truth) { const o = by.get(String(t.id)); if (!o) { pred.set(String(t.id), { id:t.id, status:"__missing__" }); continue; }
    const R = E.rxAnalyze(o, { ix, today, ownNames:own });
    pred.set(String(t.id), { id:R.id, direction:R.direction, status:R.status, linked_reply_ids:R.linked_reply_ids, conditions:R.conditions, exceptions:[...R.exceptions, ...R.denied_items],
      approved_items:R.approved_items, denied_items:R.denied_items, confidence:R.confidence, evidence:R.evidence }); } }

/* المقاييس */
const FAM = { no_reply:"انتظار", under_study:"انتظار", approved_full:"موافقة كاملة", approved_conditional:"مشروطة", approved_partial:"جزئية", not_approved:"سلبي", apology:"سلبي", cancelled:"سلبي",
  needs_completion:"طلب إجراء", needs_modification:"طلب إجراء", referred:"طلب إجراء", postponed:"طلب إجراء", reply_no_decision:"غامض", conflicting:"غامض", needs_review:"غامض" };
const AMB = ["reply_no_decision", "conflicting", "needs_review"];
const nz = s => E.rxNorm(s).replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
const match = (a, b) => { const A = nz(a), B = nz(b); if (!A || !B) return false; if (A.includes(B) || B.includes(A)) return true;
  const ta = new Set(A.split(" ")), tb = B.split(" "); return tb.filter(w => ta.has(w)).length / tb.length >= 0.6; };
const per = {}, rows = [], errors = [];
let n = 0, strict = 0, fam = 0, fa = 0, predFull = 0, upgrade = 0, amb = 0, dirN = 0, dirOk = 0, lN = 0, lExact = 0, lTP = 0, lFP = 0, lFN = 0;
const ext = { conditions:{ tN:0, tHit:0, pN:0, pHit:0 }, exceptions:{ tN:0, tHit:0, pN:0, pHit:0 } };
for (const t of truth) { const p = pred.get(String(t.id)) || { status:"__missing__" }; n++;
  const s = t.status, q = p.status; per[s] = per[s] || { support:0, tp:0, pred:0 }; per[s].support++; if (q === s) { per[s].tp++; strict++; }
  per[q] = per[q] || { support:0, tp:0, pred:0 }; per[q].pred++;
  if (FAM[s] && FAM[s] === FAM[q]) fam++;
  if (q === "approved_full") { predFull++; if (s !== "approved_full") fa++; }
  if (q === "approved_full" && ["approved_conditional", "approved_partial"].includes(s)) upgrade++;
  if (AMB.includes(q)) amb++;
  if (t.direction) { dirN++; if (t.direction === p.direction) dirOk++; }
  if (Array.isArray(t.linked_reply_ids)) { lN++; const T = new Set(t.linked_reply_ids.map(String)), P = new Set((p.linked_reply_ids || []).map(String));
    if (T.size === P.size && [...T].every(x => P.has(x))) lExact++; for (const x of P) (T.has(x) ? lTP++ : lFP++); for (const x of T) if (!P.has(x)) lFN++; }
  for (const k of ["conditions", "exceptions"]) { const T = t[k] || [], P = p[k] || []; if (!T.length && !P.length) continue;
    ext[k].tN += T.length; ext[k].tHit += T.filter(x => P.some(y => match(y, x))).length; ext[k].pN += P.length; ext[k].pHit += P.filter(y => T.some(x => match(y, x))).length; }
  if (q !== s) errors.push(`${t.id}: الحقيقة ${s}، المحرك ${q}${p.evidence?.[0]?.quote ? ` «${String(p.evidence[0].quote).slice(0, 70)}»` : ""}`); }
const pc = (a, b) => b ? (100 * a / b).toFixed(1) + "٪" : "—";
const line = (c) => c.map((x, i) => String(x).padEnd(i ? 10 : 24)).join(" ");
console.log(`\nتقييم محرك فهم المراسلات: ${n} كتابًا (اليوم ${today})\n`);
console.log(line(["الحالة", "العدد", "المتوقع", "صحيح", "الاستدعاء", "الدقة"]));
for (const s of [...E.RX_STATUSES, "__missing__"]) { const r = per[s]; if (!r) continue; console.log(line([s, r.support, r.pred, r.tp, pc(r.tp, r.support), pc(r.tp, r.pred)])); }
const rep = { n, strict_accuracy:strict / n, family_accuracy:fam / n,
  false_approval_rate:predFull ? fa / predFull : 0, false_approvals:fa, cond_or_partial_upgraded_to_full:upgrade, ambiguous_rate:amb / n,
  direction_accuracy:dirN ? dirOk / dirN : null, link_exact:lN ? lExact / lN : null, link_precision:lTP + lFP ? lTP / (lTP + lFP) : null, link_recall:lTP + lFN ? lTP / (lTP + lFN) : null,
  conditions_recall:ext.conditions.tN ? ext.conditions.tHit / ext.conditions.tN : null, conditions_precision:ext.conditions.pN ? ext.conditions.pHit / ext.conditions.pN : null,
  exceptions_recall:ext.exceptions.tN ? ext.exceptions.tHit / ext.exceptions.tN : null, exceptions_precision:ext.exceptions.pN ? ext.exceptions.pHit / ext.exceptions.pN : null, per_status:per };
const P = v => v == null ? "—" : (100 * v).toFixed(1) + "٪";
console.log(`\nالدقة الصارمة (الحالة بعينها)      ${P(rep.strict_accuracy)}
دقة العائلة (انتظار/كاملة/مشروطة/جزئية/سلبي/طلب إجراء/غامض)  ${P(rep.family_accuracy)}
الموافقات الخاطئة (حكم «موافقة كاملة» والحقيقة غيرها)  ${fa} من ${predFull} = ${P(rep.false_approval_rate)}
مشروط/جزئي رُفع إلى كامل            ${upgrade}
نسبة الغامض (رد بلا قرار/تعارض/مراجعة)  ${P(rep.ambiguous_rate)}
الاتجاه                              ${P(rep.direction_accuracy)}
الربط: تطابق تام ${P(rep.link_exact)} · الدقة ${P(rep.link_precision)} · الاستدعاء ${P(rep.link_recall)}
الشروط: الاستدعاء ${P(rep.conditions_recall)} · الدقة ${P(rep.conditions_precision)}
الاستثناءات: الاستدعاء ${P(rep.exceptions_recall)} · الدقة ${P(rep.exceptions_precision)}`);
if (arg("errors") && errors.length) console.log("\nالأخطاء:\n" + errors.join("\n"));
if (arg("out")) fs.writeFileSync(arg("out"), JSON.stringify({ ...rep, errors }, null, 1));

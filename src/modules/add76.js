/* ===== v76: قاعدة التعارض الجديدة. التعارض الحقيقي فقط: نفس المسجد ونفس الوقت ونفس الفئة ونفس أسبوع الشهر.
   المحاضر نفسه في مسجد آخر ليس تعارضًا (المنسق قد يرسل بديلًا)، بل ملاحظة خفيفة. ===== */
const AUD = ["رجال", "نساء", "الجميع"];
const audOf = a => { if (AUD.includes(a?.aud)) return a.aud;
  const t = [a?.title, docBy[a?.doc]?.subj].filter(Boolean).join(" ");
  if (/رجال/.test(t) && /نساء|نسائ|سيدات/.test(t)) return "الجميع";
  return /نساء|نسائ|سيدات/.test(t) ? "نساء" : "رجال"; };
const monthWeek = r => r && r !== "weekly" ? r : "";
/* مسجد مسجّل باسمين (v759): المنطقة نفسها، وأول الاسم وآخره واحد والزيادة في الوسط («بلقيس الزهير» و«بلقيس محمود إبراهيم الزهير»). الزيادة في أوله قد تكون الابن لا الأب.
   احتمال لا يقين: يُظهر التعارض للموظف ولا يدمج السجلين. القائمة تُبنى مرة لكل قائمة مساجد. */
let MKIN = null;
function mosKin(a, b){ if (a === b) return !!a; if (!a || !b) return false; if (MKIN?.L !== S.mosques || MKIN.n !== S.mosques.length) { const m = new Map(), by = new Map(), ar = s => norm(s).replace(/جليب الشيوخ/, "الجليب").replace(/\s*[(]?(ق|قطعه)\s*\d+.*$/, "").trim();
    for (const x of S.mosques) { const w = norm(String(x.name || "").replace(/\(.*?\)/g, " ")).replace(/[\u064B-\u0652]/g, "").replace(/^(مسجد )?(جامع )?/, "").split(" ").filter(Boolean), k = ar(x.area); if (w.length < 2 || !k) continue; if (!by.has(k)) by.set(k, []); by.get(k).push({ id:x.id, w }); }
    for (const G of by.values()) for (const x of G) for (const y of G) if (x !== y && x.w.length <= y.w.length && x.w[0] === y.w[0] && x.w.at(-1) === y.w.at(-1) && x.w.every(t => y.w.includes(t))) for (const [p, q] of [[x.id, y.id], [y.id, x.id]]) { if (!m.has(p)) m.set(p, new Set()); m.get(p).add(q); }
    MKIN = { L:S.mosques, n:S.mosques.length, m }; }
  return !!MKIN.m.get(a)?.has(b); }
const cfMos = (a, b) => a.mosque === b.mosque ? "نفس المسجد" : "مسجد قد يكون نفسه باسم آخر";
function clashBase(a, b){
  if (!a.live || !b.live || !a.sl || !b.sl) return null;
  if (a.start > b.end || b.start > a.end) return null;
  if (!a.days.some(d => b.days.includes(d))) return null;
  if (!(a.sl[0] < b.sl[1] && b.sl[0] < a.sl[1])) return null;
  if (!mosKin(a.mosque, b.mosque)) return null;
  const x = audOf(a), y = audOf(b); if (x !== "الجميع" && y !== "الجميع" && x !== y) return null;
  const p = monthWeek(a.rep), q = monthWeek(b.rep);
  if (p && q && p !== q && !(["n4", "last"].includes(p) && ["n4", "last"].includes(q))) return null;
  return "mos";
};
const sameLectElsewhere = (e, o) => o.id !== e.id && e.live && o.live && e.sl && o.sl && e.mosque !== o.mosque && e.names.length === 1 && o.names.length === 1
  && sameLect(e.names, o.names) && !(e.start > o.end || o.start > e.end) && e.days.some(d => o.days.includes(d)) && e.sl[0] < o.sl[1] && o.sl[0] < e.sl[1];


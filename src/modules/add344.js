/* add344 (v357، طلب يوسف 15/12/2026): «خل البحث مفتوح من غير تحديد شهر».
   في «المكافآت» (الكشوف المعتمدة): البحث بالاسم أو الرقم المدني أو الآيبان يبحث في كل الأشهر، وتظهر النتائج أولًا
   مجمّعة لكل خطيب مع الأشهر التي صُرف له فيها، والضغط على الشهر يفتح كشفه. كشف الشهر المختار يبقى تحتها كما هو. عرض فقط. */
const _vRewardHist344 = vRewardHist;
vRewardHist = function(){ const h = _vRewardHist344(); if (!RH.loaded || !String(RH.q || "").trim()) return h;
  const hit = RH.rows.filter(r => qhas([r.name, r.cid, r.iban, r.bank].join(" "), RH.q)); if (!hit.length) return h; /* لا نتيجة: add204 يعرض سجل الآيبان */
  const by = new Map(); for (const r of hit) { const k = r.cid || r.name; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const P = [...by.values()].map(L => L.sort((a, b) => b.month.localeCompare(a.month)));
  const rows = P.map((L, i) => { const s = L.reduce((x, r) => x + +r.amount, 0), c = L.reduce((x, r) => x + r.count, 0);
    return `<tr><td class="n">${i + 1}</td><td class="nm"><button type="button" class="lnk" data-rhp="${esc(L[0].cid)}">${esc(L[0].name)}</button></td><td class="num">${esc(L[0].cid || "")}</td>
      <td>${L.map(r => `<button type="button" class="chip${r.month === RH.m ? " ok" : ""}" data-rhm="${esc(r.month)}">${esc(monLabel(r.month))}</button>`).join(" ")}</td>
      <td class="c num">${c}</td><td class="c num">${rhK(s)}</td></tr>`; }).join("");
  const panel = `<div class="panel rh344"><div class="panel-h"><h3>نتائج البحث في كل الأشهر</h3><span class="s">${arCount(P.length, "خطيب")} في ${arCount(new Set(hit.map(r => r.month)).size, "شهر")}، اضغط الشهر لفتح كشفه</span></div>
    <div class="table-wrap"><table class="stbl"><thead><tr><th>م</th><th>الخطيب</th><th>الرقم المدني</th><th>الأشهر</th><th class="c">عدد الخطب</th><th class="c">المجموع د.ك</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  return h.replace(/(<\/div>)(\s*<div class="kpis">)/, `$1${panel}$2`); };

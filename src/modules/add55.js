/* ===== v67: rewards sheet = الاسم، الرقم المدني، الآيبان، عدد الخطب، المبلغ · preparer and section-head signature lines · a properly formatted Excel ===== */
const SR_SIGN = ["إعداد الموظف", "اعتماد رئيس القسم أو مدير النظام"];
function srRows(sheet){ return sheet.map(p => { const k = RH.kb.get(String(p.pid || "")) || {}; return { name:k.name || p.name || "", pid:String(p.pid || ""), iban:k.iban || "", bank:k.bank || "", issue:k.issue || "", n:p.n, sum:p.sum, sub:p.sub || [] }; }); }
srSheetHTML = function(sheet, y, m, sum, cnt){
  if (!RH.loaded) { rhLoad().then(() => { if (S.view === "rewards") render(); }); }
  const R = srRows(sheet), noIban = R.filter(r => !ibanOk(r.iban)).length, iss = R.filter(r => r.issue && ibanOk(r.iban)).length;
  return `<div class="toolbar"><button class="btn btn-primary" data-srprint>${icon("i-doc")} طباعة الكشف</button><button class="btn btn-ghost" data-srxls>${icon("i-down")} تصدير إكسل</button><span class="count">${arCount(R.length, "خطيب")} · ${arCount(cnt, "خطبة")}</span></div>
  ${noIban ? `<div class="check warn"><b>${arCount(noIban, "خطيب")} بلا آيبان صحيح</b><span>أكمله من «كشوف البنوك المعتمدة» ← سجل الآيبان، ليظهر في الكشف.</span></div>` : ""}
  ${iss ? `<div class="check warn"><b>${iss} آيبان عليه ملاحظة</b><span>الملاحظة مكتوبة تحت الآيبان في الجدول، راجعها قبل الاعتماد.</span></div>` : ""}
  ${R.some(r => r.sub.length) ? `<p class="sub-lg"><span class="sub-mk">بديل</span> الإشارة الزرقاء: خطيب بديل خطب مكان الأساسي هذا الشهر (${esc(arCount(R.filter(r => r.sub.length).length, "خطيب"))})</p>` : ""}
  <div class="panel sr-sheet" id="sr-sheet"><div class="sr-h"><div><b>وزارة الشؤون الإسلامية</b><span>إدارة العلاقات الخارجية، قسم الجاليات ورعاية المهتدين وطلبة البعوث</span></div>
    <h2>مسودة كشف مكافآت خطباء الجاليات عن شهر ${MONTHS[m]} ${y}</h2><span class="s">قيمة الخطبة الواحدة: ${SR.amtHidden ? "محجوبة" : SR.rate ? kd(SR.rate) + " د.ك" : "غير محددة"}</span></div>
    <div class="table-wrap"><table class="stbl sr-tbl sr-tbl5"><thead><tr><th>م</th><th>الاسم</th><th>الرقم المدني</th><th>الآيبان</th><th class="c">عدد الخطب</th><th class="c">المبلغ (د.ك)</th></tr></thead><tbody>
    ${R.map((r, i) => `<tr><td class="n">${i + 1}</td><td class="nm">${esc(r.name || "—")}${r.sub.length ? ` <span class="sub-mk" title="${esc("خطيب بديل: " + r.sub.sort().join("، "))}">بديل</span>` : ""}</td><td class="num">${esc(r.pid)}</td><td class="num iban${ibanOk(r.iban) && !r.issue ? "" : " bad-i"}" dir="ltr"${r.issue ? ` title="${esc(r.issue)}"` : ""}>${esc(r.iban || "—")}${r.issue ? `<small class="ib-iss" dir="rtl">${ei("warn")}${esc(r.issue)}</small>` : ""}</td><td class="c num"><b>${r.n}</b></td><td class="c num"><b>${esc(srMoney(r.sum))}</b></td></tr>`).join("") || `<tr><td colspan="6" class="empty">لا توجد خطب مسجلة لهذا الشهر، سجّلها من تبويب «تسجيل الخطب»</td></tr>`}
    </tbody><tfoot><tr><td></td><td class="nm">الإجمالي</td><td></td><td></td><td class="c num">${cnt}</td><td class="c num">${esc(srMoney(sum))}</td></tr></tfoot></table></div>
    <div class="sr-sign" style="grid-template-columns:repeat(2,minmax(0,1fr))">${SR_SIGN.map(s => `<div><span>${s}</span><i></i></div>`).join("")}</div></div>`; };

/* Excel with real formatting (fonts, borders, header colour, merged title, RTL, print setup) */
const XLSX_STYLE = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js";
srXls = async function(){ if (!srReady() || SR.amtHidden || !finExportGuard("sermon_rewards_xls", false)) return; const scope = srDataScope(), selected = ymOf(...srMonth()); toast("جارٍ تجهيز ملف الإكسل…");
  try { if (!window.XLSX?.__styled) { await loadScript(XLSX_STYLE); window.XLSX.__styled = true; } } catch (_) { return toast("تعذّر تحميل مكتبة الإكسل، أعد المحاولة"); }
  if (!RH.loaded) await rhLoad();
  if (scope !== srDataScope() || selected !== ymOf(...srMonth()) || !srReady() || SR.amtHidden || !RH.complete || !RH.full || !canFinExport()) return toast("تعذّر التحقق من اكتمال الكشف وصلاحية التصدير.");
  const [y, m] = srMonth(), R = srRows(srSheet()), cnt = R.reduce((s, r) => s + r.n, 0), sum = srTotal(R);
  if (sum === null) return toast("لا تصدير لمبلغ غير متحقق.");
  const snapshot = JSON.stringify(R), version = SR.generation, hversion = RH.generation;
  if (!await finExportVerified("sermon_rewards_xls", R.length, scope)) return;
  if (scope !== srDataScope() || selected !== ymOf(...srMonth()) || version !== SR.generation || hversion !== RH.generation || !srReady() || !RH.complete || !RH.full || SR.amtHidden || JSON.stringify(srRows(srSheet())) !== snapshot) return toast("تغيّر الكشف أثناء التصدير؛ أعد المحاولة.");
  const F = "Arial", B = { style:"thin", color:{ rgb:"9AA8A1" } }, BOX = { top:B, bottom:B, left:B, right:B };
  const st = (o = {}) => ({ font:{ name:F, sz:12, ...(o.font || {}) }, alignment:{ horizontal:"center", vertical:"center", wrapText:true, readingOrder:2, ...(o.al || {}) }, ...(o.fill ? { fill:{ patternType:"solid", fgColor:{ rgb:o.fill } } } : {}), ...(o.box ? { border:BOX } : {}) });
  const C = (v, s, t) => ({ v, t:t || (typeof v === "number" ? "n" : "s"), s });
  const head = ["م", "الاسم", "الرقم المدني", "الآيبان", "عدد الخطب", "المبلغ (د.ك)"];
  const A = [
    [C("وزارة الشؤون الإسلامية", st({ font:{ bold:true, sz:14 } }))],
    [C("إدارة العلاقات الخارجية، قسم الجاليات ورعاية المهتدين وطلبة البعوث", st({ font:{ sz:12 } }))],
    [C(`مسودة كشف مكافآت خطباء الجاليات عن شهر ${MONTHS[m]} ${y}`, st({ font:{ bold:true, sz:16, color:{ rgb:"0F5440" } } }))],
    [C(`قيمة الخطبة الواحدة: ${SR.amtHidden ? "محجوبة" : SR.rate ? kd(SR.rate) + " د.ك" : "غير محددة"}`, st({ font:{ sz:11, color:{ rgb:"5F6B65" } } }))],
    [],
    head.map(h => C(h, st({ font:{ bold:true, color:{ rgb:"FFFFFF" } }, fill:"0F5440", box:true }))),
    ...R.map((r, i) => { const z = i % 2 ? "F4F7F5" : "FFFFFF";
      return [C(i + 1, st({ fill:z, box:true })), C(r.name, st({ fill:z, box:true, al:{ horizontal:"right" }, ...(r.sub.length ? { font:{ bold:true, color:{ rgb:"1F5FA8" } } } : {}) })), C(r.pid, st({ fill:z, box:true })),
        C(r.iban || "", st({ fill:z, box:true, font:{ name:"Consolas", sz:11, ...(ibanOk(r.iban) ? {} : { color:{ rgb:"A63F33" } }) } })),
        C(r.n, st({ fill:z, box:true })), { v:+r.sum.toFixed(3), t:"n", z:"#,##0.000", s:st({ fill:z, box:true }) }]; }),
    [C("", st({ fill:"E6EFEA", box:true })), C("الإجمالي", st({ font:{ bold:true }, fill:"E6EFEA", box:true })), C("", st({ fill:"E6EFEA", box:true })), C("", st({ fill:"E6EFEA", box:true })),
      C(cnt, st({ font:{ bold:true }, fill:"E6EFEA", box:true })), { v:+sum.toFixed(3), t:"n", z:"#,##0.000", s:st({ font:{ bold:true }, fill:"E6EFEA", box:true }) }],
    [], [],
    [C(SR_SIGN[0], st({ font:{ bold:true } })), null, null, C(SR_SIGN[1], st({ font:{ bold:true } })), null, null],
    [], [C("..........................", st()), null, null, C("..........................", st()), null, null]];
  const G2 = A.map(r => r.map(c => c === null ? C("", st()) : c)), ws = XLSX.utils.aoa_to_sheet(G2.map(r => r.map(c => c.v)));
  G2.forEach((r, ri) => r.forEach((c, ci) => { ws[XLSX.utils.encode_cell({ r:ri, c:ci })] = c; }));
  const last = 5 + R.length + 1, sg = last + 3;
  ws["!merges"] = [0, 1, 2, 3].map(r => ({ s:{ r, c:0 }, e:{ r, c:5 } })).concat([[0, 2], [3, 5]].flatMap(([a, b]) => [{ s:{ r:sg, c:a }, e:{ r:sg, c:b } }, { s:{ r:sg + 2, c:a }, e:{ r:sg + 2, c:b } }]));
  ws["!cols"] = [{ wch:6 }, { wch:34 }, { wch:16 }, { wch:34 }, { wch:12 }, { wch:15 }];
  ws["!rows"] = [{ hpt:24 }, { hpt:20 }, { hpt:28 }, { hpt:18 }, { hpt:8 }, { hpt:26 }, ...R.map(() => ({ hpt:22 })), { hpt:24 }];
  ws["!views"] = [{ RTL:true }]; ws["!margins"] = { left:.4, right:.4, top:.5, bottom:.5, header:.2, footer:.2 };
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views:[{ RTL:true }] }; XLSX.utils.book_append_sheet(wb, ws, "كشف المكافآت");
  XLSX.writeFile(wb, `كشف مكافآت الخطباء ${MONTHS[m]} ${y}.xlsx`); };
/* the printed html sheet: same columns */

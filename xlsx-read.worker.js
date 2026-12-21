/* D-12: قراءة ملفات إكسل المرفوعة داخل عامل معزول. xlsx 0.18.5 فيها ثغرتان عند القراءة فقط (CVE-2023-30533 تلويث النموذج الأولي، وCVE-2024-22363 تعبير نمطي بطيء):
   التلويث يبقى داخل العامل ولا يصل إلى صفحة الموظف، والبطء تقطعه المهلة في xlsxText (add60). لا يخرج من العامل إلا نص. */
"use strict";
importScripts("vendor/xlsx@0.18.5/xlsx.full.min.js");
self.onmessage = e => {
  try {
    const wb = XLSX.read(e.data, { type: "array" });
    const text = wb.SheetNames.slice(0, 6).map(n => `## ورقة: ${n}\n` + XLSX.utils.sheet_to_csv(wb.Sheets[n], { blankrows: false }).split("\n").slice(0, 500).join("\n")).join("\n\n");
    self.postMessage({ ok: true, text: String(text) });
  } catch (err) { self.postMessage({ ok: false, msg: String(err && err.message || err).slice(0, 200) }); }
};

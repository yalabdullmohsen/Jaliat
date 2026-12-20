const {test}=require("node:test"),a=require("node:assert/strict"),fs=require("node:fs");
const s=fs.readFileSync("src/modules/add441.js","utf8");
const {khPdfWrap,khPdfPages}=new Function(s.split("/*KH-PDF-PURE*/")[1].split("/*/KH-PDF-PURE*/")[0]+";return {khPdfWrap,khPdfPages};")();
test("التفاف العربية والأرقام الطويلة يحفظ كل المحتوى",()=>{
 a.deepEqual(khPdfWrap("مسجد الحي",4,v=>v.length),["مسجد","الحي"]);
 a.deepEqual(khPdfWrap("123456789",5,v=>v.length),["12345","6789"]);
 a.deepEqual(khPdfWrap(" ",4,v=>v.length),[""]);
});
test("ملف كبير متعدد الصفحات ولا يقسم الصف المعتاد ولا يسقط الملاحظات الطويلة",()=>{
 const a1=[["واحد"],["بيان","مستمر"]];
 const a2=[["اثنان"],["ملاحظة","ثانية"]];
 const book=khPdfPages([a1,a2],3);
 a.equal(book.length,2);a.deepEqual(book[1][0].cells,a2);
 const long=khPdfPages([[["قسم"],["أ","ب","ج","د","هـ","و","ز"]]],3);
 a.deepEqual(long.flat().flatMap(r=>r.cells[1]),["أ","ب","ج","د","هـ","و","ز"]);
 a.equal(long[1][0].continued,true);
 a.equal(khPdfPages(Array.from({length:79},()=>[["صف"]]),29).length,3);
});
test("زر الخطباء يفتح ملف PDF فعليًا محليًا من الجدول المصّفى، بلا اعتماد على window.print أو إرسال",()=>{
 const k=fs.readFileSync("src/modules/add197.js","utf8");
 a.match(k,/D\.kprint !== undefined\) return khOpenTablePdf/);
 a.match(s,/querySelectorAll\("\.kh-t tbody > tr"\)/);
 a.match(s,/!c\.classList\.contains\("kh-bc"\)/);
 a.match(s,/new File\(\[blob\],[\s\S]*type:"application\/pdf"/);
 a.match(s,/a\.download=x\.file\.name/);
 a.match(s,/navigator\.share\(\{files:\[x\.file\]\}\)/);
 a.match(s,/URL\.revokeObjectURL\(x\.url\)/);
 a.doesNotMatch(s,/window\.print\(|https?:\/\/|sb\.rpc|fetch\(/);
});

/* ================= v311: معرّف هذا الجهاز لعقد «مزامنة الآن» (B15-bridge، add161)، فلا يلتقطها جهازان =================
   الجسر يجهّز كتاب وثيقة فقط، والحفظ أو الإرسال بضغطة الموظف (add68). لا إطار لخدمات Microsoft أو واتساب داخل «إنجاز». */
const devId311 = () => { let d = LS.get("wq-dev", ""); if (!/^[a-z0-9]{16,40}$/.test(d)) { d = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join(""); LS.set("wq-dev", d); } return d; };
